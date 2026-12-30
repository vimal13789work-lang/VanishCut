import {
  AudioLayerItem,
  AudioSettings,
  CanvasBackground,
  CropRegion,
  ExportConfig,
  ExportProgress,
  StickerOverlayItem,
  SubtitleCue,
  SubtitleStyle,
  TextOverlayItem,
  VideoFilters,
  VideoLayerItem,
  VideoSettings,
  VisualEffects,
  WatermarkZone,
} from '../types/editor';
import {
  computeResolutionAdaptiveBlur,
  decorateKeywordsWithEmoji,
  estimateTwoPassTargetBitrateBps,
  getActiveWordIndex,
  interpolateLayerMotionPath,
  interpolateSmoothZonePosition,
  semitonesToPlaybackRatio,
  smartWrapCaptionLines,
} from './advancedVideoAlgorithms';
import { multiTrackAudio } from './audioLayerEngine';
import { elevateSubtitlesOverObstacles, maskProfanityInCaptions } from './autoUxEngine';
import { encodeCanvasFramesToGif } from './gifEncoder';
import { videoLayerPool } from './videoLayerEngine';

// Reusable offscreen caches to prevent per-frame GC stalls
let cachedGrainCanvas: HTMLCanvasElement | null = null;
let lastGrainIntensity = -1;
let cachedBlurCanvas: HTMLCanvasElement | null = null;
let cachedChromaCanvas: HTMLCanvasElement | null = null;

function getGrainPatternCanvas(intensity: number): HTMLCanvasElement | null {
  if (!cachedGrainCanvas) {
    cachedGrainCanvas = document.createElement('canvas');
    cachedGrainCanvas.width = 128;
    cachedGrainCanvas.height = 128;
  }
  const quantized = Math.round(intensity / 5) * 5;
  if (quantized !== lastGrainIntensity) {
    const gCtx = cachedGrainCanvas.getContext('2d');
    if (gCtx) {
      const imgData = gCtx.createImageData(128, 128);
      const data = imgData.data;
      const amp = (quantized / 100) * 85;
      for (let i = 0; i < data.length; i += 4) {
        const val = Math.random() * amp;
        data[i] = val;
        data[i + 1] = val;
        data[i + 2] = val;
        data[i + 3] = Math.random() * amp * 0.8;
      }
      gCtx.putImageData(imgData, 0, 0);
      lastGrainIntensity = quantized;
    }
  }
  return cachedGrainCanvas;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 255,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  const num = parseInt(clean, 16);
  if (isNaN(num)) return [0, 255, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Builds CSS filter string for canvas 2D context.
 */
export function buildCanvasFilterString(filters: VideoFilters, effects?: VisualEffects): string {
  const parts: string[] = [];

  let b =
    filters.brightness +
    (filters.exposure || 0) * 0.8 +
    (filters.lift || 0) * 0.45 +
    (filters.gamma || 0) * 0.35 +
    (filters.gain || 0) * 0.5;
  let c = filters.contrast + (filters.sharpen ? filters.sharpen * 0.18 : 0) + (filters.curveMidBoost || 0) * 0.65;
  let s = filters.saturation + (filters.vibrance || 0) * 0.7 + (filters.hslSatShift || 0) * 0.85;
  let sep = filters.sepia;
  let h = filters.hueRotate + (filters.hslTargetHue ? Math.round(filters.hslTargetHue * 0.15) : 0);
  const bl = filters.blur;

  if (filters.hdrRollOff) {
    c = Math.max(85, c - 8);
    b = Math.min(118, b + 4);
  }

  switch (filters.preset) {
    case 'cyberpunk':
      s = Math.max(s, 160);
      c = Math.max(c, 135);
      h = (h + 310) % 360;
      break;
    case 'vintage':
      sep = Math.max(sep, 45);
      c = Math.max(c, 115);
      s = Math.min(s, 80);
      break;
    case 'warm':
      sep = Math.max(sep, 25);
      s = Math.max(s, 125);
      b = Math.max(b, 105);
      break;
    case 'noir':
      s = 0;
      c = Math.max(c, 140);
      b = Math.max(b, 90);
      break;
    case 'vivid':
      s = Math.max(s, 165);
      c = Math.max(c, 120);
      break;
    case 'teal_orange':
      c = Math.max(c, 130);
      s = Math.max(s, 125);
      h = (h + 20) % 360;
      break;
    case 'sunset':
      sep = Math.max(sep, 20);
      s = Math.max(s, 140);
      h = (h + 340) % 360;
      break;
    case 'y2k':
      c = Math.max(c, 145);
      s = Math.max(s, 150);
      b = Math.max(b, 110);
      break;
    case 'anime':
      b = Math.max(b, 110);
      s = Math.max(s, 140);
      c = Math.max(c, 115);
      break;
    case 'glitch':
      c = Math.max(c, 160);
      s = Math.max(s, 180);
      h = (h + 180) % 360;
      break;
    case 'cold_steel':
      s = Math.min(s, 70);
      c = Math.max(c, 125);
      h = (h + 200) % 360;
      break;
    case 'normal':
    default:
      break;
  }

  if (filters.temperature !== 0) {
    if (filters.temperature > 0) {
      sep = Math.min(100, sep + filters.temperature * 0.5);
    } else {
      h = (h + 180 + filters.temperature) % 360;
    }
  }
  if (filters.tint !== 0) {
    h = (h + filters.tint * 0.6 + 360) % 360;
  }

  if (effects?.invert) {
    parts.push('invert(100%)');
  }
  if (effects?.sketch) {
    s = 0;
    c = Math.max(c, 220);
    b = Math.max(b, 125);
  }
  if (effects?.nightVision) {
    s = 130;
    b = Math.max(b, 125);
    c = Math.max(c, 130);
    h = (h + 95) % 360;
  }

  b = Math.max(10, Math.min(250, b));
  c = Math.max(10, Math.min(300, c));
  s = Math.max(0, Math.min(300, s));

  if (b !== 100) parts.push(`brightness(${b}%)`);
  if (c !== 100) parts.push(`contrast(${c}%)`);
  if (s !== 100) parts.push(`saturate(${s}%)`);
  if (sep > 0) parts.push(`sepia(${sep}%)`);
  if (h > 0) parts.push(`hue-rotate(${h}deg)`);
  if (bl > 0) parts.push(`blur(${bl}px)`);

  return parts.length > 0 ? parts.join(' ') : 'none';
}

/**
 * Smoothstep keyframe position interpolation for moving/corner watermarks.
 */
function getInterpolatedZoneCoords(zone: WatermarkZone, currentTime: number): { x: number; y: number } {
  return interpolateSmoothZonePosition(zone, currentTime);
}

/**
 * Master frame rendering function drawing video, background, watermark covers,
 * PiP layers, texts, subtitles, stickers, and visual FX.
 */
export function renderFrameToCanvas({
  video,
  canvas,
  zones = [],
  crop,
  filters,
  settings,
  effects = {
    vignette: 0,
    filmGrain: 0,
    chromaticAberration: 0,
    scanlines: false,
    bloom: 0,
    invert: false,
  },
  background = {
    type: 'blur_video',
    color: '#000000',
    gradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
    blurAmount: 20,
  },
  texts = [],
  subtitles = [],
  subtitleStyle = {
    enabled: true,
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    fontSize: 22,
    color: '#ffffff',
    strokeColor: '#000000',
    strokeWidth: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    position: 'bottom',
    stylePreset: 'mrbeast',
  },
  stickers = [],
  videoLayers = [],
  currentTime,
  loadedImages = new Map(),
  loadedVideos = new Map(),
  previewScale = 1,
}: {
  video: HTMLVideoElement;
  canvas: HTMLCanvasElement;
  zones?: WatermarkZone[];
  crop: CropRegion;
  filters: VideoFilters;
  settings: VideoSettings;
  effects?: VisualEffects;
  background?: CanvasBackground;
  texts?: TextOverlayItem[];
  subtitles?: SubtitleCue[];
  subtitleStyle?: SubtitleStyle;
  stickers?: StickerOverlayItem[];
  videoLayers?: VideoLayerItem[];
  currentTime: number;
  loadedImages?: Map<string, HTMLImageElement>;
  loadedVideos?: Map<string, HTMLVideoElement>;
  previewScale?: number;
}) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !video.videoWidth || !video.videoHeight) return;

  const vw = video.videoWidth;
  const vh = video.videoHeight;

  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (crop.enabled) {
    sx = (crop.x / 100) * vw;
    sy = (crop.y / 100) * vh;
    sw = (crop.width / 100) * vw;
    sh = (crop.height / 100) * vh;

    if (crop.zoom && crop.zoom > 1) {
      const zoomW = sw / crop.zoom;
      const zoomH = sh / crop.zoom;
      const panOffsetX = ((crop.panX || 0) / 100) * (sw - zoomW);
      const panOffsetY = ((crop.panY || 0) / 100) * (sh - zoomH);

      sx += (sw - zoomW) / 2 + panOffsetX;
      sy += (sh - zoomH) / 2 + panOffsetY;
      sw = zoomW;
      sh = zoomH;
    }
  }

  const isRotated90 = (settings.rotation % 180) !== 0;
  const rawW = isRotated90 ? sh : sw;
  const rawH = isRotated90 ? sw : sh;
  const scaleFactor = previewScale === 0.5 ? 0.5 : 1;
  const outputW = Math.max(64, Math.round(rawW * scaleFactor));
  const outputH = Math.max(64, Math.round(rawH * scaleFactor));

  if (canvas.width !== outputW || canvas.height !== outputH) {
    canvas.width = outputW;
    canvas.height = outputH;
  }

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 1. Canvas Background (optimized downscaled blur cache)
  if (background.type === 'blur_video') {
    if (!cachedBlurCanvas) {
      cachedBlurCanvas = document.createElement('canvas');
      cachedBlurCanvas.width = 160;
      cachedBlurCanvas.height = 90;
    }
    const bCtx = cachedBlurCanvas.getContext('2d');
    if (bCtx) {
      bCtx.save();
      bCtx.filter = `blur(${Math.max(4, Math.round((background.blurAmount || 20) / 3))}px) brightness(55%)`;
      bCtx.drawImage(video, -8, -8, 176, 106);
      bCtx.restore();
      ctx.drawImage(cachedBlurCanvas, 0, 0, canvas.width, canvas.height);
    }
  } else if (background.type === 'solid') {
    ctx.fillStyle = background.color || '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else if (background.type === 'gradient') {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    const colors = background.gradient?.match(/#[0-9a-fA-F]{3,6}/g) || ['#0f172a', '#1e1b4b'];
    grad.addColorStop(0, colors[0] || '#0f172a');
    grad.addColorStop(1, colors[1] || colors[0] || '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // 2. Main Video Layer with Transform, Ken Burns, Camera Shake, and Color Grading
  ctx.save();
  let shakeX = 0;
  let shakeY = 0;
  if (effects?.cameraShake && effects.cameraShake > 0) {
    const amp = (effects.cameraShake / 100) * 14;
    shakeX = Math.sin(currentTime * 29) * amp;
    shakeY = Math.cos(currentTime * 37) * amp;
  }

  let kenScale = 1;
  let kenPanX = 0;
  const dur = Math.max(1, video.duration || 10);
  const progressRatio = Math.min(1, Math.max(0, currentTime / dur));
  if (effects?.kenBurns === 'zoom_in') {
    kenScale = 1 + progressRatio * 0.18;
  } else if (effects?.kenBurns === 'zoom_out') {
    kenScale = 1.18 - progressRatio * 0.18;
  } else if (effects?.kenBurns === 'pan_right') {
    kenScale = 1.15;
    kenPanX = (progressRatio - 0.5) * canvas.width * 0.12;
  }

  ctx.translate(canvas.width / 2 + shakeX + kenPanX, canvas.height / 2 + shakeY);
  if (kenScale !== 1) {
    ctx.scale(kenScale, kenScale);
  }

  if (settings.rotation !== 0) {
    ctx.rotate((settings.rotation * Math.PI) / 180);
  }
  const scaleX = settings.flipHorizontal ? -1 : 1;
  const scaleY = settings.flipVertical ? -1 : 1;
  ctx.scale(scaleX, scaleY);

  ctx.filter = buildCanvasFilterString(filters, effects);

  const drawW = isRotated90 ? canvas.height : canvas.width;
  const drawH = isRotated90 ? canvas.width : canvas.height;
  ctx.drawImage(video, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);

  // Subtle matte fade / LUT tint lift
  if (filters.fade && filters.fade > 0) {
    ctx.filter = 'none';
    ctx.fillStyle = `rgba(38, 36, 48, ${(filters.fade / 100) * 0.45})`;
    ctx.globalCompositeOperation = 'lighten';
    ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.filter = 'none';
  ctx.restore();

  // Kaleidoscope Mirror Mode (optional FX)
  if (effects?.kaleidoscope && effects.kaleidoscope >= 2) {
    ctx.save();
    const halfW = canvas.width / 2;
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, 0, 0, halfW, canvas.height, 0, 0, halfW, canvas.height);
    if (effects.kaleidoscope >= 4) {
      ctx.restore();
      ctx.save();
      const halfH = canvas.height / 2;
      ctx.translate(0, canvas.height);
      ctx.scale(1, -1);
      ctx.drawImage(canvas, 0, 0, canvas.width, halfH, 0, 0, canvas.width, halfH);
    }
    ctx.restore();
  }

  // 3. Render Watermark Covers (respecting soloPreview isolation)
  const hasSoloZone = zones.some((z) => z.isActive && z.soloPreview);
  for (const zone of zones) {
    if (!zone.isActive) continue;
    if (hasSoloZone && !zone.soloPreview) continue;
    if (currentTime < zone.startTime || currentTime > zone.endTime) continue;

    const coords = getInterpolatedZoneCoords(zone, currentTime);
    const zx = (coords.x / 100) * canvas.width;
    const zy = (coords.y / 100) * canvas.height;
    const zw = (zone.width / 100) * canvas.width;
    const zh = (zone.height / 100) * canvas.height;

    if (zw <= 0 || zh <= 0) continue;

    renderWatermarkCover(ctx, zone, zx, zy, zw, zh, canvas, loadedImages);
  }

  // 3.5 Render Picture-in-Picture (PiP), Adjustment & Freeze Layers
  for (const vLayer of videoLayers) {
    if (!vLayer.isActive) continue;
    if (currentTime < vLayer.startTime || currentTime > vLayer.endTime) continue;

    const motionPos = interpolateLayerMotionPath(vLayer, currentTime);
    const lx = (motionPos.x / 100) * canvas.width;
    const ly = (motionPos.y / 100) * canvas.height;
    const lw = (vLayer.width / 100) * canvas.width;
    const lh = (vLayer.height / 100) * canvas.height;
    if (lw <= 0 || lh <= 0) continue;

    ctx.save();
    ctx.translate(lx + lw / 2, ly + lh / 2);
    if (vLayer.rotation) {
      ctx.rotate((vLayer.rotation * Math.PI) / 180);
    }
    if (vLayer.perspectiveTiltX || vLayer.perspectiveTiltY) {
      const skewX = ((vLayer.perspectiveTiltX || 0) * Math.PI) / 180;
      const skewY = ((vLayer.perspectiveTiltY || 0) * Math.PI) / 180;
      ctx.transform(1, Math.tan(skewY) * 0.4, Math.tan(skewX) * 0.4, 1, 0, 0);
    }
    ctx.scale(vLayer.flipHorizontal ? -1 : 1, vLayer.flipVertical ? -1 : 1);

    ctx.globalAlpha = Math.max(0, Math.min(1, vLayer.opacity ?? 1));
    if (vLayer.lumaMatte) {
      ctx.globalCompositeOperation = 'luminosity';
    } else if (vLayer.blendMode && vLayer.blendMode !== 'normal') {
      ctx.globalCompositeOperation = vLayer.blendMode;
    }

    if (vLayer.hasShadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
    }

    const hw = -lw / 2;
    const hh = -lh / 2;
    const mask = vLayer.maskShape || 'rect';

    ctx.beginPath();
    if (mask === 'circle') {
      ctx.ellipse(0, 0, lw / 2, lh / 2, 0, 0, Math.PI * 2);
    } else if (mask === 'pill') {
      ctx.roundRect(hw, hh, lw, lh, Math.min(lw, lh) / 2);
    } else if (mask === 'squircle') {
      ctx.roundRect(hw, hh, lw, lh, Math.min(lw, lh) * 0.24);
    } else {
      const r = Math.min(lw / 2, lh / 2, vLayer.borderRadius || 0);
      if (r > 0) {
        ctx.roundRect(hw, hh, lw, lh, r);
      } else {
        ctx.rect(hw, hh, lw, lh);
      }
    }
    ctx.clip();

    if (vLayer.isAdjustmentLayer) {
      ctx.filter = 'contrast(118%) saturate(122%) brightness(106%)';
      ctx.drawImage(canvas, lx, ly, lw, lh, hw, hh, lw, lh);
      ctx.filter = 'none';
    } else {
      const vEl = loadedVideos?.get(vLayer.id) || loadedImages?.get(vLayer.url);
      if (vEl) {
        if (vLayer.featherPx && vLayer.featherPx > 0) {
          ctx.filter = `drop-shadow(0 0 ${Math.round(vLayer.featherPx)}px rgba(0,0,0,0.4))`;
        }
        if (vLayer.chromaKeyEnabled) {
          if (!cachedChromaCanvas) {
            cachedChromaCanvas = document.createElement('canvas');
          }
          const cw = Math.max(16, Math.min(320, Math.round(lw)));
          const ch = Math.max(16, Math.min(240, Math.round(lh)));
          if (cachedChromaCanvas.width !== cw || cachedChromaCanvas.height !== ch) {
            cachedChromaCanvas.width = cw;
            cachedChromaCanvas.height = ch;
          }
          const cCtx = cachedChromaCanvas.getContext('2d');
          if (cCtx) {
            cCtx.clearRect(0, 0, cw, ch);
            cCtx.drawImage(vEl, 0, 0, cw, ch);
            const img = cCtx.getImageData(0, 0, cw, ch);
            const [kr, kg, kb] = hexToRgb(vLayer.chromaKeyColor || '#00ff00');
            const tol = (vLayer.chromaKeyTolerance || 42) * 2.2;
            const px = img.data;
            for (let i = 0; i < px.length; i += 4) {
              const dist = Math.abs(px[i] - kr) + Math.abs(px[i + 1] - kg) + Math.abs(px[i + 2] - kb);
              if (dist < tol) {
                px[i + 3] = 0;
              }
            }
            cCtx.putImageData(img, 0, 0);
            ctx.drawImage(cachedChromaCanvas, hw, hh, lw, lh);
          } else {
            ctx.drawImage(vEl, hw, hh, lw, lh);
          }
        } else {
          ctx.drawImage(vEl, hw, hh, lw, lh);
        }
      } else {
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(hw, hh, lw, lh);
        ctx.fillStyle = '#a5b4fc';
        ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(vLayer.isFreezeFrame ? 'Freeze Frame' : vLayer.name || 'PiP Video Layer', 0, 4);
      }
    }

    ctx.restore();

    if (vLayer.borderWidth && vLayer.borderWidth > 0) {
      ctx.save();
      ctx.translate(lx + lw / 2, ly + lh / 2);
      if (vLayer.rotation) {
        ctx.rotate((vLayer.rotation * Math.PI) / 180);
      }
      ctx.beginPath();
      if (mask === 'circle') {
        ctx.ellipse(0, 0, lw / 2, lh / 2, 0, 0, Math.PI * 2);
      } else if (mask === 'pill') {
        ctx.roundRect(hw, hh, lw, lh, Math.min(lw, lh) / 2);
      } else if (mask === 'squircle') {
        ctx.roundRect(hw, hh, lw, lh, Math.min(lw, lh) * 0.24);
      } else {
        const strokeR = Math.min(lw / 2, lh / 2, vLayer.borderRadius || 0);
        if (strokeR > 0) ctx.roundRect(hw, hh, lw, lh, strokeR);
        else ctx.rect(hw, hh, lw, lh);
      }
      ctx.lineWidth = vLayer.borderWidth;
      ctx.strokeStyle = vLayer.borderColor || '#6366f1';
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. Render Text Overlays
  for (const textItem of texts) {
    if (!textItem.isActive) continue;
    if (currentTime < textItem.startTime || currentTime > textItem.endTime) continue;

    renderTextOverlay(ctx, textItem, canvas.width, canvas.height, currentTime);
  }

  // 5. Render Active Subtitle Cue (kinetic word highlight, wrap, emojis, profanity mask, obstacle elevation)
  if (subtitleStyle.enabled && subtitles.length > 0) {
    const activeCue = subtitles.find(
      (c) => currentTime >= c.startTime && currentTime <= c.endTime
    );
    if (activeCue) {
      renderSubtitleCue(ctx, activeCue, subtitleStyle, canvas.width, canvas.height, currentTime, zones);
    }
  }

  // 6. Render Sticker & Badge Overlays
  for (const sticker of stickers) {
    if (!sticker.isActive) continue;
    if (currentTime < sticker.startTime || currentTime > sticker.endTime) continue;

    renderStickerOverlay(ctx, sticker, canvas.width, canvas.height, loadedImages);
  }

  // 7. Render Visual Effects + Split Tone / False Color Assist
  renderVisualFX(ctx, effects, canvas.width, canvas.height, currentTime, filters);

  ctx.restore();
}

function clipZoneShape(
  ctx: CanvasRenderingContext2D,
  shape: string,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number = 8
) {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (shape === 'pill') {
    const r = Math.min(w, h) / 2;
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.roundRect(x, y, w, h, radius);
  }
  ctx.clip();
}

function renderWatermarkCover(
  ctx: CanvasRenderingContext2D,
  zone: WatermarkZone,
  x: number,
  y: number,
  w: number,
  h: number,
  canvas: HTMLCanvasElement,
  loadedImages: Map<string, HTMLImageElement>
) {
  ctx.save();
  const shape = zone.shape || 'rect';
  const feather = zone.feather || 0;

  switch (zone.type) {
    case 'blur': {
      const baseBlur = Math.max(4, zone.blurStrength || 20);
      const blurPx = zone.resolutionAdaptive ? computeResolutionAdaptiveBlur(baseBlur, canvas.width) : baseBlur;
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = Math.max(1, Math.ceil(w));
      sliceCanvas.height = Math.max(1, Math.ceil(h));
      const sCtx = sliceCanvas.getContext('2d');
      if (sCtx) {
        sCtx.drawImage(canvas, x, y, w, h, 0, 0, w, h);
      }

      ctx.save();
      clipZoneShape(ctx, shape, x, y, w, h, 8 + feather + (zone.radialFeather ? 10 : 0));
      ctx.filter = `blur(${blurPx}px)`;
      const bleed = blurPx * 1.5;
      ctx.drawImage(sliceCanvas, x - bleed, y - bleed, w + bleed * 2, h + bleed * 2);
      ctx.filter = 'none';
      if (zone.alphaInversion) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
        ctx.fillRect(x, y, w, h);
      }
      if (zone.defringe || zone.radialFeather) {
        const edgeGrad = ctx.createRadialGradient(
          x + w / 2,
          y + h / 2,
          Math.min(w, h) * 0.25,
          x + w / 2,
          y + h / 2,
          Math.max(w, h) * 0.65
        );
        edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
        edgeGrad.addColorStop(1, 'rgba(15,23,42,0.16)');
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
      break;
    }

    case 'mosaic': {
      const pixelSize = Math.max(4, zone.mosaicSize || 14);
      const cols = Math.max(1, Math.round(w / pixelSize));
      const rows = Math.max(1, Math.round(h / pixelSize));

      const miniCanvas = document.createElement('canvas');
      miniCanvas.width = cols;
      miniCanvas.height = rows;
      const mCtx = miniCanvas.getContext('2d');
      if (mCtx) {
        mCtx.drawImage(canvas, x, y, w, h, 0, 0, cols, rows);
        ctx.save();
        clipZoneShape(ctx, shape, x, y, w, h, 8 + feather);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(miniCanvas, 0, 0, cols, rows, x, y, w, h);
        ctx.restore();
      }
      break;
    }

    case 'inpaint': {
      ctx.save();
      clipZoneShape(ctx, shape, x, y, w, h, 8 + feather);
      const dir = zone.inpaintDirection || 'auto';

      if (dir === 'bilateral') {
        const sampleW = Math.min(w * 0.8, x);
        const rightAvailable = canvas.width - (x + w);
        const sampleRightW = Math.min(w * 0.8, rightAvailable);

        ctx.filter = `blur(${6 + feather * 0.5}px)`;
        if (sampleW > 0) {
          ctx.drawImage(canvas, x - sampleW, y, sampleW, h, x - 2, y - 2, w / 2 + 4, h + 4);
        }
        if (sampleRightW > 0) {
          ctx.drawImage(canvas, x + w, y, sampleRightW, h, x + w / 2 - 2, y - 2, w / 2 + 4, h + 4);
        }
        ctx.filter = 'none';
      } else {
        let sampleX = x;
        let sampleY = y;
        let sampleW = w;
        let sampleH = h;

        if (dir === 'left' || (dir === 'auto' && x >= w * 0.8)) {
          sampleX = Math.max(0, x - w * 0.85);
          sampleW = w * 0.85;
        } else if (dir === 'right' || (dir === 'auto' && x + w + w * 0.85 <= canvas.width)) {
          sampleX = Math.min(canvas.width - w * 0.85, x + w);
          sampleW = w * 0.85;
        } else if (dir === 'top' || (dir === 'auto' && y >= h * 0.85)) {
          sampleY = Math.max(0, y - h * 0.85);
          sampleH = h * 0.85;
        } else {
          sampleY = Math.min(canvas.height - h * 0.85, y + h);
          sampleH = h * 0.85;
        }

        ctx.filter = `blur(${6 + feather * 0.5}px)`;
        ctx.drawImage(canvas, sampleX, sampleY, sampleW, sampleH, x - 4, y - 4, w + 8, h + 8);
        ctx.filter = 'none';
      }

      const featherGrad = ctx.createLinearGradient(x, y, x + w, y);
      featherGrad.addColorStop(0, 'rgba(0,0,0,0.05)');
      featherGrad.addColorStop(0.5, 'rgba(255,255,255,0.03)');
      featherGrad.addColorStop(1, 'rgba(0,0,0,0.05)');
      ctx.fillStyle = featherGrad;
      ctx.fillRect(x, y, w, h);

      ctx.restore();
      break;
    }

    case 'solid': {
      ctx.fillStyle = zone.solidColor || '#000000';
      ctx.globalAlpha = zone.solidOpacity ?? 1;
      ctx.save();
      clipZoneShape(ctx, shape, x, y, w, h, zone.solidRadius ?? 8);
      ctx.fillRect(x, y, w, h);
      ctx.restore();
      break;
    }

    case 'text': {
      if (zone.textBgColor && zone.textBgColor !== 'transparent') {
        ctx.fillStyle = zone.textBgColor;
        ctx.save();
        clipZoneShape(ctx, shape, x, y, w, h, 6);
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }

      ctx.fillStyle = zone.textColor || '#ffffff';
      const fSize = Math.max(10, Math.min(h * 0.7, zone.fontSize || 16));
      ctx.font = `${zone.fontWeight || '700'} ${fSize}px ${zone.fontFamily || '"Plus Jakarta Sans", sans-serif'}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
      ctx.shadowBlur = 4;
      ctx.fillText(zone.text || 'Cover Text', x + w / 2, y + h / 2, w - 8);
      break;
    }

    case 'sticker': {
      const emoji = zone.stickerEmoji || '⭐';
      const fontSize = Math.min(w, h) * 0.75;
      ctx.font = `${fontSize}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      ctx.shadowBlur = 6;
      ctx.fillText(emoji, x + w / 2, y + h / 2);
      break;
    }

    case 'image': {
      if (zone.imageSrc) {
        let img = loadedImages.get(zone.imageSrc);
        if (!img) {
          img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = zone.imageSrc;
          loadedImages.set(zone.imageSrc, img);
        }
        if (img.complete && img.naturalWidth > 0) {
          ctx.save();
          clipZoneShape(ctx, shape, x, y, w, h, 8);
          ctx.drawImage(img, x, y, w, h);
          ctx.restore();
        }
      }
      break;
    }
  }

  ctx.restore();
}

function renderTextOverlay(
  ctx: CanvasRenderingContext2D,
  item: TextOverlayItem,
  canvasW: number,
  canvasH: number,
  currentTime: number
) {
  ctx.save();

  const tx = (item.x / 100) * canvasW;
  let ty = (item.y / 100) * canvasH;

  let currentText = item.text;
  if (item.caseTransform === 'upper') currentText = currentText.toUpperCase();
  if (item.caseTransform === 'lower') currentText = currentText.toLowerCase();

  let scale = 1.0;
  let alpha = 1.0;
  const elapsed = currentTime - item.startTime;

  if (item.animation === 'typewriter') {
    const charsPerSec = 14;
    const count = Math.min(currentText.length, Math.floor(elapsed * charsPerSec));
    currentText = currentText.substring(0, count);
  } else if (item.animation === 'pop_bounce') {
    if (elapsed < 0.4) {
      scale = 0.5 + Math.sin((elapsed / 0.4) * Math.PI) * 0.6;
    }
  } else if (item.animation === 'pulse') {
    scale = 1 + Math.sin(elapsed * 4) * 0.08;
  } else if (item.animation === 'slide_up') {
    if (elapsed < 0.3) {
      ty += (1 - elapsed / 0.3) * 20;
      alpha = elapsed / 0.3;
    }
  } else if (item.animation === 'neon_glow') {
    alpha = 0.8 + Math.sin(elapsed * 10) * 0.2;
  }

  ctx.globalAlpha = alpha;
  ctx.translate(tx, ty);
  if (item.rotation) {
    ctx.rotate((item.rotation * Math.PI) / 180);
  }
  if (scale !== 1.0) {
    ctx.scale(scale, scale);
  }

  const fSize = Math.max(12, (item.fontSize / 100) * canvasH);
  ctx.font = `${item.fontStyle || 'normal'} ${item.fontWeight || '700'} ${fSize}px ${item.fontFamily || '"Plus Jakarta Sans", sans-serif'}`;
  ctx.textAlign = item.textAlign || 'center';
  ctx.textBaseline = 'middle';

  if (item.letterSpacing && 'letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${item.letterSpacing}px`;
  }

  if (item.backgroundColor && item.backgroundColor !== 'transparent') {
    const metrics = ctx.measureText(currentText);
    const boxW = metrics.width + 24;
    const boxH = fSize * 1.5;
    ctx.fillStyle = item.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, item.backgroundRadius || 8);
    ctx.fill();
  }

  if (item.glowColor) {
    ctx.shadowColor = item.glowColor;
    ctx.shadowBlur = item.glowBlur || 14;
  } else if (item.shadowPreset === 'neon') {
    ctx.shadowColor = item.color || '#22d3ee';
    ctx.shadowBlur = 18;
  } else if (item.shadowPreset === 'hard') {
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 4;
  } else if (item.shadowPreset === 'soft' || item.shadowColor) {
    ctx.shadowColor = item.shadowColor || 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = item.shadowBlur || 10;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;
  }

  if (item.curvedRadius && Math.abs(item.curvedRadius) >= 40) {
    const r = Math.abs(item.curvedRadius);
    const chars = currentText.split('');
    const totalArc = Math.min(Math.PI * 1.3, (chars.length * fSize * 0.68) / r);
    const startAngle = -totalArc / 2;
    const step = chars.length > 1 ? totalArc / (chars.length - 1) : 0;
    chars.forEach((ch, idx) => {
      const ang = startAngle + idx * step;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = item.color || '#ffffff';
      if (item.strokeWidth && item.strokeWidth > 0 && item.strokeColor) {
        ctx.strokeStyle = item.strokeColor;
        ctx.lineWidth = item.strokeWidth;
        ctx.strokeText(ch, 0, -r * 0.45);
      }
      ctx.fillText(ch, 0, -r * 0.45);
      ctx.restore();
    });
    ctx.restore();
    return;
  }

  if (item.strokeWidth && item.strokeWidth > 0 && item.strokeColor) {
    ctx.strokeStyle = item.strokeColor;
    ctx.lineWidth = item.strokeWidth;
    ctx.lineJoin = 'round';
    ctx.strokeText(currentText, 0, 0);
  }

  if (item.richColors) {
    const palette = ['#fde047', '#ffffff', '#38bdf8', '#fb7185'];
    const words = currentText.split(' ');
    const widths = words.map((w) => ctx.measureText(w + ' ').width);
    const totalW = widths.reduce((a, b) => a + b, 0);
    let cursorX = -totalW / 2;
    words.forEach((word, i) => {
      const ww = widths[i];
      ctx.fillStyle = palette[i % palette.length];
      ctx.textAlign = 'left';
      ctx.fillText(word, cursorX, 0);
      cursorX += ww;
    });
  } else if (item.gradientColor) {
    const grad = ctx.createLinearGradient(-80, -fSize / 2, 80, fSize / 2);
    grad.addColorStop(0, item.color || '#ffffff');
    grad.addColorStop(1, item.gradientColor);
    ctx.fillStyle = grad;
    ctx.fillText(currentText, 0, 0);
  } else {
    ctx.fillStyle = item.color || '#ffffff';
    ctx.fillText(currentText, 0, 0);
  }

  ctx.restore();
}

const SPEAKER_COLOR_PALETTE = ['#38bdf8', '#fbbf24', '#34d399', '#f472b6'];

function renderSubtitleCue(
  ctx: CanvasRenderingContext2D,
  cue: SubtitleCue,
  style: SubtitleStyle,
  canvasW: number,
  canvasH: number,
  currentTime = 0,
  zones: WatermarkZone[] = []
) {
  ctx.save();

  const fontSize = (style.fontSize / 100) * canvasH;
  ctx.font = `800 ${fontSize}px ${style.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let yPos = canvasH * 0.88;
  if (style.position === 'top') yPos = canvasH * 0.12;
  if (style.position === 'middle') yPos = canvasH * 0.5;
  if (style.position === 'bottom' && zones.length > 0) {
    const elevated = elevateSubtitlesOverObstacles(zones.filter((z) => z.isActive), []);
    if (elevated === 'middle') yPos = canvasH * 0.56;
    else if (elevated === 'top') yPos = canvasH * 0.14;
  }

  let displayText = style.profanityMask ? maskProfanityInCaptions(cue.text) : cue.text;
  if (style.emojiDecorate) {
    displayText = decorateKeywordsWithEmoji(displayText);
  }
  const lines = style.autoWrapChars && style.autoWrapChars > 8
    ? smartWrapCaptionLines(displayText, style.autoWrapChars)
    : [displayText];

  let speakerTint = style.color || '#ffffff';
  if (style.speakerColors && cue.speaker) {
    const hash = cue.speaker.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    speakerTint = SPEAKER_COLOR_PALETTE[hash % SPEAKER_COLOR_PALETTE.length];
  }

  const lineHeight = fontSize * 1.25;
  const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 40);
  const blockH = lines.length * lineHeight;
  const paddingX = 18;
  const paddingY = 10;

  if (style.shadowPreset === 'neon') {
    ctx.shadowColor = speakerTint;
    ctx.shadowBlur = 14;
  } else if (style.shadowPreset === 'hard') {
    ctx.shadowColor = '#000000';
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 3;
  }

  if (style.stylePreset === 'karaoke' || style.stylePreset === 'clean') {
    ctx.fillStyle = style.stylePreset === 'karaoke' ? 'rgba(79, 70, 229, 0.86)' : 'rgba(0, 0, 0, 0.78)';
    ctx.beginPath();
    ctx.roundRect(
      canvasW / 2 - maxLineW / 2 - paddingX,
      yPos - blockH / 2 - paddingY,
      maxLineW + paddingX * 2,
      blockH + paddingY * 2,
      style.stylePreset === 'clean' ? 999 : 10
    );
    ctx.fill();
  }

  if (style.wordByWord) {
    const activeIdx = getActiveWordIndex(cue, currentTime);
    const words = displayText.trim().split(/\s+/).filter(Boolean);
    const wordWidths = words.map((w) => ctx.measureText(w + ' ').width);
    const totalW = wordWidths.reduce((a, b) => a + b, 0);
    let cursorX = canvasW / 2 - totalW / 2;
    ctx.textAlign = 'left';
    words.forEach((word, i) => {
      const wW = wordWidths[i];
      const isCur = i === activeIdx;
      const isEmphasis = Boolean(style.keywordEmphasis && (/\d/.test(word) || (word.length >= 4 && word === word.toUpperCase())));
      ctx.save();
      if (isEmphasis && isCur) {
        ctx.font = `900 ${Math.round(fontSize * 1.16)}px ${style.fontFamily}`;
      }
      ctx.fillStyle = isCur ? '#facc15' : style.stylePreset === 'mrbeast' ? '#ffffff' : speakerTint;
      if (style.stylePreset === 'mrbeast') {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = Math.max(4, fontSize * 0.22);
        ctx.lineJoin = 'round';
        ctx.strokeText(word.toUpperCase(), cursorX, yPos);
        ctx.fillText(word.toUpperCase(), cursorX, yPos);
      } else {
        ctx.fillText(word, cursorX, yPos);
      }
      ctx.restore();
      cursorX += wW;
    });
  } else {
    lines.forEach((line, idx) => {
      const lineY = yPos + (idx - (lines.length - 1) / 2) * lineHeight;
      if (style.stylePreset === 'mrbeast') {
        ctx.fillStyle = style.speakerColors && cue.speaker ? speakerTint : '#ffde00';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = Math.max(4, fontSize * 0.22);
        ctx.lineJoin = 'round';
        ctx.strokeText(line.toUpperCase(), canvasW / 2, lineY);
        ctx.fillText(line.toUpperCase(), canvasW / 2, lineY);
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = style.speakerColors && cue.speaker ? speakerTint : style.color || '#ffffff';
        ctx.fillText(line, canvasW / 2, lineY);
      }
    });
  }

  if (style.progressBar) {
    const pct = Math.max(
      0,
      Math.min(1, (currentTime - cue.startTime) / Math.max(0.05, cue.endTime - cue.startTime))
    );
    const barW = Math.min(canvasW * 0.65, maxLineW + 24);
    const barX = canvasW / 2 - barW / 2;
    const barY = yPos + blockH / 2 + paddingY + 6;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(barX, barY, barW, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(barX, barY, barW * pct, 4);
  }

  ctx.restore();
}

function renderStickerOverlay(
  ctx: CanvasRenderingContext2D,
  sticker: StickerOverlayItem,
  canvasW: number,
  canvasH: number,
  loadedImages: Map<string, HTMLImageElement>
) {
  ctx.save();
  const sx = (sticker.x / 100) * canvasW;
  const sy = (sticker.y / 100) * canvasH;
  const sw = (sticker.width / 100) * canvasW;
  const sh = (sticker.height / 100) * canvasH;

  ctx.translate(sx + sw / 2, sy + sh / 2);
  if (sticker.rotation) {
    ctx.rotate((sticker.rotation * Math.PI) / 180);
  }
  ctx.scale(sticker.flipHorizontal ? -1 : 1, sticker.flipVertical ? -1 : 1);
  ctx.globalAlpha = sticker.opacity ?? 1;

  if (sticker.hasShadow !== false) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
  }

  if (sticker.category === 'verified') {
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(sw, sh) / 2, 0, Math.PI * 2);
    ctx.fillStyle = '#20d5ec';
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.min(sw, sh) * 0.14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-sw * 0.22, 0);
    ctx.lineTo(-sw * 0.05, sh * 0.18);
    ctx.lineTo(sw * 0.25, -sh * 0.16);
    ctx.stroke();
  } else if (
    sticker.content.startsWith('http') ||
    sticker.content.startsWith('data:image')
  ) {
    let img = loadedImages.get(sticker.content);
    if (!img) {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = sticker.content;
      loadedImages.set(sticker.content, img);
    }
    if (img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -sw / 2, -sh / 2, sw, sh);
    }
  } else {
    const fontSize = Math.min(sw, sh);
    ctx.font = `${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sticker.content, 0, 0);
  }

  ctx.restore();
}

function renderVisualFX(
  ctx: CanvasRenderingContext2D,
  effects: VisualEffects,
  width: number,
  height: number,
  currentTime: number,
  filters?: VideoFilters
) {
  // Motion Trails horizontal smear
  if (effects.motionTrails && effects.motionTrails > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.45, (effects.motionTrails / 100) * 0.4);
    ctx.drawImage(ctx.canvas, -12, 0);
    ctx.drawImage(ctx.canvas, 12, 0);
    ctx.restore();
  }

  // Ghost Strobe double exposure
  if (effects.ghostStrobe && Math.floor(currentTime * 12) % 2 === 1) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.scale(1.06, 1.06);
    ctx.drawImage(ctx.canvas, -width * 0.03, -height * 0.03);
    ctx.restore();
  }

  // Glitch Block RGB slice displacement
  if (effects.glitchBlocks && effects.glitchBlocks > 0) {
    ctx.save();
    const seed = Math.floor(currentTime * 14);
    const slices = Math.min(6, Math.max(1, Math.round(effects.glitchBlocks / 20)));
    for (let i = 0; i < slices; i++) {
      const sy = (((seed * 73 + i * 137) % 85) / 100) * height;
      const sh = 6 + ((seed + i) % 14);
      const shiftX = (((seed * 31 + i * 17) % 24) - 12) * (effects.glitchBlocks / 50);
      ctx.drawImage(ctx.canvas, 0, sy, width, sh, shiftX, sy, width, sh);
    }
    ctx.restore();
  }

  // Chromatic Aberration RGB fringe split
  if (effects.chromaticAberration > 0) {
    ctx.save();
    const shift = effects.chromaticAberration * 0.7;
    ctx.globalAlpha = 0.25;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(ctx.canvas, -shift, 0);
    ctx.drawImage(ctx.canvas, shift, 0);
    ctx.restore();
  }

  // Bloom glow overlay
  if (effects.bloom > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.45, effects.bloom / 35);
    ctx.globalCompositeOperation = 'screen';
    ctx.filter = `blur(${Math.max(4, effects.bloom)}px)`;
    ctx.drawImage(ctx.canvas, 0, 0);
    ctx.restore();
  }

  // Duotone Ink Wash
  if (effects.duotone) {
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, 'rgba(99, 102, 241, 0.32)');
    grad.addColorStop(1, 'rgba(244, 63, 94, 0.32)');
    ctx.globalCompositeOperation = 'color';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Split-Tone Shadow / Highlight tint
  if (filters?.splitToneShadowHue || filters?.splitToneHighlightHue) {
    ctx.save();
    const stGrad = ctx.createLinearGradient(0, height, 0, 0);
    stGrad.addColorStop(0, `hsla(${filters.splitToneShadowHue || 210}, 70%, 35%, 0.16)`);
    stGrad.addColorStop(1, `hsla(${filters.splitToneHighlightHue || 45}, 75%, 60%, 0.14)`);
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = stGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // False Color Exposure Assist
  if (filters?.falseColorAssist) {
    ctx.save();
    const fcGrad = ctx.createLinearGradient(0, 0, width, 0);
    fcGrad.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
    fcGrad.addColorStop(0.5, 'rgba(250, 204, 21, 0.14)');
    fcGrad.addColorStop(1, 'rgba(239, 68, 68, 0.18)');
    ctx.globalCompositeOperation = 'hue';
    ctx.fillStyle = fcGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Tilt-Shift Miniature blur strips (top & bottom soft blur bands)
  if (effects.tiltShift) {
    ctx.save();
    const bandH = Math.round(height * 0.22);
    ctx.filter = 'blur(5px)';
    ctx.drawImage(ctx.canvas, 0, 0, width, bandH, 0, 0, width, bandH);
    ctx.drawImage(ctx.canvas, 0, height - bandH, width, bandH, 0, height - bandH, width, bandH);
    ctx.filter = 'none';
    ctx.restore();
  }

  // Thermal Heat Map
  if (effects.thermal) {
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, 'rgba(255, 0, 128, 0.35)');
    grad.addColorStop(0.5, 'rgba(255, 165, 0, 0.28)');
    grad.addColorStop(1, 'rgba(0, 128, 255, 0.35)');
    ctx.globalCompositeOperation = 'color';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Night Vision green tint
  if (effects.nightVision) {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
    ctx.globalCompositeOperation = 'screen';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Light Leak diagonal flare
  if (effects.lightLeak && effects.lightLeak > 0) {
    ctx.save();
    const pulse = 0.65 + Math.sin(currentTime * 2.5) * 0.35;
    const alpha = (effects.lightLeak / 100) * 0.55 * pulse;
    const leakGrad = ctx.createRadialGradient(width * 0.12, height * 0.18, 10, width * 0.22, height * 0.28, width * 0.65);
    leakGrad.addColorStop(0, `rgba(251, 146, 60, ${alpha})`);
    leakGrad.addColorStop(0.5, `rgba(244, 63, 94, ${alpha * 0.6})`);
    leakGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = leakGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Halftone Comic Dot Grid
  if (effects.halftone && effects.halftone > 0) {
    ctx.save();
    const spacing = Math.max(8, 22 - Math.round((effects.halftone / 100) * 12));
    ctx.fillStyle = `rgba(0, 0, 0, ${(effects.halftone / 100) * 0.32})`;
    for (let y = 0; y < height; y += spacing) {
      for (let x = 0; x < width; x += spacing) {
        ctx.beginPath();
        ctx.arc(x, y, spacing * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Anime Radial Speed Lines
  if (effects.speedLines) {
    ctx.save();
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.hypot(cx, cy);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + (Math.floor(currentTime * 10) % 5) * 0.04;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * maxR * 0.55, cy + Math.sin(ang) * maxR * 0.55);
      ctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Dynamic Raindrops overlay
  if (effects.raindrops) {
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 28; i++) {
      const rx = ((i * 89 + Math.floor(currentTime * 120)) % Math.max(100, width));
      const ry = ((i * 53 + currentTime * 340) % Math.max(100, height));
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 16);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bokeh Light Orbs
  if (effects.bokehParticles) {
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const bx = ((i * 113 + Math.sin(currentTime + i) * 35) % width + width) % width;
      const by = ((i * 71 + Math.cos(currentTime * 0.8 + i) * 28) % height + height) % height;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.16)' : 'rgba(56, 189, 248, 0.16)';
      ctx.beginPath();
      ctx.arc(bx, by, 12 + (i % 4) * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Fisheye barrel edge ring
  if (effects.fisheye) {
    ctx.save();
    const r = Math.max(width, height) * 0.56;
    const fg = ctx.createRadialGradient(width / 2, height / 2, r * 0.55, width / 2, height / 2, r);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(1, 'rgba(0,0,0,0.68)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 12fps Stop-Motion Stutter accent bar
  if (effects.posterize12fps && Math.floor(currentTime * 12) % 3 === 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // VHS Tracking Tear Bands
  if (effects.vhsTracking) {
    ctx.save();
    const bandY = ((currentTime * 120) % Math.max(height, 100));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, bandY, width, 6);
    ctx.fillStyle = 'rgba(0, 255, 255, 0.1)';
    ctx.fillRect(0, (bandY + 14) % height, width, 2);
    ctx.restore();
  }

  // Vignette
  if (effects.vignette > 0) {
    ctx.save();
    const maxRadius = Math.sqrt(width * width + height * height) / 2;
    const vigGrad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      maxRadius * 0.4,
      width / 2,
      height / 2,
      maxRadius
    );
    vigGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vigGrad.addColorStop(1, `rgba(0, 0, 0, ${(effects.vignette / 100) * 0.85})`);
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Scanlines (Retro CRT)
  if (effects.scanlines) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let y = 0; y < height; y += 4) {
      ctx.fillRect(0, y, width, 1.5);
    }
    ctx.restore();
  }

  // Film Grain (Cached)
  if (effects.filmGrain > 0) {
    const grainCanvas = getGrainPatternCanvas(effects.filmGrain);
    if (grainCanvas) {
      ctx.save();
      const pattern = ctx.createPattern(grainCanvas, 'repeat');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }
  }

  // 2.39:1 Cinema Letterbox Bars
  if (effects.letterboxBars) {
    ctx.save();
    const barH = Math.round(height * 0.115);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
    ctx.restore();
  }
}

export function captureFrameSnapshot(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/png');
}

/**
 * High-performance Video and Animated GIF Export engine with synchronized Web Audio,
 * multi-track AudioLayer mixing, PiP VideoLayer rendering, and EQ.
 */
export async function exportVideoWithEdits({
  video,
  zones = [],
  crop,
  filters,
  settings,
  effects,
  background,
  texts = [],
  subtitles = [],
  subtitleStyle,
  stickers = [],
  videoLayers = [],
  audioLayers = [],
  audio,
  config,
  onProgress,
  isCancelledRef,
}: {
  video: HTMLVideoElement;
  zones?: WatermarkZone[];
  crop: CropRegion;
  filters: VideoFilters;
  settings: VideoSettings;
  effects?: VisualEffects;
  background?: CanvasBackground;
  texts?: TextOverlayItem[];
  subtitles?: SubtitleCue[];
  subtitleStyle?: SubtitleStyle;
  stickers?: StickerOverlayItem[];
  videoLayers?: VideoLayerItem[];
  audioLayers?: AudioLayerItem[];
  audio?: AudioSettings;
  config: ExportConfig;
  onProgress: (p: ExportProgress) => void;
  isCancelledRef: { current: boolean };
}): Promise<{ blob: Blob; filename: string; url: string }> {
  // Preload custom watermark and sticker images
  const loadedImages = new Map<string, HTMLImageElement>();
  const imageUrls = [
    ...zones.map((z) => z.imageSrc).filter((u): u is string => !!u),
    ...stickers
      .map((s) => s.content)
      .filter((u) => u.startsWith('http') || u.startsWith('data:image')),
  ];

  for (const src of imageUrls) {
    if (!loadedImages.has(src)) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = src;
      await new Promise((r) => {
        img.onload = r;
        img.onerror = r;
      });
      loadedImages.set(src, img);
    }
  }

  // Calculate target resolution
  let targetWidth = video.videoWidth;
  let targetHeight = video.videoHeight;

  if (crop.enabled) {
    targetWidth = Math.round((crop.width / 100) * targetWidth);
    targetHeight = Math.round((crop.height / 100) * targetHeight);
  }

  if ((settings.rotation % 180) !== 0) {
    const tmp = targetWidth;
    targetWidth = targetHeight;
    targetHeight = tmp;
  }

  if (config.profile === 'tiktok_reels' || config.profile === 'youtube_shorts') {
    targetWidth = 1080;
    targetHeight = 1920;
  } else if (config.profile === 'youtube_landscape') {
    targetWidth = 1920;
    targetHeight = 1080;
  } else if (config.profile === 'instagram_square') {
    targetWidth = 1080;
    targetHeight = 1080;
  } else if (config.resolution === '4k') {
    const scale = 3840 / Math.max(targetWidth, targetHeight);
    targetWidth = Math.round(targetWidth * scale);
    targetHeight = Math.round(targetHeight * scale);
  } else if (config.resolution === '2k') {
    const scale = 2560 / Math.max(targetWidth, targetHeight);
    targetWidth = Math.round(targetWidth * scale);
    targetHeight = Math.round(targetHeight * scale);
  } else if (config.resolution === '720p') {
    const scale = 1280 / Math.max(targetWidth, targetHeight);
    targetWidth = Math.round(targetWidth * scale);
    targetHeight = Math.round(targetHeight * scale);
  } else if (config.resolution === '480p') {
    const scale = 854 / Math.max(targetWidth, targetHeight);
    targetWidth = Math.round(targetWidth * scale);
    targetHeight = Math.round(targetHeight * scale);
  }

  const trimStart = Math.max(0, settings.trimStart || 0);
  const trimEnd = settings.trimEnd > trimStart ? settings.trimEnd : video.duration;
  const exportDuration = Math.max(0.5, trimEnd - trimStart);

  const originalTime = video.currentTime;
  const originalPaused = video.paused;
  const originalPlaybackRate = video.playbackRate;

  // =====================================
  // ANIMATED GIF EXPORT BRANCH (256-Color LZW)
  // =====================================
  if (config.format === 'gif') {
    const gifMaxWidth = Math.min(480, targetWidth);
    const gifScale = gifMaxWidth / Math.max(1, targetWidth);
    const gifW = Math.max(64, Math.round(targetWidth * gifScale));
    const gifH = Math.max(64, Math.round(targetHeight * gifScale));
    const gifFps = config.gifFps || 12;
    const totalFrames = Math.max(2, Math.min(180, Math.round(exportDuration * gifFps)));

    const gifCanvas = document.createElement('canvas');
    gifCanvas.width = gifW;
    gifCanvas.height = gifH;
    const gCtx = gifCanvas.getContext('2d', { willReadFrequently: true })!;

    video.pause();
    const frames: ImageData[] = [];
    const startEpoch = performance.now();

    for (let i = 0; i < totalFrames; i++) {
      if (isCancelledRef.current) {
        video.currentTime = originalTime;
        throw new Error('Export cancelled');
      }

      const t = trimStart + (i / totalFrames) * exportDuration;
      video.currentTime = t;
      await new Promise<void>((r) => {
        video.addEventListener('seeked', () => r(), { once: true });
        setTimeout(r, 250);
      });

      const loadedVids = videoLayerPool.sync({ layers: videoLayers, currentTime: t, isPlaying: false });
      renderFrameToCanvas({
        video,
        canvas: gifCanvas,
        zones,
        crop,
        filters,
        settings,
        effects,
        background,
        texts,
        subtitles,
        subtitleStyle,
        stickers,
        videoLayers,
        currentTime: t,
        loadedImages,
        loadedVideos: loadedVids,
      });

      frames.push(gCtx.getImageData(0, 0, gifW, gifH));
      const pct = Math.min(92, Math.round(((i + 1) / totalFrames) * 90));
      const spent = (performance.now() - startEpoch) / 1000;
      const eta = Math.max(0, Math.round((spent / Math.max(0.01, pct / 100)) - spent));
      onProgress({
        isExporting: true,
        progress: pct,
        etaSeconds: eta,
        currentFrame: i + 1,
        totalFrames,
      });
    }

    onProgress({
      isExporting: true,
      progress: 96,
      etaSeconds: 1,
      currentFrame: totalFrames,
      totalFrames,
    });

    const gifBlob = encodeCanvasFramesToGif(frames, gifW, gifH, Math.round(100 / gifFps));
    const filename = `vanishcut_loop_${Date.now()}.gif`;
    const downloadUrl = URL.createObjectURL(gifBlob);

    video.currentTime = originalTime;
    onProgress({
      isExporting: false,
      progress: 100,
      etaSeconds: 0,
      currentFrame: totalFrames,
      totalFrames,
      downloadUrl,
      downloadFilename: filename,
      fileSizeBytes: gifBlob.size,
    });

    return { blob: gifBlob, filename, url: downloadUrl };
  }

  // =====================================
  // MP4 / WEBM HARDWARE VIDEO EXPORT
  // =====================================
  targetWidth = targetWidth % 2 === 0 ? targetWidth : targetWidth + 1;
  targetHeight = targetHeight % 2 === 0 ? targetHeight : targetHeight + 1;

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = targetWidth;
  exportCanvas.height = targetHeight;

  const fps = config.fps || 30;
  const canvasStream = exportCanvas.captureStream(fps);

  let audioContext: AudioContext | null = null;
  let audioCleanup: (() => void) | null = null;

  const userVolume = (audio?.volume ?? 1) * settings.volume;
  const isMuted = audio?.isMuted || settings.isMuted || config.removeAudio;

  if (!isMuted && (userVolume > 0 || audioLayers.length > 0)) {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioContext = new AudioCtx();
      const audioDest = audioContext.createMediaStreamDestination();

      const graph = multiTrackAudio.buildExportAudioGraph(
        audioContext,
        video,
        audioDest,
        audio,
        audioLayers,
        trimStart,
        trimEnd
      );
      audioCleanup = graph.cleanup;

      audioDest.stream.getAudioTracks().forEach((track) => {
        canvasStream.addTrack(track);
      });
    } catch (e) {
      console.warn('Audio capture warning:', e);
    }
  }

  const supportedMimes = [
    'video/mp4;codecs=avc1',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  let selectedMime = '';
  if (config.format === 'mp4') {
    selectedMime = supportedMimes.find((m) => m.includes('mp4') && MediaRecorder.isTypeSupported(m)) || '';
  }
  if (!selectedMime) {
    selectedMime = supportedMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  }

  let videoBitsPerSecond = 5_000_000;
  if (config.targetSizeMb && config.targetSizeMb > 0) {
    videoBitsPerSecond = estimateTwoPassTargetBitrateBps(exportDuration, config.targetSizeMb);
  } else {
    if (config.quality === 'ultra') videoBitsPerSecond = 14_000_000;
    if (config.quality === 'high') videoBitsPerSecond = 8_000_000;
    if (config.quality === 'low') videoBitsPerSecond = 2_000_000;
  }

  const recorder = new MediaRecorder(canvasStream, {
    mimeType: selectedMime,
    videoBitsPerSecond,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const recordingPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      const extType = selectedMime.includes('mp4') ? 'video/mp4' : 'video/webm';
      resolve(new Blob(chunks, { type: extType }));
    };
    recorder.onerror = (e) => reject(e);
  });

  video.pause();
  video.currentTime = trimStart;
  const pitchFactor =
    audio?.pitchSemitones && !audio?.preservePitchTimeStretch
      ? semitonesToPlaybackRatio(audio.pitchSemitones)
      : 1.0;
  video.playbackRate = Math.max(0.25, Math.min(4, (settings.playbackRate || 1.0) * pitchFactor));

  await new Promise<void>((resolve) => {
    const handleSeeked = () => {
      video.removeEventListener('seeked', handleSeeked);
      resolve();
    };
    video.addEventListener('seeked', handleSeeked, { once: true });
    setTimeout(resolve, 300);
  });

  recorder.start();
  const startTimeEpoch = performance.now();
  let animationId = 0;

  await new Promise<void>((resolve, reject) => {
    const renderLoop = () => {
      if (isCancelledRef.current) {
        recorder.stop();
        cancelAnimationFrame(animationId);
        reject(new Error('Export cancelled'));
        return;
      }

      const elapsed = video.currentTime - trimStart;
      const progressPercent = Math.min(99, Math.max(1, Math.round((elapsed / exportDuration) * 100)));

      const timeSpentSec = (performance.now() - startTimeEpoch) / 1000;
      const totalEstimatedSec = timeSpentSec / (progressPercent / 100);
      const etaSeconds = Math.max(0, Math.round(totalEstimatedSec - timeSpentSec));

      onProgress({
        isExporting: true,
        progress: progressPercent,
        etaSeconds,
        currentFrame: Math.round(elapsed * fps),
        totalFrames: Math.round(exportDuration * fps),
      });

      const syncedVideos = videoLayerPool.sync({
        layers: videoLayers,
        currentTime: video.currentTime,
        isPlaying: true,
      });

      renderFrameToCanvas({
        video,
        canvas: exportCanvas,
        zones,
        crop,
        filters,
        settings,
        effects,
        background,
        texts,
        subtitles,
        subtitleStyle,
        stickers,
        videoLayers,
        currentTime: video.currentTime,
        loadedImages,
        loadedVideos: syncedVideos,
      });

      if (video.currentTime >= trimEnd || video.ended) {
        recorder.stop();
        resolve();
      } else {
        animationId = requestAnimationFrame(renderLoop);
      }
    };

    video.play().then(() => {
      animationId = requestAnimationFrame(renderLoop);
    }).catch(reject);
  });

  const finalBlob = await recordingPromise;

  if (audioCleanup) audioCleanup();
  if (audioContext && audioContext.state !== 'closed') {
    audioContext.close().catch(() => {});
  }

  video.pause();
  video.playbackRate = originalPlaybackRate;
  video.currentTime = originalTime;
  if (!originalPaused) {
    video.play().catch(() => {});
  }

  const isMp4 = selectedMime.includes('mp4');
  const filename = `vanishcut_master_${Date.now()}.${isMp4 ? 'mp4' : 'webm'}`;
  const downloadUrl = URL.createObjectURL(finalBlob);

  onProgress({
    isExporting: false,
    progress: 100,
    etaSeconds: 0,
    currentFrame: Math.round(exportDuration * fps),
    totalFrames: Math.round(exportDuration * fps),
    downloadUrl,
    downloadFilename: filename,
    fileSizeBytes: finalBlob.size,
  });

  return {
    blob: finalBlob,
    filename,
    url: downloadUrl,
  };
}
