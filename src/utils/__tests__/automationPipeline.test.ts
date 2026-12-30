import { describe, it, expect } from 'vitest';
import {
  applyEditorOperation,
  applyOperationSequence,
  AutomationExecutionContext,
  buildRandomOperationSequence,
  cloneEditorState,
  createDefaultEditorState,
  createSeededRng,
  EditorOperation,
  sanitizeEditorState,
} from '../automationPipeline';

const BASE_CTX: AutomationExecutionContext = {
  duration: 12,
  videoWidth: 1920,
  videoHeight: 1080,
  currentTime: 2,
  primaryVideoUrl: 'blob:demo-clip',
  defaultHandle: '@vanishcut',
};

describe('automationPipeline (Headless Future-Proof Engine)', () => {
  it('builds safe defaults and deep clones independently', () => {
    const state = createDefaultEditorState(15);
    expect(state.settings.trimStart).toBe(0);
    expect(state.settings.trimEnd).toBe(15);
    expect(state.filters.brightness).toBe(100);
    expect(state.crop.width).toBe(100);

    const cloned = cloneEditorState(state);
    cloned.filters.brightness = 140;
    expect(state.filters.brightness).toBe(100);
  });

  it('sanitizes corrupt, inverted, or out-of-range parameters safely', () => {
    const dirty = createDefaultEditorState(10);
    dirty.crop = {
      enabled: true,
      aspectRatio: 'free',
      x: 99,
      y: -15,
      width: 500,
      height: 0,
      zoom: 99,
      panX: -500,
      panY: 500,
    };
    dirty.filters.brightness = 9999;
    dirty.filters.hueRotate = -45;
    dirty.settings.playbackRate = 0.01;
    dirty.settings.trimStart = 9.9;
    dirty.settings.trimEnd = 2;
    dirty.zones.push({
      id: 'bad_zone',
      name: 'Dirty',
      type: 'blur',
      x: -20,
      y: 120,
      width: 0,
      height: 200,
      blurStrength: 999,
      mosaicSize: 1,
      inpaintDirection: 'auto',
      solidColor: '#000',
      solidOpacity: 1,
      solidRadius: 4,
      text: '',
      textColor: '#fff',
      textBgColor: '#000',
      fontSize: 12,
      fontWeight: 'bold',
      fontFamily: 'sans-serif',
      startTime: 25,
      endTime: 1,
      isActive: true,
    });

    const clean = sanitizeEditorState(dirty, 10);
    expect(clean.crop.x).toBeLessThanOrEqual(95);
    expect(clean.crop.y).toBeGreaterThanOrEqual(0);
    expect(clean.crop.width).toBeLessThanOrEqual(100 - clean.crop.x);
    expect(clean.crop.height).toBeGreaterThanOrEqual(5);
    expect(clean.crop.zoom).toBe(3);
    expect(clean.filters.brightness).toBe(200);
    expect(clean.filters.hueRotate).toBe(315);
    expect(clean.settings.playbackRate).toBe(0.25);
    expect(clean.settings.trimEnd).toBeGreaterThan(clean.settings.trimStart);

    const z = clean.zones[0];
    expect(z.x).toBe(0);
    expect(z.y).toBe(96);
    expect(z.width).toBeGreaterThanOrEqual(2);
    expect(z.blurStrength).toBe(60);
    expect(z.mosaicSize).toBe(2);
    expect(z.endTime).toBeGreaterThanOrEqual(z.startTime);
  });

  it('executes every discrete EditorOperation cleanly and deterministically', () => {
    const ops: EditorOperation[] = [
      { type: 'add_watermark', params: { id: 'wm_1', type: 'blur', x: 5, y: 5, width: 20, height: 8 } },
      { type: 'update_watermark', id: 'wm_1', params: { type: 'mosaic', mosaicSize: 18 } },
      { type: 'set_crop', params: { enabled: true, aspectRatio: '9:16', x: 30, width: 40 } },
      { type: 'set_background', params: { type: 'gradient', blurAmount: 30 } },
      { type: 'set_filter', params: { preset: 'cyberpunk', contrast: 125 } },
      { type: 'set_effects', params: { vignette: 35, filmGrain: 20, bloom: 6 } },
      { type: 'set_audio', params: { eqPreset: 'vocal_boost', volume: 1.3 } },
      { type: 'set_transform', params: { playbackRate: 1.25, flipHorizontal: true } },
      { type: 'add_text', params: { text: 'AUTO HOOK', x: 50, y: 18 } },
      { type: 'add_subtitle', params: { text: 'Opening caption', startTime: 0, endTime: 3 } },
      { type: 'shift_subtitles', deltaSeconds: 1.5 },
      { type: 'set_subtitle_style', params: { stylePreset: 'karaoke', position: 'top' } },
      { type: 'add_sticker', params: { content: '🔥', name: 'Fire' } },
      { type: 'add_video_layer', params: { url: 'blob:demo-clip', maskShape: 'circle' } },
      { type: 'add_audio_layer', params: { presetMusic: 'lofi_chill', volume: 0.4 } },
      { type: 'add_marker', params: { time: 4, label: 'Drop' } },
      { type: 'set_export_config', params: { format: 'webm', fps: 60 } },
    ];

    const start = createDefaultEditorState(BASE_CTX.duration);
    const { state, log } = applyOperationSequence(start, ops, BASE_CTX);

    expect(log).toHaveLength(ops.length);
    expect(state.zones[0].type).toBe('mosaic');
    expect(state.crop.aspectRatio).toBe('9:16');
    expect(state.filters.preset).toBe('cyberpunk');
    expect(state.effects.vignette).toBe(35);
    expect(state.audio.eqPreset).toBe('vocal_boost');
    expect(state.settings.playbackRate).toBe(1.25);
    expect(state.texts[0].text).toBe('AUTO HOOK');
    expect(state.subtitles[0].startTime).toBe(1.5);
    expect(state.subtitleStyle.stylePreset).toBe('karaoke');
    expect(state.stickers).toHaveLength(1);
    expect(state.videoLayers[0].maskShape).toBe('circle');
    expect(state.audioLayers[0].presetMusic).toBe('lofi_chill');
    expect(state.markers[0].label).toBe('Drop');
    expect(state.exportConfig.fps).toBe(60);

    const reset = applyEditorOperation(state, { type: 'reset_editor' }, BASE_CTX).nextState;
    expect(reset.zones).toHaveLength(0);
    expect(reset.texts).toHaveLength(0);
    expect(reset.filters.preset).toBe('normal');
  });

  it('produces identical PRNG & random operation plans for identical seeds', () => {
    const r1 = createSeededRng(4242);
    const r2 = createSeededRng(4242);
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);

    const seqA = buildRandomOperationSequence(98765, BASE_CTX, { minSteps: 4, maxSteps: 7 });
    const seqB = buildRandomOperationSequence(98765, BASE_CTX, { minSteps: 4, maxSteps: 7 });
    const seqDiff = buildRandomOperationSequence(11111, BASE_CTX, { minSteps: 4, maxSteps: 7 });

    expect(seqA).toEqual(seqB);
    expect(seqA.length).toBeGreaterThanOrEqual(4);
    expect(seqA.length).toBeLessThanOrEqual(7);
    expect(seqA).not.toEqual(seqDiff);
  });

  it('fuzz-tests 30 seeded random sequences without NaN, bounds violations, or inverted timelines', () => {
    const contexts: AutomationExecutionContext[] = [
      { duration: 6, videoWidth: 1920, videoHeight: 1080, primaryVideoUrl: 'blob:landscape' },
      { duration: 15, videoWidth: 1080, videoHeight: 1920, primaryVideoUrl: 'blob:portrait' },
      { duration: 2.5, videoWidth: 1080, videoHeight: 1080 },
    ];

    for (let seed = 1; seed <= 30; seed++) {
      const ctx = contexts[seed % contexts.length];
      const ops = buildRandomOperationSequence(seed * 7919, ctx);
      const { state } = applyOperationSequence(createDefaultEditorState(ctx.duration), ops, ctx);

      expect(Number.isFinite(state.filters.brightness)).toBe(true);
      expect(Number.isFinite(state.crop.width)).toBe(true);
      expect(state.crop.x + state.crop.width).toBeLessThanOrEqual(100.001);
      expect(state.crop.y + state.crop.height).toBeLessThanOrEqual(100.001);
      expect(state.settings.trimEnd).toBeGreaterThan(state.settings.trimStart);
      expect(state.settings.trimEnd).toBeLessThanOrEqual(ctx.duration + 0.001);

      for (const z of state.zones) {
        expect(z.endTime).toBeGreaterThan(z.startTime);
      }
      for (const vl of state.videoLayers) {
        expect(vl.endTime).toBeGreaterThan(vl.startTime);
      }
    }
  });
});
