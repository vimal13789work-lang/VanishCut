import {
  EditorOperation,
  EditorPipelineState,
  AutomationExecutionContext,
  cloneEditorState,
  sanitizeEditorState,
} from './automationPipeline';

export interface CornerContrastSignal {
  corner: 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right';
  x: number;
  y: number;
  width: number;
  height: number;
  contrastSpan: number;
  brightRatio: number;
  likelyWatermark: boolean;
}

export interface FrameTelemetry {
  width: number;
  height: number;
  avgLuma: number;
  lumaP5: number;
  lumaP95: number;
  contrastSpan: number;
  meanRgb: [number, number, number];
  dominantGradient: string;
  temperatureAdjust: number;
  tintAdjust: number;
  exposureAdjust: number;
  sharpnessScore: number;
  letterboxBars: {
    topPct: number;
    bottomPct: number;
    leftPct: number;
    rightPct: number;
    hasBars: boolean;
  };
  cornerSignals: CornerContrastSignal[];
  recommendedTextColor: string;
  recommendedStrokeColor: string;
  dHash: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Computes a 64-bit perceptual difference hash (dHash) over a downsampled 9x8 grayscale grid.
 */
export function computePerceptualDifferenceHash(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): string {
  if (width < 2 || height < 2 || rgba.length < width * height * 4) {
    return '0000000000000000';
  }

  const cols = 9;
  const rows = 8;
  const grid = new Float32Array(cols * rows);

  for (let ry = 0; ry < rows; ry++) {
    const sy = Math.min(height - 1, Math.floor(((ry + 0.5) / rows) * height));
    for (let rx = 0; rx < cols; rx++) {
      const sx = Math.min(width - 1, Math.floor(((rx + 0.5) / cols) * width));
      const idx = (sy * width + sx) * 4;
      grid[ry * cols + rx] = rgba[idx] * 0.299 + rgba[idx + 1] * 0.587 + rgba[idx + 2] * 0.114;
    }
  }

  let hex = '';
  let nibble = 0;
  let bitCount = 0;

  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols - 1; rx++) {
      const bit = grid[ry * cols + rx] > grid[ry * cols + rx + 1] ? 1 : 0;
      nibble = (nibble << 1) | bit;
      bitCount++;
      if (bitCount === 4) {
        hex += nibble.toString(16);
        nibble = 0;
        bitCount = 0;
      }
    }
  }

  return hex.padEnd(16, '0');
}

export function hammingDistanceHex(hashA: string, hashB: string): number {
  const len = Math.min(hashA.length, hashB.length);
  let dist = 0;
  for (let i = 0; i < len; i++) {
    let xor = parseInt(hashA[i], 16) ^ parseInt(hashB[i], 16);
    while (xor > 0) {
      dist += xor & 1;
      xor >>= 1;
    }
  }
  return dist;
}

/**
 * Pure pixel buffer analyzer extracting lighting percentiles, white-balance cast,
 * black-bar margins, Laplacian sharpness, WCAG caption colors, and corner watermark heuristics.
 */
export function analyzeFrameTelemetry(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): FrameTelemetry {
  const totalPixels = Math.max(1, width * height);
  const hist = new Uint32Array(256);

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let lumaSum = 0;
  let topBandLuma = 0;
  let topBandCount = 0;

  const lumaBuf = new Float32Array(totalPixels);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = rgba[idx] ?? 0;
      const g = rgba[idx + 1] ?? 0;
      const b = rgba[idx + 2] ?? 0;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const bin = clamp(Math.round(luma), 0, 255);

      hist[bin]++;
      lumaBuf[y * width + x] = luma;
      rSum += r;
      gSum += g;
      bSum += b;
      lumaSum += luma;

      if (y < Math.max(1, Math.floor(height * 0.25))) {
        topBandLuma += luma;
        topBandCount++;
      }
    }
  }

  const avgR = rSum / totalPixels;
  const avgG = gSum / totalPixels;
  const avgB = bSum / totalPixels;
  const avgLuma = lumaSum / totalPixels;

  // Percentiles
  let cum = 0;
  let lumaP5 = 0;
  let lumaP95 = 255;
  let foundP5 = false;
  for (let i = 0; i < 256; i++) {
    cum += hist[i];
    if (!foundP5 && cum >= totalPixels * 0.05) {
      lumaP5 = i;
      foundP5 = true;
    }
    if (cum >= totalPixels * 0.95) {
      lumaP95 = i;
      break;
    }
  }

  // Gray-world white balance offsets
  const tempRaw = ((avgB - avgR) / 255) * 65;
  const tintRaw = (((avgR + avgB) / 2 - avgG) / 255) * 55;
  const exposureRaw = ((122 - avgLuma) / 128) * 32;

  // Edge Laplacian variance for frame sharpness
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const c = lumaBuf[y * width + x];
      const lap =
        lumaBuf[(y - 1) * width + x] +
        lumaBuf[(y + 1) * width + x] +
        lumaBuf[y * width + (x - 1)] +
        lumaBuf[y * width + (x + 1)] -
        4 * c;
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const lapMean = lapCount > 0 ? lapSum / lapCount : 0;
  const sharpnessScore = lapCount > 0 ? Math.max(0, lapSqSum / lapCount - lapMean * lapMean) : 0;

  // Letterbox / pillarbox black bar detection (<14 avg luma rows/cols)
  const isRowDark = (y: number): boolean => {
    let rowSum = 0;
    for (let x = 0; x < width; x++) rowSum += lumaBuf[y * width + x];
    return rowSum / Math.max(1, width) < 14;
  };
  const isColDark = (x: number): boolean => {
    let colSum = 0;
    for (let y = 0; y < height; y++) colSum += lumaBuf[y * width + x];
    return colSum / Math.max(1, height) < 14;
  };

  let topDark = 0;
  while (topDark < Math.floor(height * 0.28) && isRowDark(topDark)) topDark++;
  let bottomDark = 0;
  while (bottomDark < Math.floor(height * 0.28) && isRowDark(height - 1 - bottomDark)) bottomDark++;
  let leftDark = 0;
  while (leftDark < Math.floor(width * 0.28) && isColDark(leftDark)) leftDark++;
  let rightDark = 0;
  while (rightDark < Math.floor(width * 0.28) && isColDark(width - 1 - rightDark)) rightDark++;

  const topPct = Math.round((topDark / height) * 100);
  const bottomPct = Math.round((bottomDark / height) * 100);
  const leftPct = Math.round((leftDark / width) * 100);
  const rightPct = Math.round((rightDark / width) * 100);

  // If whole frame is pure black, don't flag letterbox bars
  const allBlack = topDark + bottomDark >= height * 0.55 || leftDark + rightDark >= width * 0.55;
  const letterboxBars = allBlack
    ? { topPct: 0, bottomPct: 0, leftPct: 0, rightPct: 0, hasBars: false }
    : {
        topPct,
        bottomPct,
        leftPct,
        rightPct,
        hasBars: topPct >= 3 || bottomPct >= 3 || leftPct >= 3 || rightPct >= 3,
      };

  // Corner watermark heuristic probe
  const cornerDefs = [
    { corner: 'top_left' as const, x: 3, y: 4, width: 24, height: 10 },
    { corner: 'top_right' as const, x: 73, y: 4, width: 24, height: 10 },
    { corner: 'bottom_left' as const, x: 3, y: 83, width: 24, height: 10 },
    { corner: 'bottom_right' as const, x: 73, y: 83, width: 24, height: 10 },
  ];

  const cornerSignals: CornerContrastSignal[] = cornerDefs.map((cd) => {
    const px0 = Math.floor((cd.x / 100) * width);
    const py0 = Math.floor((cd.y / 100) * height);
    const px1 = Math.min(width, Math.ceil(((cd.x + cd.width) / 100) * width));
    const py1 = Math.min(height, Math.ceil(((cd.y + cd.height) / 100) * height));

    let minL = 255;
    let maxL = 0;
    let brightCount = 0;
    let count = 0;

    for (let y = py0; y < py1; y++) {
      for (let x = px0; x < px1; x++) {
        const l = lumaBuf[y * width + x];
        if (l < minL) minL = l;
        if (l > maxL) maxL = l;
        if (l > 210) brightCount++;
        count++;
      }
    }

    const contrastSpan = count > 0 ? maxL - minL : 0;
    const brightRatio = count > 0 ? brightCount / count : 0;
    return {
      ...cd,
      contrastSpan,
      brightRatio,
      likelyWatermark: contrastSpan > 90 || brightRatio > 0.14,
    };
  });

  // Dominant backdrop gradient harmonized with frame colors
  const darkCorner = rgbToHex(avgR * 0.28 + 10, avgG * 0.28 + 10, avgB * 0.28 + 18);
  const midAccent = rgbToHex(avgR * 0.55 + 16, avgG * 0.5 + 16, avgB * 0.6 + 24);
  const dominantGradient = `linear-gradient(135deg, ${darkCorner} 0%, ${midAccent} 100%)`;

  const topMeanLuma = topBandCount > 0 ? topBandLuma / topBandCount : avgLuma;
  const brightBackground = topMeanLuma > 165;

  return {
    width,
    height,
    avgLuma: Math.round(avgLuma),
    lumaP5,
    lumaP95,
    contrastSpan: lumaP95 - lumaP5,
    meanRgb: [Math.round(avgR), Math.round(avgG), Math.round(avgB)],
    dominantGradient,
    temperatureAdjust: Math.round(clamp(tempRaw, -24, 24)),
    tintAdjust: Math.round(clamp(tintRaw, -18, 18)),
    exposureAdjust: Math.round(clamp(exposureRaw, -22, 22)),
    sharpnessScore: Math.round(sharpnessScore),
    letterboxBars,
    cornerSignals,
    recommendedTextColor: brightBackground ? '#0f172a' : '#ffffff',
    recommendedStrokeColor: brightBackground ? '#ffffff' : '#000000',
    dHash: computePerceptualDifferenceHash(rgba, width, height),
  };
}

/**
 * Samples the active HTMLVideoElement frame offline via 160x90 probe canvas.
 */
export function sampleVideoTelemetry(video: HTMLVideoElement): FrameTelemetry {
  const w = 160;
  const h = 90;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || !video.videoWidth || !video.videoHeight) {
    return analyzeFrameTelemetry(new Uint8ClampedArray(w * h * 4), w, h);
  }
  ctx.drawImage(video, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  return analyzeFrameTelemetry(img.data, w, h);
}

/**
 * Probes candidate timestamps across a video to pick the crispest thumbnail cover frame.
 */
export async function findSharpestThumbnailFrame(
  video: HTMLVideoElement
): Promise<{ timestamp: number; sharpness: number; pngBlob: Blob | null }> {
  const dur = Math.max(1, video.duration || 6);
  const originalTime = video.currentTime;
  const wasPaused = video.paused;
  if (!wasPaused) video.pause();

  const samples = [0.15, 0.38, 0.65, 0.85].map((r) => Math.min(dur - 0.1, r * dur));
  let bestTime = samples[0];
  let bestScore = -1;

  for (const t of samples) {
    await new Promise<void>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);
        resolve();
      };
      video.addEventListener('seeked', onSeeked);
      video.currentTime = t;
      setTimeout(() => {
        video.removeEventListener('seeked', onSeeked);
        resolve();
      }, 450);
    });
    const telemetry = sampleVideoTelemetry(video);
    if (telemetry.sharpnessScore > bestScore) {
      bestScore = telemetry.sharpnessScore;
      bestTime = t;
    }
  }

  // Seek back cleanly and export best frame snapshot
  await new Promise<void>((resolve) => {
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked);
    video.currentTime = bestTime;
    setTimeout(() => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    }, 450);
  });

  const outCanvas = document.createElement('canvas');
  outCanvas.width = video.videoWidth || 1280;
  outCanvas.height = video.videoHeight || 720;
  const oCtx = outCanvas.getContext('2d');
  let pngBlob: Blob | null = null;
  if (oCtx) {
    oCtx.drawImage(video, 0, 0, outCanvas.width, outCanvas.height);
    pngBlob = await new Promise<Blob | null>((res) => outCanvas.toBlob(res, 'image/png'));
  }

  video.currentTime = originalTime;
  return { timestamp: bestTime, sharpness: bestScore, pngBlob };
}

interface Box2D {
  x: number;
  y: number;
  w: number;
  h: number;
}

function boxesOverlap(a: Box2D, b: Box2D): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * 2D spatial collision solver ensuring stickers, text overlays, and PiP video layers
 * do not visually collide with watermark repair boxes or each other.
 */
export function solveOverlayCollisions(
  state: EditorPipelineState,
  clipDuration: number
): EditorPipelineState {
  const next = cloneEditorState(state);
  const occupied: Box2D[] = next.zones
    .filter((z) => z.isActive)
    .map((z) => ({ x: z.x, y: z.y, w: z.width, h: z.height }));

  // Keep PiP corner layers non-overlapping with watermark zones
  const cornerSlots: Array<{ x: number; y: number }> = [
    { x: 66, y: 62 },
    { x: 6, y: 62 },
    { x: 66, y: 6 },
    { x: 6, y: 6 },
  ];

  next.videoLayers = next.videoLayers.map((vl) => {
    let box: Box2D = { x: vl.x, y: vl.y, w: vl.width, h: vl.height };
    if (occupied.some((o) => boxesOverlap(box, o))) {
      for (const slot of cornerSlots) {
        const candidate: Box2D = { x: slot.x, y: slot.y, w: vl.width, h: vl.height };
        if (!occupied.some((o) => boxesOverlap(candidate, o))) {
          box = candidate;
          break;
        }
      }
    }
    occupied.push(box);
    return { ...vl, x: box.x, y: box.y };
  });

  // Ensure text hooks stay clear of occupied boxes & jump from top <-> bottom if collided
  next.texts = next.texts.map((t) => {
    const estW = 46;
    const estH = 12;
    let box: Box2D = { x: Math.max(2, t.x - estW / 2), y: Math.max(2, t.y - estH / 2), w: estW, h: estH };
    if (occupied.some((o) => boxesOverlap(box, o))) {
      const altY = t.y < 50 ? 78 : 16;
      const candidate: Box2D = { x: Math.max(2, t.x - estW / 2), y: altY - estH / 2, w: estW, h: estH };
      if (!occupied.some((o) => boxesOverlap(candidate, o))) {
        occupied.push(candidate);
        return { ...t, y: altY };
      }
    }
    occupied.push(box);
    return t;
  });

  // Ensure stickers move cleanly to unoccupied corners
  const stickerSlots = [
    { x: 82, y: 16 },
    { x: 10, y: 16 },
    { x: 82, y: 76 },
    { x: 10, y: 76 },
    { x: 46, y: 16 },
  ];
  next.stickers = next.stickers.map((s) => {
    let box: Box2D = { x: s.x, y: s.y, w: s.width, h: s.height };
    if (occupied.some((o) => boxesOverlap(box, o))) {
      for (const slot of stickerSlots) {
        const candidate: Box2D = { x: slot.x, y: slot.y, w: s.width, h: s.height };
        if (!occupied.some((o) => boxesOverlap(candidate, o))) {
          box = candidate;
          break;
        }
      }
    }
    occupied.push(box);
    return { ...s, x: box.x, y: box.y };
  });

  // Shift subtitles to top if bottom-third contains active covers/stickers
  const bottomBusy = occupied.some((o) => o.y > 70 && o.w > 22);
  if (bottomBusy && next.subtitles.length > 0 && next.subtitleStyle.position === 'bottom') {
    next.subtitleStyle.position = 'top';
  }

  return sanitizeEditorState(next, clipDuration);
}

/**
 * 1-Tap "Auto-Fix Everything" intelligent plan synthesized from live frame telemetry.
 */
export function buildIntelligentCleanSlatePlan(
  telemetry: FrameTelemetry,
  ctx: AutomationExecutionContext
): EditorOperation[] {
  const ops: EditorOperation[] = [];
  const dur = Math.max(1, ctx.duration || 10);

  // 1. Auto-mask detected corner watermarks (max 2 highest-contrast corners)
  const detectedCorners = telemetry.cornerSignals
    .filter((c) => c.likelyWatermark)
    .sort((a, b) => b.contrastSpan - a.contrastSpan)
    .slice(0, 2);

  for (const corner of detectedCorners) {
    ops.push({
      type: 'add_watermark',
      params: {
        name: `Auto ${corner.corner.replace('_', ' ')} Repair`,
        type: 'inpaint',
        shape: 'rect',
        x: corner.x,
        y: corner.y,
        width: corner.width,
        height: corner.height,
        feather: Math.max(4, Math.round((ctx.videoHeight || 720) / 140)),
        blurStrength: 24,
        startTime: 0,
        endTime: dur,
      },
    });
  }

  // 2. Trim black letterbox bars automatically if present
  if (telemetry.letterboxBars.hasBars) {
    const x = clamp(telemetry.letterboxBars.leftPct, 0, 24);
    const y = clamp(telemetry.letterboxBars.topPct, 0, 24);
    const width = clamp(100 - x - telemetry.letterboxBars.rightPct, 40, 100);
    const height = clamp(100 - y - telemetry.letterboxBars.bottomPct, 40, 100);
    ops.push({
      type: 'set_crop',
      params: { enabled: true, aspectRatio: 'free', x, y, width, height, zoom: 1.02 },
    });
  }

  // 3. Harmonize background gradient with frame palette
  ops.push({
    type: 'set_background',
    params: {
      type: 'gradient',
      gradient: telemetry.dominantGradient,
      blurAmount: 24,
    },
  });

  // 4. Gray-world white balance + exposure stretch without clipping
  const lowContrast = telemetry.contrastSpan < 140;
  ops.push({
    type: 'set_filter',
    params: {
      preset: 'normal',
      exposure: telemetry.exposureAdjust,
      temperature: telemetry.temperatureAdjust,
      tint: telemetry.tintAdjust,
      contrast: lowContrast ? 114 : 104,
      vibrance: 14,
      sharpen: telemetry.sharpnessScore < 180 ? 22 : 8,
    },
  });

  // 5. Broadcast loudness & speech clarity EQ
  ops.push({
    type: 'set_audio',
    params: {
      eqPreset: 'podcast_clean',
      volume: 1.2,
      fadeInDuration: Math.min(0.6, dur * 0.1),
      fadeOutDuration: Math.min(0.8, dur * 0.12),
      compressorEnabled: true,
    },
  });

  return ops;
}
