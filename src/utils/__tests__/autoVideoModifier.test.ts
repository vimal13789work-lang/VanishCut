import { describe, it, expect } from 'vitest';
import {
  DEFAULT_DOMAIN_LOCKS,
  STYLE_GENOMES,
  StyleGenomeId,
  executeAutoVideoModify,
  formatFilenameTokens,
  governAndResolvePipelineState,
  parsePipelinePlan,
  readAutomationUrlParams,
  serializePipelinePlan,
  subtitlesToSrtString,
} from '../autoVideoModifier';
import { createDefaultEditorState } from '../automationPipeline';

const TEST_CTX = {
  duration: 10,
  videoWidth: 1280,
  videoHeight: 720,
  currentTime: 0,
  primaryVideoUrl: 'blob:demo',
};

describe('autoVideoModifier', () => {
  it('executes all 6 Style Genomes cleanly with bounded governed states', () => {
    const base = createDefaultEditorState(10);
    const genomes = Object.keys(STYLE_GENOMES) as StyleGenomeId[];
    expect(genomes).toHaveLength(6);

    for (const genomeId of genomes) {
      const res = executeAutoVideoModify(base, TEST_CTX, {
        seed: 55123,
        genomeId,
        intensityBudget: STYLE_GENOMES[genomeId].defaultIntensityBudget,
        locks: DEFAULT_DOMAIN_LOCKS,
      });

      expect(res.operations.length).toBeGreaterThanOrEqual(4);
      expect(res.appliedLog.length).toBe(res.operations.length);
      expect(res.finalState.settings.trimEnd).toBeGreaterThan(res.finalState.settings.trimStart);
      expect(res.finalState.crop.x + res.finalState.crop.width).toBeLessThanOrEqual(100.01);
    }
  });

  it('enforces Conflict Matrix mutual exclusion and Intensity Budget caps', () => {
    const dirty = createDefaultEditorState(10);
    dirty.effects.thermal = true;
    dirty.effects.nightVision = true;
    dirty.effects.sketch = true;
    dirty.effects.invert = true;
    dirty.effects.filmGrain = 80;
    dirty.effects.chromaticAberration = 20;
    dirty.effects.cameraShake = 100;
    dirty.audio.volume = 1.6;
    dirty.settings.trimStart = 1.2;

    const governed = governAndResolvePipelineState(dirty, 10, 40);
    const activeExclusive = [
      governed.effects.thermal,
      governed.effects.nightVision,
      governed.effects.sketch,
      governed.effects.invert,
    ].filter(Boolean);

    expect(activeExclusive).toHaveLength(1);
    expect(governed.effects.filmGrain).toBeLessThanOrEqual(35);
    expect(governed.effects.chromaticAberration).toBeLessThanOrEqual(8);
    expect(governed.effects.cameraShake).toBeLessThanOrEqual(30);
    expect(governed.audio.compressorEnabled).toBe(true);
    expect(governed.audio.fadeInDuration).toBeGreaterThanOrEqual(0.15);
  });

  it('respects Domain Lock pins across randomized genome passes', () => {
    const base = createDefaultEditorState(10);
    base.crop = {
      enabled: true,
      aspectRatio: '16:9',
      x: 10,
      y: 10,
      width: 80,
      height: 80,
      zoom: 1.2,
      panX: 0,
      panY: 0,
    };
    base.filters.preset = 'vintage';
    base.filters.contrast = 133;

    const res = executeAutoVideoModify(base, TEST_CTX, {
      seed: 9911,
      genomeId: 'cyber_neon',
      intensityBudget: 95,
      locks: {
        ...DEFAULT_DOMAIN_LOCKS,
        lockCrop: true,
        lockColorGrade: true,
        lockAudio: true,
      },
    });

    expect(res.finalState.crop.aspectRatio).toBe('16:9');
    expect(res.finalState.crop.width).toBe(80);
    expect(res.finalState.filters.preset).toBe('vintage');
    expect(res.finalState.filters.contrast).toBe(133);
    expect(res.finalState.audioLayers).toHaveLength(0);
  });

  it('serializes/parses JSON plans, URL params, token filenames, and SRT captions', () => {
    const planJson = serializePipelinePlan({
      schemaVersion: 1,
      genomeId: 'viral_hype',
      seed: 4242,
      intensityBudget: 82,
      operations: [{ type: 'set_filter', params: { preset: 'vivid' } }],
      createdAt: 1700000000,
    });
    const parsed = parsePipelinePlan(planJson);
    expect(parsed.genomeId).toBe('viral_hype');
    expect(parsed.seed).toBe(4242);
    expect(parsed.operations).toHaveLength(1);

    const urlParams = readAutomationUrlParams('?seed=777&genome=noir_cinema&intensity=60');
    expect(urlParams).toEqual({ seed: 777, genomeId: 'noir_cinema', intensity: 60 });

    const filename = formatFilenameTokens({
      baseName: 'My Cool Video.mp4',
      genomeId: 'analog_retro',
      seed: 12345,
      aspectRatio: '9:16',
      fps: 30,
      ext: 'webm',
    });
    expect(filename).toBe('My_Cool_Video_analog_retro_seed12345_9x16_30fps.webm');

    const srt = subtitlesToSrtString([
      { id: 'c1', startTime: 0, endTime: 2.5, text: 'Hello VanishCut' },
    ]);
    expect(srt).toContain('00:00:00,000 --> 00:00:02,500');
    expect(srt).toContain('Hello VanishCut');
  });
});
