import { describe, it, expect } from 'vitest';
import {
  trackCornerMotionBetweenFrames,
  computeTemporalMedianCleanPlate,
  invertTranslucentWatermarkAlpha,
  detectHardSubtitleBand,
  classifyStationIdCorner,
  isSkinTonePixel,
  computeSkinSafeFraction,
  computeResolutionAdaptiveBlur,
  interpolateSmoothZonePosition,
  computeRgbaParadeAndHistogram,
  matchShotColorParameters,
  analyzeAudioEnvelopeAndBeats,
  calculateSilenceCutKeepSegments,
  applyNormalizedGainToTargetLufs,
  generateImpulseResponseSamples,
  interpolateVolumeKeyframes,
  semitonesToPlaybackRatio,
  decorateKeywordsWithEmoji,
  chunkSubtitleCues,
  smartWrapCaptionLines,
  getActiveWordIndex,
  reorderLayerArray,
  interpolateLayerMotionPath,
  bladeSplitTimedItem,
  buildBezierSpeedRampCurve,
  estimateTwoPassTargetBitrateBps,
  buildMultiAspectOperationSets,
  extractFilmstripTimestamps,
} from '../advancedVideoAlgorithms';
import { WatermarkZone, VideoLayerItem, SubtitleCue } from '../../types/editor';

function makeSolidFrame(w: number, h: number, r: number, g: number, b: number): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    buf[i * 4] = r;
    buf[i * 4 + 1] = g;
    buf[i * 4 + 2] = b;
    buf[i * 4 + 3] = 255;
  }
  return buf;
}

describe('advancedVideoAlgorithms', () => {
  it('tracks corner block translation via SAD optical flow', () => {
    const w = 64;
    const h = 48;
    const f1 = makeSolidFrame(w, h, 20, 20, 20);
    const f2 = makeSolidFrame(w, h, 20, 20, 20);

    // Draw high-contrast 8x8 white patch at (12, 10) in f1 and shifted +4px X, +2px Y in f2
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const i1 = ((10 + y) * w + (12 + x)) * 4;
        const i2 = ((12 + y) * w + (16 + x)) * 4;
        f1[i1] = f1[i1 + 1] = f1[i1 + 2] = 240;
        f2[i2] = f2[i2 + 1] = f2[i2 + 2] = 240;
      }
    }

    const res = trackCornerMotionBetweenFrames(
      f1,
      f2,
      w,
      h,
      { x: (12 / w) * 100, y: (10 / h) * 100, width: (12 / w) * 100, height: (10 / h) * 100 },
      8
    );
    expect(res.dxPct).toBeGreaterThan(0);
    expect(res.dyPct).toBeGreaterThan(0);
    expect(res.confidence).toBeGreaterThan(0.5);
  });

  it('repairs moving occlusions with temporal median clean plate', () => {
    const w = 16;
    const h = 16;
    const cleanA = makeSolidFrame(w, h, 40, 80, 120);
    const cleanB = makeSolidFrame(w, h, 40, 80, 120);
    const corrupted = makeSolidFrame(w, h, 40, 80, 120);
    // White glitch in frame 3 inside ROI
    for (let y = 2; y < 8; y++) {
      for (let x = 2; x < 8; x++) {
        const idx = (y * w + x) * 4;
        corrupted[idx] = 255;
        corrupted[idx + 1] = 255;
        corrupted[idx + 2] = 255;
      }
    }
    const median = computeTemporalMedianCleanPlate([cleanA, corrupted, cleanB], w, h, {
      x: 0,
      y: 0,
      width: 50,
      height: 50,
    });
    const probe = (4 * w + 4) * 4;
    expect(median[probe]).toBe(40);
    expect(median[probe + 1]).toBe(80);
    expect(median[probe + 2]).toBe(120);
  });

  it('recovers underlying color using reverse alpha unblending', () => {
    const w = 10;
    const h = 10;
    // True bg = (60, 100, 140), white watermark alpha = 0.4 => blended = (138, 162, 186)
    const blended = makeSolidFrame(w, h, 138, 162, 186);
    const unblended = invertTranslucentWatermarkAlpha(blended, w, h, { x: 0, y: 0, width: 100, height: 100 }, 0.4, 255);
    expect(unblended[0]).toBeCloseTo(60, 0);
    expect(unblended[1]).toBeCloseTo(100, 0);
    expect(unblended[2]).toBeCloseTo(140, 0);
  });

  it('detects hard burn-in subtitle bands & classifies corners accurately', () => {
    const w = 60;
    const h = 40;
    const frame = makeSolidFrame(w, h, 10, 10, 10);
    // High contrast alternating white/black text stripes in bottom 75%..88% rows
    for (let y = 30; y <= 34; y++) {
      for (let x = 15; x < 45; x++) {
        if (x % 2 === 0) {
          const i = (y * w + x) * 4;
          frame[i] = frame[i + 1] = frame[i + 2] = 250;
        }
      }
    }
    const band = detectHardSubtitleBand(frame, w, h);
    expect(band.detected).toBe(true);
    expect(band.bandBox).not.toBeNull();

    const cleanClass = classifyStationIdCorner(frame, w, h, { x: 0, y: 0, width: 25, height: 15 });
    expect(cleanClass).toBe('clean');
  });

  it('evaluates skin-tone safety, adaptive blur, and keyframe spline interpolation', () => {
    expect(isSkinTonePixel(215, 160, 130)).toBe(true);
    expect(isSkinTonePixel(20, 60, 220)).toBe(false);

    const skinFrame = makeSolidFrame(8, 8, 215, 160, 130);
    expect(computeSkinSafeFraction(skinFrame, 8, 8, { x: 0, y: 0, width: 100, height: 100 })).toBe(1);

    expect(computeResolutionAdaptiveBlur(20, 2560)).toBe(40);
    expect(computeResolutionAdaptiveBlur(20, 640)).toBe(10);

    const zone: WatermarkZone = {
      id: 'z1',
      name: 'Mover',
      type: 'blur',
      x: 10,
      y: 10,
      width: 20,
      height: 10,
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
      keyframes: [
        { time: 0, x: 10, y: 20 },
        { time: 4, x: 50, y: 60 },
      ],
      startTime: 0,
      endTime: 5,
      isActive: true,
    };
    const mid = interpolateSmoothZonePosition(zone, 2);
    expect(mid.x).toBe(30);
    expect(mid.y).toBe(40);
  });

  it('computes RGBA parade stats and shot-to-shot color match deltas', () => {
    const f = makeSolidFrame(16, 16, 200, 120, 80);
    const stats = computeRgbaParadeAndHistogram(f, 16, 16, 8);
    expect(stats.avgR).toBe(200);
    expect(stats.avgG).toBe(120);
    expect(stats.avgB).toBe(80);
    expect(stats.redBins.length).toBe(8);

    const matched = matchShotColorParameters(
      { avgLuma: 80, contrastSpan: 60, avgR: 90, avgG: 90, avgB: 90 },
      { avgLuma: 140, contrastSpan: 90, avgR: 160, avgG: 130, avgB: 100 }
    );
    expect(matched.brightness).toBeGreaterThan(100);
    expect(matched.contrast).toBeGreaterThan(100);
    expect(matched.temperature).toBeGreaterThan(0);
  });

  it('analyzes audio LUFS, beat transients, silence gaps, IR, keyframes, and pitch', () => {
    const sr = 1000;
    const len = 4000; // 4 seconds
    const pcm = new Float32Array(len);
    // Beat spikes at 0.5s, 1.5s; silence between 2.0s and 3.5s
    for (let i = 450; i < 600; i++) pcm[i] = 0.8;
    for (let i = 1450; i < 1600; i++) pcm[i] = 0.8;

    const analysis = analyzeAudioEnvelopeAndBeats(pcm, sr, 0.2, 0.5);
    expect(analysis.beatTimes.length).toBeGreaterThanOrEqual(2);
    expect(analysis.silentGaps.length).toBeGreaterThanOrEqual(1);
    expect(analysis.estimatedBpm).toBe(60);

    const keeps = calculateSilenceCutKeepSegments(4.0, [{ start: 2.0, end: 3.5 }], 0.05);
    expect(keeps.length).toBe(2);
    expect(keeps[0].end).toBeCloseTo(2.05, 2);

    const norm = applyNormalizedGainToTargetLufs(-20, -14);
    expect(norm.gainDb).toBe(6);
    expect(norm.gainLinear).toBeGreaterThan(1.9);

    const ir = generateImpulseResponseSamples(8000, 'studio');
    expect(ir.left.length).toBeGreaterThan(1000);
    expect(Math.abs(ir.left[0])).toBeGreaterThan(Math.abs(ir.left[ir.left.length - 1]));

    expect(interpolateVolumeKeyframes([{ time: 0, gain: 1 }, { time: 2, gain: 0.2 }], 1)).toBeCloseTo(0.6, 2);
    expect(semitonesToPlaybackRatio(12)).toBe(2);
    expect(semitonesToPlaybackRatio(-12)).toBe(0.5);
  });

  it('supports kinetic caption emoji decoration, 3-word chunking, wrapping, and active word index', () => {
    expect(decorateKeywordsWithEmoji('This is viral')).toContain('🔥');
    expect(decorateKeywordsWithEmoji('Plain sentence')).toBe('Plain sentence');

    const cues: SubtitleCue[] = [
      { id: 'c1', startTime: 0, endTime: 4, text: 'one two three four five six' },
    ];
    const chunked = chunkSubtitleCues(cues, 3);
    expect(chunked.length).toBe(2);
    expect(chunked[0].text).toBe('one two three');
    expect(chunked[1].startTime).toBe(2);

    const lines = smartWrapCaptionLines('Hello amazing creator studio tools today', 15);
    expect(lines.length).toBeGreaterThanOrEqual(2);
    lines.forEach((l) => expect(l.length).toBeLessThanOrEqual(20));

    expect(getActiveWordIndex(cues[0], 0.1)).toBe(0);
    expect(getActiveWordIndex(cues[0], 3.9)).toBe(5);
  });

  it('reorders NLE layers, splits timed items, builds speed curves, multi-aspect packs & bitrates', () => {
    expect(reorderLayerArray(['a', 'b', 'c'], 1, 'up')).toEqual(['b', 'a', 'c']);
    expect(reorderLayerArray(['a', 'b', 'c'], 0, 'down')).toEqual(['b', 'a', 'c']);

    const pip: VideoLayerItem = {
      id: 'v1',
      name: 'PiP',
      type: 'pip_video',
      url: 'blob:1',
      startTime: 0,
      endTime: 10,
      x: 10,
      y: 10,
      width: 30,
      height: 30,
      opacity: 1,
      blendMode: 'normal',
      volume: 1,
      isMuted: true,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#fff',
      hasShadow: true,
      isActive: true,
      keyframes: [
        { time: 0, x: 10, y: 10 },
        { time: 10, x: 70, y: 70 },
      ],
    };
    const path = interpolateLayerMotionPath(pip, 5);
    expect(path.x).toBe(40);
    expect(path.y).toBe(40);

    const split = bladeSplitTimedItem({ id: 'x', name: 'Clip', startTime: 0, endTime: 10 }, 4);
    expect(split).not.toBeNull();
    expect(split![0].endTime).toBe(4);
    expect(split![1].startTime).toBe(4);

    const ramp = buildBezierSpeedRampCurve(10, 'bullet_time');
    expect(ramp.some((pt) => pt.rate < 0.6)).toBe(true);

    const bps = estimateTwoPassTargetBitrateBps(10, 8, 128_000);
    expect(bps).toBeGreaterThan(5_000_000);

    const packs = buildMultiAspectOperationSets(['9:16', '1:1', '16:9']);
    expect(packs).toHaveLength(3);
    expect(packs[0].aspectRatio).toBe('9:16');

    const stamps = extractFilmstripTimestamps(10, 5);
    expect(stamps).toEqual([0, 2.5, 5, 7.5, 10]);
  });
});
