import { describe, it, expect } from 'vitest';
import {
  analyzeFrameTelemetry,
  buildIntelligentCleanSlatePlan,
  computePerceptualDifferenceHash,
  hammingDistanceHex,
  solveOverlayCollisions,
} from '../autoVideoAnalyzer';
import { createDefaultEditorState } from '../automationPipeline';

function makeFrame(
  width: number,
  height: number,
  painter: (x: number, y: number) => [number, number, number]
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = painter(x, y);
      const idx = (y * width + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }
  return buf;
}

describe('autoVideoAnalyzer', () => {
  it('detects black letterbox bars, warm color casts, bright text contrast, and corner spikes', () => {
    const w = 100;
    const h = 60;
    const frame = makeFrame(w, h, (x, y) => {
      // Top & bottom 10% black bars
      if (y < 6 || y >= 54) return [0, 0, 0];
      // Bright corner logo in top-left box
      if (x >= 5 && x <= 18 && y >= 7 && y <= 10) return [250, 250, 250];
      // Cool blue-cast mid-bright field
      return [90, 120, 180];
    });

    const telemetry = analyzeFrameTelemetry(frame, w, h);
    expect(telemetry.letterboxBars.hasBars).toBe(true);
    expect(telemetry.letterboxBars.topPct).toBeGreaterThanOrEqual(8);
    expect(telemetry.letterboxBars.bottomPct).toBeGreaterThanOrEqual(8);
    expect(telemetry.temperatureAdjust).toBeGreaterThan(0); // warms blue cast
    expect(telemetry.cornerSignals.some((c) => c.corner === 'top_left' && c.likelyWatermark)).toBe(true);
    expect(telemetry.dominantGradient).toContain('linear-gradient');

    const plan = buildIntelligentCleanSlatePlan(telemetry, {
      duration: 10,
      videoWidth: 1280,
      videoHeight: 720,
    });
    expect(plan.some((op) => op.type === 'set_crop')).toBe(true);
    expect(plan.some((op) => op.type === 'set_filter')).toBe(true);
    expect(plan.some((op) => op.type === 'add_watermark')).toBe(true);
    expect(plan.some((op) => op.type === 'set_audio')).toBe(true);
  });

  it('computes distinct perceptual dHashes for distinct frame structures', () => {
    const leftBright = makeFrame(36, 24, (x) => (x < 18 ? [240, 240, 240] : [20, 20, 20]));
    const rightBright = makeFrame(36, 24, (x) => (x >= 18 ? [240, 240, 240] : [20, 20, 20]));
    const rampAsc = makeFrame(36, 24, (x) => {
      const v = Math.round((x / 35) * 255);
      return [v, v, v];
    });
    const rampDesc = makeFrame(36, 24, (x) => {
      const v = Math.round(((35 - x) / 35) * 255);
      return [v, v, v];
    });

    const h1 = computePerceptualDifferenceHash(leftBright, 36, 24);
    const h2 = computePerceptualDifferenceHash(rightBright, 36, 24);
    const hAsc = computePerceptualDifferenceHash(rampAsc, 36, 24);
    const hDesc = computePerceptualDifferenceHash(rampDesc, 36, 24);

    expect(h1).toHaveLength(16);
    expect(hammingDistanceHex(h1, h1)).toBe(0);
    expect(hammingDistanceHex(h1, h2)).toBeGreaterThanOrEqual(8);
    expect(hammingDistanceHex(hAsc, hDesc)).toBeGreaterThanOrEqual(32);
  });

  it('solves 2D spatial collisions so stickers, text, and PiP avoid active watermark zones', () => {
    const state = createDefaultEditorState(10);
    state.zones.push({
      id: 'wm_collide',
      name: 'Block Corner',
      type: 'blur',
      shape: 'rect',
      x: 66,
      y: 62,
      width: 28,
      height: 30,
      blurStrength: 20,
      mosaicSize: 12,
      inpaintDirection: 'auto',
      solidColor: '#000',
      solidOpacity: 1,
      solidRadius: 4,
      text: '',
      textColor: '#fff',
      textBgColor: '#000',
      fontSize: 14,
      fontWeight: 'bold',
      fontFamily: 'sans-serif',
      startTime: 0,
      endTime: 10,
      isActive: true,
    });
    state.videoLayers.push({
      id: 'vl_overlap',
      name: 'PiP',
      type: 'pip_video',
      url: 'blob:test',
      startTime: 0,
      endTime: 10,
      x: 66,
      y: 62,
      width: 26,
      height: 28,
      opacity: 0.9,
      blendMode: 'normal',
      volume: 0.5,
      isMuted: true,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: '#6366f1',
      hasShadow: true,
      isActive: true,
    });
    state.stickers.push({
      id: 'stk_overlap',
      name: 'Badge',
      category: 'reaction',
      content: '🔥',
      x: 68,
      y: 64,
      width: 12,
      height: 12,
      startTime: 0,
      endTime: 10,
      isActive: true,
    });

    const resolved = solveOverlayCollisions(state, 10);
    // Video layer must relocate away from (66, 62) watermark zone
    expect(resolved.videoLayers[0].x !== 66 || resolved.videoLayers[0].y !== 62).toBe(true);
    // Sticker must relocate away from (68, 64)
    expect(resolved.stickers[0].x !== 68 || resolved.stickers[0].y !== 64).toBe(true);
  });
});
