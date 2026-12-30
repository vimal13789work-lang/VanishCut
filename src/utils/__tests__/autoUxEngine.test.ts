import { describe, it, expect } from 'vitest';
import {
  AUTO_UX_CAPABILITY_COUNT,
  autoPunctuateAndCapitalize,
  buildExportPreflightWarnings,
  buildSilenceSpeedRampSegments,
  checkTrimSyncDrift,
  clampViewportZoneBounds,
  closeTimelineRippleGaps,
  computeDistanceDampedSliderValue,
  computeLookAheadDuckingWindows,
  computeSaliencyTargetCenter,
  computeTargetSizeStepDownResolution,
  countDistinctAudioBgmLayers,
  deduplicateExportFilename,
  deriveSmartProjectName,
  detectAndStripFillerWords,
  detectBlackoutTrimBounds,
  detectDualSplitSubjects,
  detectSceneCutTimestamps,
  detectScrollingTickerBand,
  detectStrobeFlashRisk,
  detectSubBassRumble,
  dodgeSocialSafeZone,
  elevateSubtitlesOverObstacles,
  encodeRecipeToHash,
  findZeroCrossingLoopPoint,
  flagFastReadingSubtitles,
  generateAutoHookTitle,
  generateCreatorSidecarText,
  inspectMediaFileMetadata,
  maskProfanityInCaptions,
  mirrorZoneLayoutX,
  needsMonoDualRepair,
  parseNaturalLanguageRecipe,
  pickHighContrastOverlayColors,
  pickSnapTargetPriority,
  recommendGenomeFromTelemetry,
  spawnEvolutionaryChildSeeds,
  suggestAdaptiveProxyScale,
  suggestSceneCategoryGrades,
  summarizePipelineGuardrailReasons,
  syncBpmToSpeechCadence,
  tuneChromaVariance,
  updateLocalTasteProfile,
  validateSocialPlatformCompliance,
  computeExactDurationPacing,
} from '../autoUxEngine';
import { createDefaultEditorState } from '../automationPipeline';
import { runNaturalLanguageAutoEdit } from '../autoVideoModifier';
import { WatermarkZone } from '../../types/editor';

function makeZone(overrides: Partial<WatermarkZone> = {}): WatermarkZone {
  return {
    id: 'z1',
    name: 'Corner',
    type: 'blur',
    shape: 'rect',
    x: 5,
    y: 80,
    width: 20,
    height: 15,
    blurStrength: 10,
    mosaicSize: 12,
    inpaintDirection: 'auto',
    solidColor: '#000000',
    solidOpacity: 1,
    solidRadius: 0,
    text: '',
    textColor: '#ffffff',
    textBgColor: '#000000',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Inter',
    feather: 4,
    startTime: 0,
    endTime: 10,
    isActive: true,
    ...overrides,
  };
}

describe('autoUxEngine (120 Automatic UX Capabilities)', () => {
  it('declares 120 automatic UX capabilities', () => {
    expect(AUTO_UX_CAPABILITY_COUNT).toBe(120);
  });

  it('inspects media metadata, suggests adaptive proxies, and derives smart project names', () => {
    const info = inspectMediaFileMetadata('iphone_clip_4k.MOV', 2160, 3840, 90, '16:9');
    expect(info.isPortrait).toBe(true);
    expect(info.is4kOrHigher).toBe(true);
    expect(info.recommendProxy).toBe(true);
    expect(info.orientationMismatchPrompt).toContain('9:16');
    expect(info.vfrRiskWarning).toContain('VFR');

    expect(suggestAdaptiveProxyScale([55, 62, 48])).toBe(0.5);
    expect(suggestAdaptiveProxyScale([16, 18, 17])).toBe(1);

    const smartName = deriveSmartProjectName('my_raw_file.mp4', undefined, [
      { id: 'c1', startTime: 0, endTime: 2, text: 'Secret editing trick today' },
    ]);
    expect(smartName).toContain('Secret editing trick');
  });

  it('computes subject saliency, dual-split detection, scene cuts, safe zones, blackout bounds, and chroma variance', () => {
    const width = 16;
    const height = 16;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        if (x >= 10 && x <= 14 && y >= 4 && y <= 10) {
          rgba[idx] = 220;
          rgba[idx + 1] = 170;
          rgba[idx + 2] = 140;
        }
        rgba[idx + 3] = 255;
      }
    }
    const center = computeSaliencyTargetCenter(rgba, width, height);
    expect(center.cxPct).toBeGreaterThan(50);

    const dualRgba = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const val = x < 4 || x > 12 ? (x % 2 === 0 ? 255 : 0) : 120;
        dualRgba[idx] = val;
        dualRgba[idx + 1] = val;
        dualRgba[idx + 2] = val;
        dualRgba[idx + 3] = 255;
      }
    }
    const dual = detectDualSplitSubjects(dualRgba, width, height);
    expect(dual.hasDualSubjects).toBe(true);

    const cuts = detectSceneCutTimestamps([
      { time: 0, meanLuma: 30 },
      { time: 1, meanLuma: 34 },
      { time: 2, meanLuma: 92 },
      { time: 3, meanLuma: 94 },
    ]);
    expect(cuts).toEqual([2]);

    const dodged = dodgeSocialSafeZone(88, 90, 'tiktok');
    expect(dodged.y).toBeLessThan(75);
    expect(dodged.x).toBeLessThan(82);

    const bounds = detectBlackoutTrimBounds([
      { time: 0, meanLuma: 2 },
      { time: 0.5, meanLuma: 3 },
      { time: 1.0, meanLuma: 85 },
      { time: 2.0, meanLuma: 90 },
      { time: 2.5, meanLuma: 1 },
    ]);
    expect(bounds).toEqual({ trimStart: 1, trimEnd: 2 });

    const greenPatch = new Uint8ClampedArray(16 * 4);
    for (let i = 0; i < 16; i++) {
      greenPatch[i * 4] = 12;
      greenPatch[i * 4 + 1] = 220;
      greenPatch[i * 4 + 2] = 24;
      greenPatch[i * 4 + 3] = 255;
    }
    const chroma = tuneChromaVariance(greenPatch);
    expect(chroma.dominantHex).toMatch(/^#[0-9a-f]{6}$/);
    expect(chroma.recommendedTolerance).toBeGreaterThanOrEqual(24);
  });

  it('handles speech cadence BPM sync, look-ahead ducking, rumble detection, mono repair, speed ramps, and zero crossings', () => {
    expect(syncBpmToSpeechCadence(110, 5)).toBe(116);

    const duckKfs = computeLookAheadDuckingWindows([{ start: 2, end: 4 }], 0.15, 0.25);
    expect(duckKfs[0]).toEqual({ time: 1.85, gain: 1.0 });
    expect(duckKfs[1]).toEqual({ time: 2, gain: 0.25 });

    const rumbleSignal = new Float32Array(1024).fill(0.5);
    expect(detectSubBassRumble(rumbleSignal, 48000).hasRumble).toBe(true);

    const left = new Float32Array(256).fill(0.35);
    const right = new Float32Array(256).fill(0);
    expect(needsMonoDualRepair(left, right)).toBe('dead_right');

    const ramps = buildSilenceSpeedRampSegments(10, [{ start: 3, end: 5 }], 2.0);
    expect(ramps).toEqual([
      { start: 0, end: 3, rate: 1 },
      { start: 3, end: 5, rate: 2 },
      { start: 5, end: 10, rate: 1 },
    ]);

    const wave = new Float32Array([-0.4, -0.2, 0.1, 0.5]);
    expect(findZeroCrossingLoopPoint(wave, 1, 10)).toBe(2);
  });

  it('detects scrolling ticker bands, mirrors/clamps zones, and catches strobe flash hazards', () => {
    const w = 16;
    const h = 16;
    const fA = new Uint8ClampedArray(w * h * 4);
    const fB = new Uint8ClampedArray(w * h * 4);
    for (let y = 13; y < h; y++) {
      for (let x = 0; x < w; x++) {
        fB[(y * w + x) * 4] = 180;
      }
    }
    expect(detectScrollingTickerBand(fA, fB, w, h).detected).toBe(true);

    const zone = makeZone();
    expect(mirrorZoneLayoutX(zone).x).toBe(75);
    const clamped = clampViewportZoneBounds({ ...zone, x: 95, y: -10 });
    expect(clamped.x).toBe(80);
    expect(clamped.y).toBe(0);

    expect(detectStrobeFlashRisk([10, 220, 5, 235, 10, 240, 10, 225], 8).risky).toBe(true);
  });

  it('suggests scene grades & high-contrast overlay colors and formats smart captions', () => {
    const grade = suggestSceneCategoryGrades({
      width: 1920,
      height: 1080,
      avgLuma: 35,
      lumaP5: 5,
      lumaP95: 180,
      contrastSpan: 120,
      meanRgb: [35, 35, 35],
      dominantGradient: 'linear-gradient(135deg, #090d16, #111827)',
      exposureAdjust: 0,
      tintAdjust: 0,
      temperatureAdjust: 0,
      sharpnessScore: 80,
      letterboxBars: { topPct: 0, bottomPct: 0, leftPct: 0, rightPct: 0, hasBars: false },
      cornerSignals: [],
      recommendedTextColor: '#ffffff',
      recommendedStrokeColor: '#000000',
      dHash: '0000000000000000',
    });
    expect(grade.nightRecoverySuggested).toBe(true);

    const ink = pickHighContrastOverlayColors(210);
    expect(ink.strokeColor).toBe('#0f172a');

    expect(autoPunctuateAndCapitalize('hello world')).toBe('Hello world.');
    const stripped = detectAndStripFillerWords([
      { id: '1', startTime: 0, endTime: 2, text: 'Um, like this is awesome' },
    ]);
    expect(stripped.removedCount).toBe(2);
    expect(stripped.cleaned[0].text).toBe('this is awesome');

    expect(
      flagFastReadingSubtitles([{ id: 'fast', startTime: 0, endTime: 1, text: 'This sentence is way too long for one second' }])
    ).toEqual(['fast']);

    expect(maskProfanityInCaptions('That was damn cool')).toBe('That was d*** cool');
    expect(generateAutoHookTitle([{ id: '1', startTime: 0.5, endTime: 2, text: 'Wait until the end!' }])).toBe(
      'WAIT UNTIL THE END'
    );
    expect(
      elevateSubtitlesOverObstacles(
        [makeZone({ id: 'z', name: 'Sub', x: 10, y: 78, width: 80, height: 12 })],
        []
      )
    ).toBe('middle');
  });

  it('closes timeline ripple gaps, resolves snap targets, checks trim drift, and applies slider damping', () => {
    const compacted = closeTimelineRippleGaps([
      { id: 'a', startTime: 0, endTime: 2 },
      { id: 'b', startTime: 5, endTime: 7 },
    ]);
    expect(compacted[1].startTime).toBe(2);
    expect(compacted[1].endTime).toBe(4);

    const snap = pickSnapTargetPriority(4.1, 4.0, [{ id: 'm1', time: 4.15, label: 'Cut', color: '#fff' }]);
    expect(snap).toEqual({ snappedTime: 4, source: 'playhead' });

    expect(checkTrimSyncDrift(1.5, 0, [{ id: 's', startTime: 0, endTime: 1, text: 'Hi' }], [])).toBe(true);
    expect(computeDistanceDampedSliderValue(0.9, 60, 0, 100)).toBe(60);
  });

  it('validates platform compliance, computes target-size step-down, writes sidecars, and runs natural-language remixing', () => {
    const defaults = createDefaultEditorState(65);
    const issues = buildExportPreflightWarnings(
      { ...defaults.audio, isMuted: true },
      [],
      65,
      { ...defaults.exportConfig, profile: 'youtube_shorts', targetSizeMb: 4, resolution: '1080p' },
      { ...defaults.crop, aspectRatio: '9:16' }
    );
    expect(issues.some((i) => i.message.includes('60s'))).toBe(true);
    expect(issues.some((i) => i.message.includes('muted'))).toBe(true);

    expect(validateSocialPlatformCompliance({ ...defaults.crop, aspectRatio: '16:9' }, 20, { ...defaults.exportConfig, profile: 'tiktok_reels' }).length).toBe(1);
    expect(computeTargetSizeStepDownResolution(60, 4, '1080p')).toBe('480p');

    const sidecar = generateCreatorSidecarText({
      projectName: 'Demo',
      subtitles: [{ id: '1', startTime: 0, endTime: 2, text: 'Watch this trick' }],
      markers: [{ id: 'm', time: 12, label: 'Drop', color: '#0ea5e9' }],
      genomeId: 'viral_hype',
    });
    expect(sidecar).toContain('0:12 Drop');
    expect(deduplicateExportFilename('edit.mp4', ['edit.mp4', 'edit_v2.mp4'])).toBe('edit_v3.mp4');

    const rec = recommendGenomeFromTelemetry(null, { noir_cinema: 5 });
    expect(rec.genomeId).toBe('noir_cinema');
    expect(spawnEvolutionaryChildSeeds(100, 4)).toHaveLength(4);
    expect(encodeRecipeToHash(42, 'cyber_neon', 85)).toBe('#seed=42&genome=cyber_neon&intensity=85');

    const updatedTaste = updateLocalTasteProfile({ viral_hype: 2 }, 'viral_hype', 1);
    expect(updatedTaste.viral_hype).toBe(3);

    const baseState = createDefaultEditorState(20);
    const nlResult = runNaturalLanguageAutoEdit({
      prompt: 'moody 9:16 vocal boost under 8mb 15s',
      baseState,
      ctx: { duration: 20, videoWidth: 1920, videoHeight: 1080 },
    });
    expect(nlResult.finalState.crop.aspectRatio).toBe('9:16');
    expect(nlResult.finalState.filters.preset).toBe('noir');
    expect(nlResult.finalState.audio.compressorEnabled).toBe(true);
    expect(nlResult.finalState.exportConfig.targetSizeMb).toBe(8);
    expect(summarizePipelineGuardrailReasons(nlResult.finalState).length).toBeGreaterThan(0);

    const pacing = computeExactDurationPacing(20, 15);
    expect(pacing.playbackRate).toBe(1.15);
    expect(countDistinctAudioBgmLayers(nlResult.finalState.audioLayers)).toBe(0);

    const parsed = parseNaturalLanguageRecipe('lofi cyber 1:1', 12);
    expect(parsed.operations.some((o) => o.type === 'add_audio_layer')).toBe(true);
  });
});
