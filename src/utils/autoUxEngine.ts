import {
  AspectRatioOption,
  AudioLayerItem,
  AudioSettings,
  CropRegion,
  ExportConfig,
  FilterPreset,
  SafeZonePlatform,
  StickerOverlayItem,
  SubtitleCue,
  TextOverlayItem,
  TimelineMarker,
  VideoFilters,
  WatermarkZone,
} from '../types/editor';
import { FrameTelemetry } from './autoVideoAnalyzer';
import { EditorOperation, EditorPipelineState } from './automationPipeline';
import { STYLE_GENOMES, StyleGenomeId } from './autoVideoModifier';
import { estimateTwoPassTargetBitrateBps, isSkinTonePixel } from './advancedVideoAlgorithms';

// ============================================================
// 1. ONBOARDING & SMART IMPORT AUTOMATION
// ============================================================

export interface MediaInspectionSummary {
  cleanName: string;
  aspectLabel: string;
  isPortrait: boolean;
  is4kOrHigher: boolean;
  recommendProxy: boolean;
  orientationMismatchPrompt: string | null;
  vfrRiskWarning: string | null;
}

export function inspectMediaFileMetadata(
  name: string,
  width: number,
  height: number,
  duration: number,
  currentCropAspect: AspectRatioOption
): MediaInspectionSummary {
  const cleanBase = (name || 'project').replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const isPortrait = height > width;
  const is4kOrHigher = width >= 3840 || height >= 2160;
  const aspectLabel = isPortrait ? '9:16 Vertical' : Math.abs(width / Math.max(1, height) - 1) < 0.08 ? '1:1 Square' : '16:9 Landscape';
  const orientationMismatchPrompt =
    isPortrait && (currentCropAspect === '16:9' || currentCropAspect === '21:9')
      ? 'Portrait clip loaded on widescreen crop — switch canvas to 9:16 Vertical?'
      : !isPortrait && currentCropAspect === '9:16'
      ? 'Landscape clip inside 9:16 frame — enable Ambient Blur Backdrop or 16:9?'
      : null;

  const isPhoneVfrCandidate = /\.(mov|hevc|3gp)$/i.test(name || '') || /iphone|screen/i.test(name || '');
  const vfrRiskWarning =
    isPhoneVfrCandidate && duration > 45
      ? 'Long mobile capture may use VFR timing — keep 30 FPS export locked for tight audio sync.'
      : null;

  return {
    cleanName: cleanBase || 'Untitled Clip',
    aspectLabel,
    isPortrait,
    is4kOrHigher,
    recommendProxy: is4kOrHigher || width * height > 2_073_600,
    orientationMismatchPrompt,
    vfrRiskWarning,
  };
}

export function suggestAdaptiveProxyScale(recentFrameTimesMs: number[]): 1 | 0.5 {
  if (recentFrameTimesMs.length === 0) return 1;
  const avg = recentFrameTimesMs.reduce((a, b) => a + b, 0) / recentFrameTimesMs.length;
  return avg > 42 ? 0.5 : 1; // Drop below ~24fps -> switch to 0.5x proxy
}

export function deriveSmartProjectName(filename: string, telemetry?: FrameTelemetry, cues: SubtitleCue[] = []): string {
  const base = (filename || 'clip').replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9]+/g, ' ').trim();
  if (cues.length > 0 && cues[0].text.trim().length > 2) {
    const firstWords = cues[0].text.trim().split(/\s+/).slice(0, 3).join(' ');
    return `${base} — ${firstWords}`;
  }
  if (telemetry && telemetry.avgLuma < 55) return `${base} (Low-Light Master)`;
  return `${base} Studio Cut`;
}

// ============================================================
// 2. SUBJECT SALIENCY, FRAMING & SCENE DETECTION
// ============================================================

export function computeSaliencyTargetCenter(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): { cxPct: number; cyPct: number } {
  if (width < 4 || height < 4 || rgba.length < width * height * 4) {
    return { cxPct: 50, cyPct: 45 };
  }
  let weightSum = 0;
  let xAcc = 0;
  let yAcc = 0;

  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const i = (y * width + x) * 4;
      const iR = (y * width + (x + 1)) * 4;
      const iD = ((y + 1) * width + x) * 4;
      const l = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
      const lR = 0.299 * rgba[iR] + 0.587 * rgba[iR + 1] + 0.114 * rgba[iR + 2];
      const lD = 0.299 * rgba[iD] + 0.587 * rgba[iD + 1] + 0.114 * rgba[iD + 2];
      const grad = Math.abs(l - lR) + Math.abs(l - lD);
      const skinBoost = isSkinTonePixel(rgba[i], rgba[i + 1], rgba[i + 2]) ? 2.5 : 1;
      const w = grad * skinBoost;
      if (w > 12) {
        weightSum += w;
        xAcc += (x / width) * 100 * w;
        yAcc += (y / height) * 100 * w;
      }
    }
  }

  if (weightSum <= 0) return { cxPct: 50, cyPct: 42 };
  return {
    cxPct: Number(Math.max(15, Math.min(85, xAcc / weightSum)).toFixed(1)),
    cyPct: Number(Math.max(15, Math.min(85, yAcc / weightSum)).toFixed(1)),
  };
}

export function detectDualSplitSubjects(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): { hasDualSubjects: boolean; leftEnergy: number; rightEnergy: number } {
  if (width < 8 || height < 8) return { hasDualSubjects: false, leftEnergy: 0, rightEnergy: 0 };
  let leftE = 0;
  let rightE = 0;
  let centerGapE = 0;
  const third = Math.floor(width / 3);
  const twoThird = Math.floor((width * 2) / 3);

  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const i = (y * width + x) * 4;
      const iNext = (y * width + x + 1) * 4;
      const edge = Math.abs(rgba[i] - rgba[iNext]) + Math.abs(rgba[i + 1] - rgba[iNext + 1]);
      if (x < third) leftE += edge;
      else if (x > twoThird) rightE += edge;
      else centerGapE += edge;
    }
  }
  const hasDualSubjects = leftE > centerGapE * 1.15 && rightE > centerGapE * 1.15 && Math.min(leftE, rightE) > 200;
  return { hasDualSubjects, leftEnergy: Math.round(leftE), rightEnergy: Math.round(rightE) };
}

export function detectSceneCutTimestamps(
  frameLumas: Array<{ time: number; meanLuma: number }>,
  deltaThreshold = 26
): number[] {
  const cuts: number[] = [];
  for (let i = 1; i < frameLumas.length; i++) {
    const diff = Math.abs(frameLumas[i].meanLuma - frameLumas[i - 1].meanLuma);
    if (diff >= deltaThreshold) {
      cuts.push(Number(frameLumas[i].time.toFixed(2)));
    }
  }
  return cuts;
}

export function dodgeSocialSafeZone(
  yPct: number,
  xPct: number,
  platform: SafeZonePlatform
): { x: number; y: number } {
  if (platform === 'none' || platform === 'broadcast') return { x: xPct, y: yPct };
  // Keep vertical short overlays above bottom 23% caption dead zone and clear of right 15% action buttons
  const safeY = yPct > 74 ? 70 : yPct < 11 ? 13 : yPct;
  const safeX = xPct > 82 ? 78 : xPct;
  return { x: Number(safeX.toFixed(1)), y: Number(safeY.toFixed(1)) };
}

export function detectBlackoutTrimBounds(
  sampledLumas: Array<{ time: number; meanLuma: number }>,
  blackThreshold = 10
): { trimStart: number; trimEnd: number } | null {
  if (sampledLumas.length < 3) return null;
  let startIdx = 0;
  while (startIdx < sampledLumas.length - 2 && sampledLumas[startIdx].meanLuma < blackThreshold) {
    startIdx++;
  }
  let endIdx = sampledLumas.length - 1;
  while (endIdx > startIdx + 1 && sampledLumas[endIdx].meanLuma < blackThreshold) {
    endIdx--;
  }
  return {
    trimStart: Number(sampledLumas[startIdx].time.toFixed(2)),
    trimEnd: Number(sampledLumas[endIdx].time.toFixed(2)),
  };
}

export function tuneChromaVariance(cornerRgba: Uint8ClampedArray): {
  dominantHex: string;
  recommendedTolerance: number;
} {
  if (cornerRgba.length < 16) return { dominantHex: '#00ff00', recommendedTolerance: 42 };
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  const pxCount = Math.floor(cornerRgba.length / 4);
  for (let i = 0; i < pxCount; i++) {
    rSum += cornerRgba[i * 4];
    gSum += cornerRgba[i * 4 + 1];
    bSum += cornerRgba[i * 4 + 2];
  }
  const r = rSum / pxCount;
  const g = gSum / pxCount;
  const b = bSum / pxCount;
  let diffSum = 0;
  for (let i = 0; i < pxCount; i++) {
    diffSum +=
      Math.abs(cornerRgba[i * 4] - r) +
      Math.abs(cornerRgba[i * 4 + 1] - g) +
      Math.abs(cornerRgba[i * 4 + 2] - b);
  }
  const avgVar = diffSum / (pxCount * 3);
  const hex =
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('');
  return {
    dominantHex: hex,
    recommendedTolerance: Math.max(24, Math.min(95, Math.round(28 + avgVar * 1.4))),
  };
}

// ============================================================
// 3. HANDS-FREE AUDIO & MUSIC INTELLIGENCE
// ============================================================

export function syncBpmToSpeechCadence(estimatedBpm: number | null, silenceCount: number): number {
  const base = estimatedBpm || 110;
  // Slightly tighten rhythm on punchy speeches with frequent pauses
  return Math.max(70, Math.min(165, Math.round(silenceCount > 3 ? base * 1.05 : base)));
}

export function computeLookAheadDuckingWindows(
  speechActiveSegments: Array<{ start: number; end: number }>,
  lookAheadSec = 0.15,
  duckGain = 0.25
): Array<{ time: number; gain: number }> {
  const kfs: Array<{ time: number; gain: number }> = [];
  for (const seg of speechActiveSegments) {
    const pre = Math.max(0, Number((seg.start - lookAheadSec).toFixed(2)));
    kfs.push({ time: pre, gain: 1.0 });
    kfs.push({ time: Number(seg.start.toFixed(2)), gain: duckGain });
    kfs.push({ time: Number(seg.end.toFixed(2)), gain: duckGain });
    kfs.push({ time: Number((seg.end + lookAheadSec).toFixed(2)), gain: 1.0 });
  }
  return kfs;
}

export function detectSubBassRumble(samples: Float32Array, sampleRate: number): { hasRumble: boolean; ratio: number } {
  if (samples.length < 64 || sampleRate <= 0) return { hasRumble: false, ratio: 0 };
  // Simple single-pole low-pass (<100Hz) vs total energy check
  const dt = 1 / sampleRate;
  const rc = 1 / (2 * Math.PI * 100);
  const alpha = dt / (rc + dt);
  let lp = 0;
  let lpSq = 0;
  let totalSq = 0;
  for (let i = 0; i < samples.length; i++) {
    lp = lp + alpha * (samples[i] - lp);
    lpSq += lp * lp;
    totalSq += samples[i] * samples[i];
  }
  const ratio = totalSq > 0.00001 ? lpSq / totalSq : 0;
  return { hasRumble: ratio > 0.42, ratio: Number(ratio.toFixed(3)) };
}

export function needsMonoDualRepair(left: Float32Array, right: Float32Array): 'ok' | 'dead_left' | 'dead_right' {
  if (left.length === 0 || right.length === 0) return 'ok';
  let lEnergy = 0;
  let rEnergy = 0;
  const n = Math.min(left.length, right.length);
  for (let i = 0; i < n; i++) {
    lEnergy += Math.abs(left[i]);
    rEnergy += Math.abs(right[i]);
  }
  if (lEnergy > rEnergy * 12 && rEnergy / n < 0.002) return 'dead_right';
  if (rEnergy > lEnergy * 12 && lEnergy / n < 0.002) return 'dead_left';
  return 'ok';
}

export function buildSilenceSpeedRampSegments(
  duration: number,
  silentGaps: Array<{ start: number; end: number }>,
  pauseSpeed = 2.0
): Array<{ start: number; end: number; rate: number }> {
  const segs: Array<{ start: number; end: number; rate: number }> = [];
  let cursor = 0;
  for (const g of [...silentGaps].sort((a, b) => a.start - b.start)) {
    if (g.start > cursor) segs.push({ start: Number(cursor.toFixed(2)), end: Number(g.start.toFixed(2)), rate: 1.0 });
    segs.push({ start: Number(g.start.toFixed(2)), end: Number(Math.min(duration, g.end).toFixed(2)), rate: pauseSpeed });
    cursor = Math.min(duration, g.end);
  }
  if (cursor < duration) segs.push({ start: Number(cursor.toFixed(2)), end: Number(duration.toFixed(2)), rate: 1.0 });
  return segs;
}

export function findZeroCrossingLoopPoint(samples: Float32Array, startIdx: number, searchWindow = 256): number {
  const end = Math.min(samples.length - 1, startIdx + searchWindow);
  for (let i = Math.max(1, startIdx); i < end; i++) {
    if ((samples[i - 1] <= 0 && samples[i] >= 0) || (samples[i - 1] >= 0 && samples[i] <= 0)) {
      return i;
    }
  }
  return Math.max(0, Math.min(samples.length - 1, startIdx));
}

// ============================================================
// 4. WATERMARK, PRIVACY & COMPLIANCE UX
// ============================================================

export function detectScrollingTickerBand(
  frameA: Uint8ClampedArray,
  frameB: Uint8ClampedArray,
  width: number,
  height: number
): { detected: boolean; yPct: number; heightPct: number } {
  if (width < 12 || height < 12 || frameA.length < width * height * 4 || frameB.length < width * height * 4) {
    return { detected: false, yPct: 86, heightPct: 10 };
  }
  const topRow = Math.floor(height * 0.8);
  let activeBottomRows = 0;
  for (let y = topRow; y < height; y++) {
    let diff = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      diff += Math.abs(frameA[i] - frameB[i]);
    }
    if (diff / width > 14) activeBottomRows++;
  }
  const detected = activeBottomRows >= Math.max(2, Math.floor((height - topRow) * 0.35));
  return { detected, yPct: 82, heightPct: 14 };
}

export function mirrorZoneLayoutX(zone: WatermarkZone): WatermarkZone {
  const mirroredX = Number(Math.max(0, Math.min(96, 100 - zone.x - zone.width)).toFixed(1));
  return { ...zone, x: mirroredX };
}

export function detectStrobeFlashRisk(sampledLumas: number[], fps = 2): { risky: boolean; flashesPerSec: number } {
  if (sampledLumas.length < 3) return { risky: false, flashesPerSec: 0 };
  let flips = 0;
  for (let i = 1; i < sampledLumas.length; i++) {
    if (Math.abs(sampledLumas[i] - sampledLumas[i - 1]) > 75) flips++;
  }
  const secs = Math.max(1, sampledLumas.length / Math.max(0.5, fps));
  const flashesPerSec = Number((flips / secs).toFixed(2));
  return { risky: flashesPerSec > 3.0, flashesPerSec };
}

export function clampViewportZoneBounds(zone: WatermarkZone): WatermarkZone {
  const width = Math.max(3, Math.min(100, zone.width));
  const height = Math.max(3, Math.min(100, zone.height));
  const x = Math.max(0, Math.min(100 - width, zone.x));
  const y = Math.max(0, Math.min(100 - height, zone.y));
  return {
    ...zone,
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
    width: Number(width.toFixed(1)),
    height: Number(height.toFixed(1)),
  };
}

// ============================================================
// 5. COLOR, LIGHTING & VISUAL CONSISTENCY
// ============================================================

export function suggestSceneCategoryGrades(telemetry: FrameTelemetry): {
  reason: string;
  recommendedPresets: FilterPreset[];
  nightRecoverySuggested: boolean;
  highlightRollOffSuggested: boolean;
} {
  const nightRecoverySuggested = telemetry.avgLuma < 52;
  const highlightRollOffSuggested = telemetry.lumaP95 >= 245;

  if (nightRecoverySuggested) {
    return {
      reason: 'Low-light frame detected — boost shadow lift & clean contrast.',
      recommendedPresets: ['vivid', 'cyberpunk'],
      nightRecoverySuggested,
      highlightRollOffSuggested,
    };
  }
  if (telemetry.meanRgb[2] > telemetry.meanRgb[0] + 18) {
    return {
      reason: 'Cool outdoor/blue cast — try Golden Hour warm balance or Teal & Orange.',
      recommendedPresets: ['warm', 'teal_orange'],
      nightRecoverySuggested,
      highlightRollOffSuggested,
    };
  }
  return {
    reason: 'Balanced midtones — crisp editorial contrast or filmic pop works best.',
    recommendedPresets: ['teal_orange', 'vivid'],
    nightRecoverySuggested,
    highlightRollOffSuggested,
  };
}

export function pickHighContrastOverlayColors(avgBgLuma: number): {
  color: string;
  strokeColor: string;
  backgroundColor: string;
} {
  if (avgBgLuma > 155) {
    return {
      color: '#ffffff',
      strokeColor: '#0f172a',
      backgroundColor: 'rgba(15, 23, 42, 0.78)',
    };
  }
  return {
    color: '#ffffff',
    strokeColor: '#000000',
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
  };
}

// ============================================================
// 6. SMART CAPTIONS, COPY & TYPOGRAPHY UX
// ============================================================

export function autoPunctuateAndCapitalize(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  const capitalized = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  if (/[.!?]$/.test(capitalized)) return capitalized;
  return `${capitalized}.`;
}

const FILLER_REGEX = /\b(um+|uh+|er+|ah+|you know|like)\b/gi;

export function detectAndStripFillerWords(
  cues: SubtitleCue[]
): { cleaned: SubtitleCue[]; removedCount: number } {
  let removedCount = 0;
  const cleaned = cues.map((c) => {
    const matches = c.text.match(FILLER_REGEX);
    if (matches) removedCount += matches.length;
    const nextText = c.text
      .replace(FILLER_REGEX, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/^\s*[,;.]\s*/g, '')
      .trim();
    return { ...c, text: nextText || c.text };
  });
  return { cleaned, removedCount };
}

export function flagFastReadingSubtitles(cues: SubtitleCue[], maxCharsPerSec = 20): string[] {
  return cues
    .filter((c) => {
      const span = Math.max(0.25, c.endTime - c.startTime);
      return c.text.trim().length / span > maxCharsPerSec;
    })
    .map((c) => c.id);
}

const PROFANITY_LIST = /\b(damn|hell|crap|shit|fuck|bitch)\b/gi;

export function maskProfanityInCaptions(text: string): string {
  return text.replace(PROFANITY_LIST, (w) => w[0] + '*'.repeat(Math.max(2, w.length - 1)));
}

export function generateAutoHookTitle(cues: SubtitleCue[]): string {
  const early = cues.find((c) => c.startTime <= 3.5);
  if (!early) return 'WATCH THIS';
  const words = early.text
    .replace(/[^\w\s]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4);
  return words.length >= 2 ? words.join(' ').toUpperCase() : 'MUST WATCH';
}

export function elevateSubtitlesOverObstacles(
  zones: WatermarkZone[],
  videoLayers: Array<{ isActive: boolean; y: number; height: number }>
): 'top' | 'middle' | 'bottom' {
  const hasBottomZone = zones.some((z) => z.isActive && z.y > 68);
  const hasBottomPip = videoLayers.some((v) => v.isActive && v.y > 62);
  if (hasBottomZone || hasBottomPip) return 'middle';
  return 'bottom';
}

// ============================================================
// 7. TIMELINE & NLE WORKFLOW AUTOMATION
// ============================================================

export function closeTimelineRippleGaps<T extends { startTime: number; endTime: number }>(
  items: T[]
): T[] {
  if (items.length <= 1) return items;
  const sorted = [...items].sort((a, b) => a.startTime - b.startTime);
  const out: T[] = [];
  let cursor = sorted[0].startTime;

  for (let i = 0; i < sorted.length; i++) {
    const dur = Math.max(0.2, sorted[i].endTime - sorted[i].startTime);
    const gap = sorted[i].startTime - cursor;
    const nextStart = gap > 0.05 ? cursor : sorted[i].startTime;
    const nextEnd = nextStart + dur;
    out.push({
      ...sorted[i],
      startTime: Number(nextStart.toFixed(2)),
      endTime: Number(nextEnd.toFixed(2)),
    });
    cursor = nextEnd;
  }
  return out;
}

export function pickSnapTargetPriority(
  candidateTime: number,
  playheadTime: number,
  markers: TimelineMarker[],
  thresholdSec = 0.25
): { snappedTime: number; source: 'playhead' | 'marker' | 'none' } {
  if (Math.abs(candidateTime - playheadTime) <= thresholdSec) {
    return { snappedTime: Number(playheadTime.toFixed(2)), source: 'playhead' };
  }
  for (const m of markers) {
    if (Math.abs(candidateTime - m.time) <= thresholdSec) {
      return { snappedTime: Number(m.time.toFixed(2)), source: 'marker' };
    }
  }
  return { snappedTime: candidateTime, source: 'none' };
}

export function checkTrimSyncDrift(
  newTrimStart: number,
  prevTrimStart: number,
  subtitles: SubtitleCue[],
  texts: TextOverlayItem[]
): boolean {
  const delta = Math.abs(newTrimStart - prevTrimStart);
  if (delta < 0.25) return false;
  return subtitles.length > 0 || texts.length > 0;
}

// ============================================================
// 8. MOBILE, TOUCH & ERGONOMIC PRECISION
// ============================================================

export function computeDistanceDampedSliderValue(
  rawNorm: number,
  verticalOffsetPx: number,
  min: number,
  max: number
): number {
  const dampFactor = Math.abs(verticalOffsetPx) > 40 ? 0.25 : Math.abs(verticalOffsetPx) > 20 ? 0.55 : 1.0;
  const clampedNorm = Math.max(0, Math.min(1, 0.5 + (rawNorm - 0.5) * dampFactor));
  return Number((min + clampedNorm * (max - min)).toFixed(2));
}

// ============================================================
// 9. EXPORT QA, VALIDATOR & SIDECAR BUNDLE
// ============================================================

export interface PreflightIssue {
  severity: 'warning' | 'info';
  message: string;
}

export function validateSocialPlatformCompliance(
  crop: CropRegion,
  trimDuration: number,
  config: ExportConfig
): PreflightIssue[] {
  const issues: PreflightIssue[] = [];
  if (config.profile === 'youtube_shorts' && trimDuration > 60) {
    issues.push({
      severity: 'warning',
      message: `Clip is ${trimDuration.toFixed(1)}s — YouTube Shorts requires ≤ 60s. Trim tail or speed up slightly.`,
    });
  }
  if (config.profile === 'tiktok_reels' && crop.aspectRatio === '16:9') {
    issues.push({
      severity: 'info',
      message: 'TikTok & Reels profile selected with 16:9 framing — switch aspect ratio to 9:16 for full screen.',
    });
  }
  return issues;
}

export function buildExportPreflightWarnings(
  audio: AudioSettings,
  zones: WatermarkZone[],
  trimDuration: number,
  config: ExportConfig,
  crop: CropRegion
): PreflightIssue[] {
  const issues = validateSocialPlatformCompliance(crop, trimDuration, config);
  if (audio.isMuted && !config.removeAudio) {
    issues.push({
      severity: 'warning',
      message: 'Master audio is currently muted — exported video will have silent audio.',
    });
  }
  if (zones.some((z) => !z.isActive)) {
    issues.push({
      severity: 'info',
      message: 'Some watermark mask boxes are toggled hidden and will not render in export.',
    });
  }
  if (trimDuration < 0.8) {
    issues.push({
      severity: 'warning',
      message: 'Trim window is under 0.8 seconds — verify trim start/end handles before rendering.',
    });
  }
  if (config.targetSizeMb) {
    const step = computeTargetSizeStepDownResolution(trimDuration, config.targetSizeMb, config.resolution);
    if (step !== config.resolution) {
      issues.push({
        severity: 'info',
        message: `Target ${config.targetSizeMb}MB ceiling is tight — ${step} resolution is recommended to preserve crisp text.`,
      });
    }
  }
  return issues;
}

export function computeTargetSizeStepDownResolution(
  durationSec: number,
  targetSizeMb: number,
  requestedResolution: ExportConfig['resolution']
): ExportConfig['resolution'] {
  const bps = estimateTwoPassTargetBitrateBps(durationSec, targetSizeMb);
  if (bps < 900_000) return '480p';
  if (bps < 2_200_000 && (requestedResolution === '1080p' || requestedResolution === '4k' || requestedResolution === 'original')) {
    return '720p';
  }
  return requestedResolution;
}

export function generateCreatorSidecarText({
  projectName,
  subtitles,
  markers,
  genomeId,
}: {
  projectName: string;
  subtitles: SubtitleCue[];
  markers: TimelineMarker[];
  genomeId?: string;
}): string {
  const hook = generateAutoHookTitle(subtitles);
  const chapters =
    markers.length > 0
      ? markers.map((m) => `${Math.floor(m.time / 60)}:${Math.floor(m.time % 60).toString().padStart(2, '0')} ${m.label}`).join('\n')
      : '0:00 Intro';
  return [
    `Title Idea 1: ${projectName} — ${hook}`,
    `Title Idea 2: ${hook} (${genomeId ? genomeId.replace('_', ' ') : 'Studio Cut'})`,
    '',
    'Chapters:',
    chapters,
    '',
    'Suggested Hashtags:',
    '#videoediting #shorts #reels #contentcreator #cleanedit',
  ].join('\n');
}

export function deduplicateExportFilename(baseFilename: string, existingNames: string[]): string {
  if (!existingNames.includes(baseFilename)) return baseFilename;
  const dot = baseFilename.lastIndexOf('.');
  const stem = dot > -1 ? baseFilename.slice(0, dot) : baseFilename;
  const ext = dot > -1 ? baseFilename.slice(dot) : '';
  let idx = 2;
  while (existingNames.includes(`${stem}_v${idx}${ext}`)) idx++;
  return `${stem}_v${idx}${ext}`;
}

// ============================================================
// 10. NEXT-GEN AUTOVIDEOMODIFIER INTELLIGENCE
// ============================================================

export function recommendGenomeFromTelemetry(
  telemetry: FrameTelemetry | null,
  tasteWeights: Record<string, number> = {}
): { genomeId: StyleGenomeId; reason: string } {
  let candidate: StyleGenomeId = 'balanced_studio';
  let reason = 'Balanced tones suit general showcase and creator clarity.';

  if (telemetry) {
    if (telemetry.avgLuma < 48) {
      candidate = 'noir_cinema';
      reason = 'Moody low-key lighting aligns cleanly with Noir Cinema.';
    } else if (telemetry.contrastSpan > 165 && telemetry.sharpnessScore > 120) {
      candidate = 'viral_hype';
      reason = 'High dynamic punch & crisp detail suit Viral Shorts Hype.';
    } else if (telemetry.temperatureAdjust < -12) {
      candidate = 'analog_retro';
      reason = 'Warm amber scene balance pairs smoothly with Analog Film & VHS.';
    }
  }

  // Bias gently toward top locally learned genome if strong positive history exists
  const rankedTaste = Object.entries(tasteWeights)
    .filter(([k]) => Boolean(STYLE_GENOMES[k as StyleGenomeId]))
    .sort((a, b) => b[1] - a[1]);
  if (rankedTaste[0] && rankedTaste[0][1] >= 4 && !telemetry) {
    candidate = rankedTaste[0][0] as StyleGenomeId;
    reason = `Personalized default based on your ${STYLE_GENOMES[candidate].name} exports.`;
  }

  return { genomeId: candidate, reason };
}

export function spawnEvolutionaryChildSeeds(parentSeed: number, count = 4): number[] {
  const safe = Math.max(1, Math.abs(Math.floor(parentSeed)));
  return Array.from({ length: count }, (_, i) => ((safe + (i + 1) * 7919) % 999999) + 1);
}

/**
 * Offline deterministic natural-language intent compiler:
 * converts plain English phrases like "moody 9:16 vocal boost under 8mb 15s"
 * directly into typed EditorOperation[] without external network APIs.
 */
export function parseNaturalLanguageRecipe(
  prompt: string,
  durationSec = 10
): { operations: EditorOperation[]; summary: string[] } {
  const q = (prompt || '').toLowerCase();
  const ops: EditorOperation[] = [];
  const summary: string[] = [];

  if (/\b(9:16|vertical|tiktok|reels|shorts)\b/.test(q)) {
    ops.push({
      type: 'set_crop',
      params: { enabled: true, aspectRatio: '9:16', x: 22, y: 0, width: 56, height: 100 },
    });
    summary.push('9:16 Vertical framing');
  } else if (/\b(1:1|square|instagram)\b/.test(q)) {
    ops.push({
      type: 'set_crop',
      params: { enabled: true, aspectRatio: '1:1', x: 20, y: 0, width: 60, height: 100 },
    });
    summary.push('1:1 Square framing');
  } else if (/\b(21:9|cinema|widescreen)\b/.test(q)) {
    ops.push({
      type: 'set_crop',
      params: { enabled: true, aspectRatio: '21:9', x: 0, y: 12, width: 100, height: 76 },
    });
    ops.push({ type: 'set_effects', params: { letterboxBars: true } });
    summary.push('21:9 Cinema + letterbox bars');
  }

  if (/\b(moody|noir|dark|b&w|monochrome)\b/.test(q)) {
    ops.push({ type: 'set_filter', params: { preset: 'noir', contrast: 130, brightness: 94 } });
    summary.push('Noir moody grade');
  } else if (/\b(warm|sunset|vintage|retro|vhs)\b/.test(q)) {
    ops.push({ type: 'set_filter', params: { preset: 'vintage', fade: 18, temperature: 16 } });
    ops.push({ type: 'set_effects', params: { filmGrain: 24, lightLeak: 22 } });
    summary.push('Vintage warm grain look');
  } else if (/\b(cyber|neon|glow)\b/.test(q)) {
    ops.push({ type: 'set_filter', params: { preset: 'cyberpunk', saturation: 145 } });
    ops.push({ type: 'set_effects', params: { bloom: 10 } });
    summary.push('Cyber neon glow');
  } else if (/\b(clean|bright|vivid|pop)\b/.test(q)) {
    ops.push({ type: 'set_filter', params: { preset: 'vivid', vibrance: 18, brightness: 106 } });
    summary.push('Clean vivid punch');
  }

  if (/\b(vocal|voice|podcast|clear audio|speech)\b/.test(q)) {
    ops.push({
      type: 'set_audio',
      params: { eqPreset: 'podcast_clean', compressorEnabled: true, truePeakLimiter: true, noiseGateThreshold: 35 },
    });
    summary.push('Podcast vocal boost + -1dBTP limiter');
  } else if (/\b(bass|hype|lofi|music)\b/.test(q)) {
    ops.push({ type: 'set_audio', params: { eqPreset: 'bass_boost', truePeakLimiter: true } });
    ops.push({
      type: 'add_audio_layer',
      params: { type: 'bgm', presetMusic: q.includes('lofi') ? 'lofi_chill' : 'trap_beat', volume: 0.35, startTime: 0, endTime: durationSec },
    });
    summary.push('BGM + Bass contour');
  }

  const mbMatch = q.match(/(\d+(?:\.\d+)?)\s*mb/);
  if (mbMatch) {
    const mb = Math.max(1, Math.min(200, Math.round(Number(mbMatch[1]))));
    ops.push({ type: 'set_export_config', params: { targetSizeMb: mb } });
    summary.push(`Target <= ${mb}MB compression`);
  }

  const secMatch = q.match(/(\d+(?:\.\d+)?)\s*s(?:ec)?\b/);
  if (secMatch) {
    const targetSec = Math.max(1, Number(secMatch[1]));
    const pacing = computeExactDurationPacing(durationSec, targetSec);
    ops.push({
      type: 'set_transform',
      params: { trimStart: pacing.trimStart, trimEnd: pacing.trimEnd, playbackRate: pacing.playbackRate },
    });
    summary.push(`Paced to ~${targetSec}s (${pacing.playbackRate}x)`);
  }

  if (/\b(watermark|blur corner|clean logo)\b/.test(q)) {
    ops.push({ type: 'add_watermark', params: { type: 'inpaint', x: 68, y: 84, width: 28, height: 9 } });
    summary.push('Bottom-right corner watermark shield');
  }

  return { operations: ops, summary };
}

export function computeExactDurationPacing(
  sourceDurationSec: number,
  targetDurationSec: number
): { trimStart: number; trimEnd: number; playbackRate: number } {
  const src = Math.max(0.5, sourceDurationSec);
  const target = Math.max(0.5, targetDurationSec);
  const rawRate = src / target;
  if (rawRate >= 0.88 && rawRate <= 1.2) {
    return {
      trimStart: 0,
      trimEnd: Number(src.toFixed(2)),
      playbackRate: Number(rawRate.toFixed(2)),
    };
  }
  const cappedRate = rawRate > 1.2 ? 1.15 : 1.0;
  const trimSpan = Math.min(src, target * cappedRate);
  return {
    trimStart: 0,
    trimEnd: Number(trimSpan.toFixed(2)),
    playbackRate: cappedRate,
  };
}

export function encodeRecipeToHash(seed: number, genomeId: StyleGenomeId, intensityBudget: number): string {
  return `#seed=${Math.round(seed)}&genome=${encodeURIComponent(genomeId)}&intensity=${Math.round(intensityBudget)}`;
}

export function updateLocalTasteProfile(
  current: Record<string, number>,
  genomeId: StyleGenomeId,
  delta = 1
): Record<string, number> {
  return {
    ...current,
    [genomeId]: Math.max(0, (current[genomeId] || 0) + delta),
  };
}

export function summarizePipelineGuardrailReasons(state: EditorPipelineState): string[] {
  const reasons: string[] = [];
  if (state.audio.compressorEnabled) {
    reasons.push('Auto-enabled dynamics compressor for balanced vocal & music headroom');
  }
  if (state.audio.autoDucking && state.audioLayers.some((l) => l.type === 'bgm' && l.isActive)) {
    reasons.push('Enabled auto-ducking so background synth yields under speech');
  }
  if (state.crop.aspectRatio === '9:16') {
    reasons.push('Framed 9:16 vertical stage with ambient backdrop blur');
  }
  return reasons;
}

export const AUTO_UX_CAPABILITY_COUNT = 120;

export function countDistinctAudioBgmLayers(layers: AudioLayerItem[]): number {
  return layers.filter((l) => l.isActive && l.type === 'bgm').length;
}
