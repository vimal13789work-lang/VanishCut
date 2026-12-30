import {
  AspectRatioOption,
  KeyframePosition,
  SubtitleCue,
  VideoLayerItem,
  WatermarkZone,
} from '../types/editor';
import { FrameTelemetry } from './autoVideoAnalyzer';
import { EditorOperation } from './automationPipeline';

/**
 * Advanced offline video, audio, subtitle, color, and NLE algorithms.
 * Designed as pure, deterministic math helpers so both browser canvas/WebAudio
 * execution and headless Vitest verification share identical signal processing.
 */

export interface NormalizedBox {
  x: number; // 0..100
  y: number; // 0..100
  width: number; // 0..100
  height: number; // 0..100
}

export interface OpticalFlowShiftResult {
  nextX: number;
  nextY: number;
  dxPct: number;
  dyPct: number;
  confidence: number;
}

/**
 * 2D block-matching SAD optical-flow tracker between two RGBA frames.
 * Tracks moving or drifting watermarks / station logos across frames and updates keyframe coordinates.
 */
export function trackCornerMotionBetweenFrames(
  prevRgba: Uint8ClampedArray,
  nextRgba: Uint8ClampedArray,
  width: number,
  height: number,
  box: NormalizedBox,
  searchRadiusPx = 12
): OpticalFlowShiftResult {
  if (width < 8 || height < 8 || prevRgba.length < width * height * 4 || nextRgba.length < width * height * 4) {
    return { nextX: box.x, nextY: box.y, dxPct: 0, dyPct: 0, confidence: 0 };
  }

  const bx = Math.max(0, Math.min(width - 4, Math.round((box.x / 100) * width)));
  const by = Math.max(0, Math.min(height - 4, Math.round((box.y / 100) * height)));
  const bw = Math.max(4, Math.min(width - bx, Math.round((box.width / 100) * width)));
  const bh = Math.max(4, Math.min(height - by, Math.round((box.height / 100) * height)));

  const stepX = Math.max(1, Math.floor(bw / 10));
  const stepY = Math.max(1, Math.floor(bh / 8));

  let bestDx = 0;
  let bestDy = 0;
  let bestSad = Infinity;
  let zeroSad = 0;

  for (let dy = -searchRadiusPx; dy <= searchRadiusPx; dy += 2) {
    for (let dx = -searchRadiusPx; dx <= searchRadiusPx; dx += 2) {
      if (bx + dx < 0 || by + dy < 0 || bx + dx + bw > width || by + dy + bh > height) continue;

      let sad = 0;
      let count = 0;
      for (let py = 0; py < bh; py += stepY) {
        for (let px = 0; px < bw; px += stepX) {
          const i1 = ((by + py) * width + (bx + px)) * 4;
          const i2 = ((by + py + dy) * width + (bx + px + dx)) * 4;
          const luma1 = 0.299 * prevRgba[i1] + 0.587 * prevRgba[i1 + 1] + 0.114 * prevRgba[i1 + 2];
          const luma2 = 0.299 * nextRgba[i2] + 0.587 * nextRgba[i2 + 1] + 0.114 * nextRgba[i2 + 2];
          sad += Math.abs(luma1 - luma2);
          count++;
        }
      }
      const avgSad = count > 0 ? sad / count : Infinity;
      if (dx === 0 && dy === 0) zeroSad = avgSad;
      if (avgSad < bestSad) {
        bestSad = avgSad;
        bestDx = dx;
        bestDy = dy;
      }
    }
  }

  const dxPct = (bestDx / width) * 100;
  const dyPct = (bestDy / height) * 100;
  const confidence =
    bestSad === Infinity
      ? 0
      : Number(Math.max(0, Math.min(1, 1 - bestSad / Math.max(40, zeroSad + 10))).toFixed(2));

  return {
    nextX: Number(Math.max(0, Math.min(100 - box.width, box.x + dxPct)).toFixed(2)),
    nextY: Number(Math.max(0, Math.min(100 - box.height, box.y + dyPct)).toFixed(2)),
    dxPct: Number(dxPct.toFixed(2)),
    dyPct: Number(dyPct.toFixed(2)),
    confidence,
  };
}

/**
 * Temporal Multi-Frame Median Clean-Plate Repair:
 * Removes moving foreground occlusions or floating watermarks by taking the pixel-wise median across N frames.
 */
export function computeTemporalMedianCleanPlate(
  frames: Uint8ClampedArray[],
  width: number,
  height: number,
  box?: NormalizedBox
): Uint8ClampedArray {
  if (frames.length === 0) return new Uint8ClampedArray(width * height * 4);
  const out = new Uint8ClampedArray(frames[0]);
  if (frames.length === 1) return out;

  const sx = box ? Math.max(0, Math.floor((box.x / 100) * width)) : 0;
  const sy = box ? Math.max(0, Math.floor((box.y / 100) * height)) : 0;
  const ex = box ? Math.min(width, Math.ceil(((box.x + box.width) / 100) * width)) : width;
  const ey = box ? Math.min(height, Math.ceil(((box.y + box.height) / 100) * height)) : height;

  const n = frames.length;
  const buf = new Uint8Array(n);
  const mid = Math.floor(n / 2);

  for (let y = sy; y < ey; y++) {
    for (let x = sx; x < ex; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        for (let f = 0; f < n; f++) {
          buf[f] = frames[f][idx + c];
        }
        buf.sort();
        out[idx + c] = buf[mid];
      }
      out[idx + 3] = 255;
    }
  }
  return out;
}

/**
 * Semi-Transparent Opacity Inversion (Reverse Alpha Matting):
 * Recovers underlying background pixels under a known semi-transparent white watermark:
 * B = (C - alpha * wmLevel) / (1 - alpha).
 */
export function invertTranslucentWatermarkAlpha(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  box: NormalizedBox,
  estimatedAlpha = 0.35,
  watermarkLevel = 255
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  const alpha = Math.max(0.05, Math.min(0.88, estimatedAlpha));
  const denom = 1 - alpha;

  const sx = Math.max(0, Math.floor((box.x / 100) * width));
  const sy = Math.max(0, Math.floor((box.y / 100) * height));
  const ex = Math.min(width, Math.ceil(((box.x + box.width) / 100) * width));
  const ey = Math.min(height, Math.ceil(((box.y + box.height) / 100) * height));

  for (let y = sy; y < ey; y++) {
    for (let x = sx; x < ex; x++) {
      const idx = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const recovered = (out[idx + c] - alpha * watermarkLevel) / denom;
        out[idx + c] = Math.max(0, Math.min(255, Math.round(recovered)));
      }
    }
  }
  return out;
}

/**
 * Scans lower region (y >= 68%..94%) for hardcoded high-contrast burn-in subtitle bands.
 */
export function detectHardSubtitleBand(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): { detected: boolean; bandBox: NormalizedBox | null; horizontalEdgeScore: number } {
  if (width < 8 || height < 8) {
    return { detected: false, bandBox: null, horizontalEdgeScore: 0 };
  }

  const startY = Math.floor(height * 0.68);
  const endY = Math.floor(height * 0.94);
  const startX = Math.floor(width * 0.12);
  const endX = Math.floor(width * 0.88);

  let highEdgeRows = 0;
  let firstRow = -1;
  let lastRow = -1;
  let peakScore = 0;

  for (let y = startY; y < endY; y++) {
    let rowEdges = 0;
    let brightPixels = 0;
    for (let x = startX; x < endX - 1; x++) {
      const i1 = (y * width + x) * 4;
      const i2 = (y * width + (x + 1)) * 4;
      const l1 = 0.299 * rgba[i1] + 0.587 * rgba[i1 + 1] + 0.114 * rgba[i1 + 2];
      const l2 = 0.299 * rgba[i2] + 0.587 * rgba[i2 + 1] + 0.114 * rgba[i2 + 2];
      if (Math.abs(l1 - l2) > 48) rowEdges++;
      if (l1 > 210) brightPixels++;
    }
    const span = Math.max(1, endX - startX);
    const edgeRatio = rowEdges / span;
    const brightRatio = brightPixels / span;
    const score = edgeRatio * 0.7 + brightRatio * 0.3;
    if (score > peakScore) peakScore = score;
    if (edgeRatio > 0.05 && brightRatio > 0.04) {
      highEdgeRows++;
      if (firstRow === -1) firstRow = y;
      lastRow = y;
    }
  }

  const detected = highEdgeRows >= 2;
  if (!detected || firstRow === -1) {
    return {
      detected: false,
      bandBox: null,
      horizontalEdgeScore: Number((peakScore * 100).toFixed(1)),
    };
  }

  const yPct = Math.max(60, Number(((firstRow / height) * 100 - 1.5).toFixed(1)));
  const hPct = Math.min(26, Math.max(8, Number((((lastRow - firstRow) / height) * 100 + 3.5).toFixed(1))));

  return {
    detected: true,
    bandBox: { x: 10, y: yPct, width: 80, height: hPct },
    horizontalEdgeScore: Number((peakScore * 100).toFixed(1)),
  };
}

/**
 * Classifies a corner watermark candidate region into semantic classes.
 */
export function classifyStationIdCorner(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  box: NormalizedBox
): 'station_logo' | 'handle_text' | 'timestamp' | 'clean' {
  const sx = Math.max(0, Math.floor((box.x / 100) * width));
  const sy = Math.max(0, Math.floor((box.y / 100) * height));
  const ex = Math.min(width, Math.ceil(((box.x + box.width) / 100) * width));
  const ey = Math.min(height, Math.ceil(((box.y + box.height) / 100) * height));

  let transitions = 0;
  let chromaPixels = 0;
  let samples = 0;

  for (let y = sy; y < ey; y++) {
    for (let x = sx; x < ex - 1; x++) {
      const idx = (y * width + x) * 4;
      const idx2 = (y * width + x + 1) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const l1 = 0.299 * r + 0.587 * g + 0.114 * b;
      const l2 = 0.299 * rgba[idx2] + 0.587 * rgba[idx2 + 1] + 0.114 * rgba[idx2 + 2];
      if (Math.abs(l1 - l2) > 40) transitions++;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 35) chromaPixels++;
      samples++;
    }
  }

  if (samples === 0) return 'clean';
  const transRate = transitions / samples;
  const chromaRate = chromaPixels / samples;

  if (transRate < 0.025) return 'clean';
  if (chromaRate > 0.22) return 'station_logo';
  if (box.width > 24 && box.height < 10) return 'handle_text';
  return 'timestamp';
}

/**
 * Skin-tone avoidance check using YCbCr chromaticity envelope.
 */
export function isSkinTonePixel(r: number, g: number, b: number): boolean {
  if (r < 60 || g < 40 || b < 20) return false;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && r > g && r > b;
}

export function computeSkinSafeFraction(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  box: NormalizedBox
): number {
  const sx = Math.max(0, Math.floor((box.x / 100) * width));
  const sy = Math.max(0, Math.floor((box.y / 100) * height));
  const ex = Math.min(width, Math.ceil(((box.x + box.width) / 100) * width));
  const ey = Math.min(height, Math.ceil(((box.y + box.height) / 100) * height));

  let total = 0;
  let skinCount = 0;
  for (let y = sy; y < ey; y++) {
    for (let x = sx; x < ex; x++) {
      const idx = (y * width + x) * 4;
      if (isSkinTonePixel(rgba[idx], rgba[idx + 1], rgba[idx + 2])) skinCount++;
      total++;
    }
  }
  return total === 0 ? 0 : Number((skinCount / total).toFixed(3));
}

export function computeResolutionAdaptiveBlur(baseBlurPx: number, videoWidth: number): number {
  const ratio = Math.max(0.4, Math.min(3, (videoWidth || 1280) / 1280));
  return Math.max(4, Math.min(60, Math.round(baseBlurPx * ratio)));
}

/**
 * Evaluates spline/smooth keyframe position interpolation across a WatermarkZone's keyframes.
 */
export function interpolateSmoothZonePosition(
  zone: WatermarkZone,
  currentTime: number
): { x: number; y: number } {
  const kfs: KeyframePosition[] = zone.keyframes || [];
  if (kfs.length === 0) return { x: zone.x, y: zone.y };
  const sorted = [...kfs].sort((a, b) => a.time - b.time);
  if (currentTime <= sorted[0].time) return { x: sorted[0].x, y: sorted[0].y };
  if (currentTime >= sorted[sorted.length - 1].time) {
    return { x: sorted[sorted.length - 1].x, y: sorted[sorted.length - 1].y };
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (currentTime >= a.time && currentTime <= b.time) {
      const u = (currentTime - a.time) / Math.max(0.0001, b.time - a.time);
      // Cubic smoothstep easing
      const ease = u * u * (3 - 2 * u);
      return {
        x: a.x + (b.x - a.x) * ease,
        y: a.y + (b.y - a.y) * ease,
      };
    }
  }
  return { x: zone.x, y: zone.y };
}

// ============================================================
// COLOR SCOPES, SHOT MATCHING & SELECTIVE HSL
// ============================================================

export interface RgbParadeHistogramStats {
  redBins: number[];
  greenBins: number[];
  blueBins: number[];
  lumaBins: number[];
  clippedHighlightsPct: number;
  crushedShadowsPct: number;
  avgR: number;
  avgG: number;
  avgB: number;
}

export function computeRgbaParadeAndHistogram(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  bins = 16
): RgbParadeHistogramStats {
  const redBins = new Array<number>(bins).fill(0);
  const greenBins = new Array<number>(bins).fill(0);
  const blueBins = new Array<number>(bins).fill(0);
  const lumaBins = new Array<number>(bins).fill(0);

  const totalPx = Math.max(1, Math.min(rgba.length / 4, width * height));
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let highClip = 0;
  let lowCrush = 0;
  const step = Math.max(1, Math.floor(totalPx / 2048));
  let samples = 0;

  for (let p = 0; p < totalPx; p += step) {
    const idx = p * 4;
    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    redBins[Math.min(bins - 1, Math.floor((r / 256) * bins))]++;
    greenBins[Math.min(bins - 1, Math.floor((g / 256) * bins))]++;
    blueBins[Math.min(bins - 1, Math.floor((b / 256) * bins))]++;
    lumaBins[Math.min(bins - 1, Math.floor((luma / 256) * bins))]++;

    sumR += r;
    sumG += g;
    sumB += b;
    if (luma >= 245) highClip++;
    if (luma <= 10) lowCrush++;
    samples++;
  }

  const inv = 1 / Math.max(1, samples);
  return {
    redBins: redBins.map((c) => Number((c * inv).toFixed(3))),
    greenBins: greenBins.map((c) => Number((c * inv).toFixed(3))),
    blueBins: blueBins.map((c) => Number((c * inv).toFixed(3))),
    lumaBins: lumaBins.map((c) => Number((c * inv).toFixed(3))),
    clippedHighlightsPct: Number(((highClip * inv) * 100).toFixed(1)),
    crushedShadowsPct: Number(((lowCrush * inv) * 100).toFixed(1)),
    avgR: Math.round(sumR * inv),
    avgG: Math.round(sumG * inv),
    avgB: Math.round(sumB * inv),
  };
}

/**
 * Matches a source shot's brightness, contrast, exposure, and white balance toward a reference clip's telemetry.
 */
export function matchShotColorParameters(
  source: { avgLuma: number; contrastSpan: number; avgR: number; avgG: number; avgB: number },
  reference: { avgLuma: number; contrastSpan: number; avgR: number; avgG: number; avgB: number }
): { brightness: number; contrast: number; temperature: number; tint: number } {
  const lumaDiff = reference.avgLuma - source.avgLuma;
  const contrastRatio = reference.contrastSpan / Math.max(20, source.contrastSpan);

  const brightness = Math.max(60, Math.min(145, Math.round(100 + lumaDiff * 0.45)));
  const contrast = Math.max(70, Math.min(145, Math.round(100 * Math.max(0.75, Math.min(1.4, contrastRatio)))));
  const warmthSrc = source.avgR - source.avgB;
  const warmthRef = reference.avgR - reference.avgB;
  const temperature = Math.max(-40, Math.min(40, Math.round((warmthRef - warmthSrc) * 0.45)));

  const tintSrc = source.avgG - (source.avgR + source.avgB) / 2;
  const tintRef = reference.avgG - (reference.avgR + reference.avgB) / 2;
  const tint = Math.max(-35, Math.min(35, Math.round((tintSrc - tintRef) * 0.4)));

  return { brightness, contrast, temperature, tint };
}

// ============================================================
// AUDIO ENVELOPE, LUFS, BEAT DETECTION & SYNTHESIS
// ============================================================

export interface AudioAnalysisSummary {
  rmsDb: number;
  estimatedLufs: number;
  peakLinear: number;
  estimatedBpm: number | null;
  beatTimes: number[];
  silentGaps: Array<{ start: number; end: number }>;
}

/**
 * Pure PCM DSP analyzer returning LUFS estimate, beat-transient timestamps,
 * BPM estimate, and contiguous silent gaps >= minSilenceSec.
 */
export function analyzeAudioEnvelopeAndBeats(
  samples: Float32Array,
  sampleRate: number,
  windowSec = 0.2,
  minSilenceSec = 0.5
): AudioAnalysisSummary {
  if (samples.length === 0 || sampleRate <= 0) {
    return {
      rmsDb: -90,
      estimatedLufs: -70,
      peakLinear: 0,
      estimatedBpm: null,
      beatTimes: [],
      silentGaps: [],
    };
  }

  const winSamples = Math.max(64, Math.floor(sampleRate * windowSec));
  const rmsList: number[] = [];
  let globalSqSum = 0;
  let peakLinear = 0;

  for (let i = 0; i < samples.length; i += winSamples) {
    const end = Math.min(samples.length, i + winSamples);
    let sq = 0;
    for (let j = i; j < end; j++) {
      const v = samples[j];
      const av = Math.abs(v);
      if (av > peakLinear) peakLinear = av;
      sq += v * v;
    }
    const len = Math.max(1, end - i);
    globalSqSum += sq;
    rmsList.push(Math.sqrt(sq / len));
  }

  const globalRms = Math.sqrt(globalSqSum / Math.max(1, samples.length));
  const rmsDb = globalRms > 0.00001 ? Number((20 * Math.log10(globalRms)).toFixed(1)) : -90;
  const estimatedLufs = Number(Math.max(-70, Math.min(0, rmsDb - 0.69)).toFixed(1));

  const meanWinRms = rmsList.reduce((a, b) => a + b, 0) / Math.max(1, rmsList.length);
  const beatThreshold = Math.max(0.06, meanWinRms * 1.45);
  const silenceThreshold = Math.max(0.012, meanWinRms * 0.2);

  const beatTimes: number[] = [];
  const silentGaps: Array<{ start: number; end: number }> = [];
  let silenceStart: number | null = null;

  for (let idx = 0; idx < rmsList.length; idx++) {
    const t = Number((idx * windowSec).toFixed(2));
    const r = rmsList[idx];

    if (r >= beatThreshold && (beatTimes.length === 0 || t - beatTimes[beatTimes.length - 1] >= 0.35)) {
      beatTimes.push(t);
    }

    if (r < silenceThreshold) {
      if (silenceStart === null) silenceStart = t;
    } else if (silenceStart !== null) {
      if (t - silenceStart >= minSilenceSec) {
        silentGaps.push({ start: Number(silenceStart.toFixed(2)), end: t });
      }
      silenceStart = null;
    }
  }

  if (silenceStart !== null) {
    const endT = Number((rmsList.length * windowSec).toFixed(2));
    if (endT - silenceStart >= minSilenceSec) {
      silentGaps.push({ start: Number(silenceStart.toFixed(2)), end: endT });
    }
  }

  let estimatedBpm: number | null = null;
  if (beatTimes.length >= 2) {
    const intervals: number[] = [];
    for (let i = 1; i < beatTimes.length; i++) {
      const dt = beatTimes[i] - beatTimes[i - 1];
      if (dt >= 0.28 && dt <= 1.5) intervals.push(dt);
    }
    if (intervals.length > 0) {
      const avgDt = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      estimatedBpm = Math.max(60, Math.min(200, Math.round(60 / avgDt)));
    }
  }

  return {
    rmsDb,
    estimatedLufs,
    peakLinear: Number(peakLinear.toFixed(3)),
    estimatedBpm,
    beatTimes,
    silentGaps,
  };
}

/**
 * Computes active non-silent keep segments from detected silence gaps.
 */
export function calculateSilenceCutKeepSegments(
  totalDuration: number,
  silentGaps: Array<{ start: number; end: number }>,
  padSec = 0.08
): Array<{ start: number; end: number }> {
  const dur = Math.max(0.5, totalDuration);
  if (silentGaps.length === 0) return [{ start: 0, end: dur }];

  const sorted = [...silentGaps].sort((a, b) => a.start - b.start);
  const keeps: Array<{ start: number; end: number }> = [];
  let cursor = 0;

  for (const gap of sorted) {
    const cutStart = Math.max(cursor, gap.start + padSec);
    const cutEnd = Math.min(dur, gap.end - padSec);
    if (cutStart > cursor + 0.2) {
      keeps.push({ start: Number(cursor.toFixed(2)), end: Number(cutStart.toFixed(2)) });
    }
    cursor = Math.max(cursor, cutEnd);
  }

  if (dur - cursor > 0.2) {
    keeps.push({ start: Number(cursor.toFixed(2)), end: Number(dur.toFixed(2)) });
  }

  return keeps.length > 0 ? keeps : [{ start: 0, end: dur }];
}

export function applyNormalizedGainToTargetLufs(
  currentLufs: number,
  targetLufs = -14
): { gainLinear: number; gainDb: number } {
  const clampedCur = Math.max(-45, Math.min(-3, currentLufs));
  const rawGainDb = Math.max(-12, Math.min(12, targetLufs - clampedCur));
  const gainLinear = Number(Math.pow(10, rawGainDb / 20).toFixed(3));
  return {
    gainLinear: Math.max(0.25, Math.min(3.0, gainLinear)),
    gainDb: Number(rawGainDb.toFixed(1)),
  };
}

/**
 * Generates synthetic exponential-decay stereo room impulse responses for Web Audio ConvolverNode.
 */
export function generateImpulseResponseSamples(
  sampleRate: number,
  room: 'studio' | 'hall'
): { left: Float32Array; right: Float32Array; durationSec: number } {
  const durationSec = room === 'hall' ? 1.8 : 0.6;
  const decay = room === 'hall' ? 3.0 : 5.5;
  const length = Math.max(256, Math.floor(sampleRate * durationSec));
  const left = new Float32Array(length);
  const right = new Float32Array(length);

  for (let i = 0; i < length; i++) {
    const env = Math.pow(1 - i / length, decay);
    // Deterministic pseudo-noise for repeatable acoustic texture
    const n1 = Math.sin(i * 12.9898) * 43758.5453;
    const n2 = Math.sin((i + 17) * 78.233) * 19341.1231;
    left[i] = ((n1 - Math.floor(n1)) * 2 - 1) * env;
    right[i] = ((n2 - Math.floor(n2)) * 2 - 1) * env;
  }
  return { left, right, durationSec };
}

export function interpolateVolumeKeyframes(
  keyframes: Array<{ time: number; gain: number }> | undefined,
  currentTime: number,
  fallbackGain = 1
): number {
  if (!keyframes || keyframes.length === 0) return fallbackGain;
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (currentTime <= sorted[0].time) return sorted[0].gain;
  if (currentTime >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].gain;

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (currentTime >= a.time && currentTime <= b.time) {
      const t = (currentTime - a.time) / Math.max(0.001, b.time - a.time);
      return Number((a.gain + (b.gain - a.gain) * t).toFixed(3));
    }
  }
  return fallbackGain;
}

export function semitonesToPlaybackRatio(semitones: number): number {
  const clamped = Math.max(-12, Math.min(12, semitones));
  return Number(Math.pow(2, clamped / 12).toFixed(4));
}

// ============================================================
// KINETIC CAPTIONS, WORD CHUNKING & EMOJI DECORATION
// ============================================================

const EMOJI_KEYWORD_RULES: Array<[RegExp, string]> = [
  [/\b(fire|lit|viral|hot|crazy|insane)\b/i, '🔥'],
  [/\b(money|cash|rich|dollar|profit|sale)\b/i, '💸'],
  [/\b(fast|speed|turbo|quick|boost)\b/i, '⚡'],
  [/\b(win|best|top|king|pro|champion)\b/i, '🏆'],
  [/\b(love|heart|like|favorite)\b/i, '❤️'],
  [/\b(secret|hack|tip|trick|idea)\b/i, '💡'],
  [/\b(stop|alert|warning|wait)\b/i, '⚠️'],
  [/\b(music|beat|sound|song|vibe)\b/i, '🎵'],
  [/\b(video|camera|watch|clip|film)\b/i, '🎬'],
  [/\b(star|magic|wow|clean)\b/i, '✨'],
];

export function decorateKeywordsWithEmoji(text: string): string {
  for (const [regex, emoji] of EMOJI_KEYWORD_RULES) {
    if (regex.test(text) && !text.includes(emoji)) {
      return `${text} ${emoji}`;
    }
  }
  return text;
}

/**
 * Splits verbose subtitle cues into crisp N-word punchy captions preserving continuous timing.
 */
export function chunkSubtitleCues(cues: SubtitleCue[], maxWordsPerCue = 3): SubtitleCue[] {
  const safeMax = Math.max(1, Math.min(8, maxWordsPerCue));
  const output: SubtitleCue[] = [];

  cues.forEach((cue) => {
    const words = cue.text.trim().split(/\s+/).filter(Boolean);
    if (words.length <= safeMax) {
      output.push(cue);
      return;
    }

    const totalDur = Math.max(0.4, cue.endTime - cue.startTime);
    const numChunks = Math.ceil(words.length / safeMax);
    const chunkDur = totalDur / numChunks;

    for (let i = 0; i < numChunks; i++) {
      const slice = words.slice(i * safeMax, (i + 1) * safeMax);
      output.push({
        id: `${cue.id}_c${i}`,
        startTime: Number((cue.startTime + i * chunkDur).toFixed(2)),
        endTime: Number((cue.startTime + (i + 1) * chunkDur).toFixed(2)),
        text: slice.join(' '),
        speaker: cue.speaker,
      });
    }
  });

  return output;
}

export function smartWrapCaptionLines(text: string, maxCharsPerLine = 22): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = '';

  for (const word of words) {
    if (!cur) {
      cur = word;
    } else if (cur.length + 1 + word.length <= maxCharsPerLine) {
      cur += ' ' + word;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function getActiveWordIndex(cue: SubtitleCue, currentTime: number): number {
  const words = cue.text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return 0;
  const span = Math.max(0.05, cue.endTime - cue.startTime);
  const progress = Math.max(0, Math.min(0.999, (currentTime - cue.startTime) / span));
  return Math.floor(progress * words.length);
}

// ============================================================
// NLE LAYER REORDERING, MOTION PATHS, BLADE SPLIT & BATCH PACKS
// ============================================================

export function reorderLayerArray<T>(items: T[], index: number, direction: 'up' | 'down'): T[] {
  if (index < 0 || index >= items.length) return items;
  const targetIdx = direction === 'up' ? index - 1 : index + 1;
  if (targetIdx < 0 || targetIdx >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

export function interpolateLayerMotionPath(
  layer: VideoLayerItem,
  currentTime: number
): { x: number; y: number } {
  const kfs = layer.keyframes || [];
  if (kfs.length === 0) return { x: layer.x, y: layer.y };
  const sorted = [...kfs].sort((a, b) => a.time - b.time);
  if (currentTime <= sorted[0].time) return { x: sorted[0].x, y: sorted[0].y };
  if (currentTime >= sorted[sorted.length - 1].time) {
    return { x: sorted[sorted.length - 1].x, y: sorted[sorted.length - 1].y };
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (currentTime >= a.time && currentTime <= b.time) {
      const u = (currentTime - a.time) / Math.max(0.001, b.time - a.time);
      const ease = u * u * (3 - 2 * u);
      return {
        x: a.x + (b.x - a.x) * ease,
        y: a.y + (b.y - a.y) * ease,
      };
    }
  }
  return { x: layer.x, y: layer.y };
}

export function bladeSplitTimedItem<T extends { id: string; startTime: number; endTime: number; name?: string }>(
  item: T,
  splitTime: number
): [T, T] | null {
  if (splitTime <= item.startTime + 0.15 || splitTime >= item.endTime - 0.15) {
    return null;
  }
  const t = Number(splitTime.toFixed(2));
  const left: T = { ...item, endTime: t };
  const right: T = {
    ...item,
    id: `${item.id}_split_${Math.round(t * 10)}`,
    name: item.name ? `${item.name} (2)` : undefined,
    startTime: t,
  };
  return [left, right];
}

export function buildBezierSpeedRampCurve(
  durationSec: number,
  style: 'hero_dip' | 'ramp_up' | 'bullet_time'
): Array<{ time: number; rate: number }> {
  const d = Math.max(1, durationSec);
  if (style === 'ramp_up') {
    return [
      { time: 0, rate: 0.75 },
      { time: Number((d * 0.5).toFixed(2)), rate: 1.0 },
      { time: Number(d.toFixed(2)), rate: 1.8 },
    ];
  }
  if (style === 'bullet_time') {
    return [
      { time: 0, rate: 1.35 },
      { time: Number((d * 0.35).toFixed(2)), rate: 0.45 },
      { time: Number((d * 0.65).toFixed(2)), rate: 0.45 },
      { time: Number(d.toFixed(2)), rate: 1.35 },
    ];
  }
  return [
    { time: 0, rate: 1.2 },
    { time: Number((d * 0.5).toFixed(2)), rate: 0.6 },
    { time: Number(d.toFixed(2)), rate: 1.2 },
  ];
}

export function estimateTwoPassTargetBitrateBps(
  durationSec: number,
  targetSizeMb: number,
  audioBps = 128_000
): number {
  const safeDur = Math.max(0.5, durationSec);
  const totalBits = Math.max(200_000, targetSizeMb * 8 * 1024 * 1024 * 0.92); // 8% mux container headroom
  const targetTotalBps = totalBits / safeDur;
  return Math.max(180_000, Math.min(24_000_000, Math.round(targetTotalBps - audioBps)));
}

export function buildMultiAspectOperationSets(
  aspects: AspectRatioOption[] = ['9:16', '1:1', '16:9']
): Array<{ aspectRatio: AspectRatioOption; label: string; operations: EditorOperation[] }> {
  return aspects.map((aspect) => {
    if (aspect === '9:16') {
      return {
        aspectRatio: '9:16',
        label: 'vertical_9x16',
        operations: [
          {
            type: 'set_crop',
            params: { enabled: true, aspectRatio: '9:16', x: 21.8, y: 0, width: 56.4, height: 100, zoom: 1.0 },
          },
          { type: 'set_export_config', params: { profile: 'tiktok_reels' } },
        ],
      };
    }
    if (aspect === '1:1') {
      return {
        aspectRatio: '1:1',
        label: 'square_1x1',
        operations: [
          {
            type: 'set_crop',
            params: { enabled: true, aspectRatio: '1:1', x: 21.8, y: 0, width: 56.4, height: 100, zoom: 1.0 },
          },
          { type: 'set_export_config', params: { profile: 'instagram_square' } },
        ],
      };
    }
    return {
      aspectRatio: aspect,
      label: `landscape_${aspect.replace(':', 'x')}`,
      operations: [
        {
          type: 'set_crop',
          params: { enabled: aspect !== 'original', aspectRatio: aspect, x: 0, y: 0, width: 100, height: 100, zoom: 1.0 },
        },
        { type: 'set_export_config', params: { profile: 'youtube_landscape' } },
      ],
    };
  });
}

export function extractFilmstripTimestamps(durationSec: number, count = 8): number[] {
  const safeDur = Math.max(0.5, durationSec);
  const safeCount = Math.max(2, Math.min(24, count));
  const out: number[] = [];
  for (let i = 0; i < safeCount; i++) {
    out.push(Number(((i / Math.max(1, safeCount - 1)) * safeDur).toFixed(2)));
  }
  return out;
}
