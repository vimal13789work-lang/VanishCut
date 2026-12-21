import {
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
  VideoSettings,
  VisualEffects,
  WatermarkZone,
  VideoLayerItem,
} from '../types/editor';

/**
 * Builds CSS filter string for canvas 2D context.
 */
export function buildCanvasFilterString(filters: VideoFilters): string {
  const parts: string[] = [];

  let b = filters.brightness;
  let c = filters.contrast;
  let s = filters.saturation;
  let sep = filters.sepia;
  let h = filters.hueRotate;
  let bl = filters.blur;

  // Presets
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

  // Temperature (cool/warm) & Tint adjustments
  if (filters.temperature !== 0) {
    if (filters.temperature > 0) {
      sep = Math.min(100, sep + filters.temperature * 0.5);
    } else {
      h = (h + 180 + filters.temperature) % 360;
    }
  }

  if (b !== 100) parts.push(`brightness(${b}%)`);
  if (c !== 100) parts.push(`contrast(${c}%)`);
  if (s !== 100) parts.push(`saturate(${s}%)`);
  if (sep > 0) parts.push(`sepia(${sep}%)`);
  if (h > 0) parts.push(`hue-rotate(${h}deg)`);
  if (bl > 0) parts.push(`blur(${bl}px)`);

  return parts.length > 0 ? parts.join(' ') : 'none';
}

/**
 * Calculates dynamic keyframe position for watermarks that jump or move over time.
 */
function getInterpolatedZoneCoords(zone: WatermarkZone, currentTime: number): { x: number; y: number } {
  if (!zone.keyframes || zone.keyframes.length === 0) {
    return { x: zone.x, y: zone.y };
  }

  const kfs = [...zone.keyframes].sort((a, b) => a.time - b.time);
  if (currentTime <= kfs[0].time) {
    return { x: kfs[0].x, y: kfs[0].y };
  }
  if (currentTime >= kfs[kfs.length - 1].time) {
    return { x: kfs[kfs.length - 1].x, y: kfs[kfs.length - 1].y };
  }

  // Find surrounding keyframes
  for (let i = 0; i < kfs.length - 1; i++) {
    const k1 = kfs[i];
    const k2 = kfs[i + 1];
    if (currentTime >= k1.time && currentTime <= k2.time) {
      const t = (currentTime - k1.time) / (k2.time - k1.time);
      return {
        x: k1.x + (k2.x - k1.x) * t,
        y: k1.y + (k2.y - k1.y) * t,
      };
    }
  }

  return { x: zone.x, y: zone.y };
}

/**
 * Master frame rendering function drawing video, background, watermark covers,
 * texts, subtitles, stickers, and visual FX.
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
}) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !video.videoWidth || !video.videoHeight) return;

  const vw = video.videoWidth;
  const vh = video.videoHeight;

  // Calculate crop source
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (crop.enabled) {
    sx = (crop.x / 100) * vw;
    sy = (crop.y / 100) * vh;
    sw = (crop.width / 100) * vw;
    sh = (crop.height / 100) * vh;

    // Apply zoom / pan if specified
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
  const outputW = isRotated90 ? sh : sw;
  const outputH = isRotated90 ? sw : sh;

  if (canvas.width !== Math.round(outputW) || canvas.height !== Math.round(outputH)) {
    canvas.width = Math.round(outputW);
    canvas.height = Math.round(outputH);
  }

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 1. Draw Canvas Background (if blurred mirror video or gradient requested)
  if (background.type === 'blur_video') {
    ctx.save();
    ctx.filter = `blur(${background.blurAmount || 20}px) brightness(60%)`;
    ctx.drawImage(video, -20, -20, canvas.width + 40, canvas.height + 40);
    ctx.restore();
  } else if (background.type === 'solid') {
    ctx.fillStyle = background.color || '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // 2. Main Video Layer with Transform (rotation, flip, filters)
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);

  if (settings.rotation !== 0) {
    ctx.rotate((settings.rotation * Math.PI) / 180);
  }
  const scaleX = settings.flipHorizontal ? -1 : 1;
  const scaleY = settings.flipVertical ? -1 : 1;
  ctx.scale(scaleX, scaleY);

  ctx.filter = buildCanvasFilterString(filters);

  const drawW = isRotated90 ? canvas.height : canvas.width;
  const drawH = isRotated90 ? canvas.width : canvas.height;
  ctx.drawImage(video, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);

  ctx.filter = 'none';
  ctx.restore();

  // 3. Render Watermark Covers (Inpaint, Blur, Mosaic, Solid, Text, Sticker, Image)
  for (const zone of zones) {
    if (!zone.isActive) continue;
    if (currentTime < zone.startTime || currentTime > zone.endTime) continue;

    const coords = getInterpolatedZoneCoords(zone, currentTime);
    const zx = (coords.x / 100) * canvas.width;
    const zy = (coords.y / 100) * canvas.height;
    const zw = (zone.width / 100) * canvas.width;
    const zh = (zone.height / 100) * canvas.height;

    if (zw <= 0 || zh <= 0) continue;

    renderWatermarkCover(ctx, zone, zx, zy, zw, zh, canvas, loadedImages);
  }

  // 3.5 Render Picture-in-Picture (PiP) & Video Overlay Layers
  for (const vLayer of videoLayers) {
    if (!vLayer.isActive) continue;
    if (currentTime < vLayer.startTime || currentTime > vLayer.endTime) continue;

    const lx = (vLayer.x / 100) * canvas.width;
    const ly = (vLayer.y / 100) * canvas.height;
    const lw = (vLayer.width / 100) * canvas.width;
    const lh = (vLayer.height / 100) * canvas.height;
    if (lw <= 0 || lh <= 0) continue;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, vLayer.opacity ?? 1));
    if (vLayer.blendMode && vLayer.blendMode !== 'normal') {
      ctx.globalCompositeOperation = vLayer.blendMode;
    }

    // Clip with rounded corners
    ctx.beginPath();
    const r = Math.min(lw / 2, lh / 2, vLayer.borderRadius || 0);
    if (r > 0) {
      ctx.roundRect(lx, ly, lw, lh, r);
    } else {
      ctx.rect(lx, ly, lw, lh);
    }
    ctx.clip();

    // Draw video element or cached image
    const vEl = loadedVideos?.get(vLayer.id) || loadedImages?.get(vLayer.url);
    if (vEl) {
      ctx.drawImage(vEl, lx, ly, lw, lh);
    } else {
      // High-tech overlay placeholder
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(lx, ly, lw, lh);
      ctx.fillStyle = '#a5b4fc';
      ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(vLayer.name || 'PiP Video Layer', lx + lw / 2, ly + lh / 2);
    }

    ctx.restore();

    // Draw border stroke
    if (vLayer.borderWidth && vLayer.borderWidth > 0) {
      ctx.save();
      ctx.beginPath();
      const strokeR = Math.min(lw / 2, lh / 2, vLayer.borderRadius || 0);
      if (strokeR > 0) {
        ctx.roundRect(lx, ly, lw, lh, strokeR);
      } else {
        ctx.rect(lx, ly, lw, lh);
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

  // 5. Render Active Subtitle Cue
  if (subtitleStyle.enabled && subtitles.length > 0) {
    const activeCue = subtitles.find(
      (c) => currentTime >= c.startTime && currentTime <= c.endTime
    );
    if (activeCue) {
      renderSubtitleCue(ctx, activeCue, subtitleStyle, canvas.width, canvas.height);
    }
  }

  // 6. Render Sticker & Badge Overlays
  for (const sticker of stickers) {
    if (!sticker.isActive) continue;
    if (currentTime < sticker.startTime || currentTime > sticker.endTime) continue;

    renderStickerOverlay(ctx, sticker, canvas.width, canvas.height, loadedImages);
  }

  // 7. Render Visual Effects (FX: Vignette, Film Grain, Scanlines, Chromatic Aberration, Bloom)
  renderVisualFX(ctx, effects, canvas.width, canvas.height);

  ctx.restore();
}

/**
 * Clips context to the zone's chosen shape: rect, circle, or pill.
 */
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

/**
 * Renders an individual watermark removal or cover zone.
 */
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

  switch (zone.type) {
    case 'blur': {
      const blurPx = Math.max(4, zone.blurStrength || 20);

      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = Math.ceil(w);
      sliceCanvas.height = Math.ceil(h);
      const sCtx = sliceCanvas.getContext('2d');
      if (sCtx) {
        sCtx.drawImage(canvas, x, y, w, h, 0, 0, w, h);
      }

      ctx.save();
      clipZoneShape(ctx, shape, x, y, w, h, 8);

      ctx.filter = `blur(${blurPx}px)`;
      const bleed = blurPx * 1.5;
      ctx.drawImage(sliceCanvas, x - bleed, y - bleed, w + bleed * 2, h + bleed * 2);
      ctx.restore();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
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
        clipZoneShape(ctx, shape, x, y, w, h, 8);

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(miniCanvas, 0, 0, cols, rows, x, y, w, h);
        ctx.restore();
      }
      break;
    }

    case 'inpaint': {
      // Smart Inpaint / Clone Stamp
      ctx.save();
      clipZoneShape(ctx, shape, x, y, w, h, 8);

      const dir = zone.inpaintDirection || 'auto';

      if (dir === 'bilateral') {
        // Bilateral: Sample both left and right and blend them across
        const sampleW = Math.min(w * 0.8, x);
        const rightAvailable = canvas.width - (x + w);
        const sampleRightW = Math.min(w * 0.8, rightAvailable);

        ctx.filter = 'blur(6px)';
        // Draw left sample
        if (sampleW > 0) {
          ctx.drawImage(canvas, x - sampleW, y, sampleW, h, x - 2, y - 2, w / 2 + 4, h + 4);
        }
        // Draw right sample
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

        ctx.filter = 'blur(6px)';
        ctx.drawImage(canvas, sampleX, sampleY, sampleW, sampleH, x - 4, y - 4, w + 8, h + 8);
        ctx.filter = 'none';
      }

      // Feathering edge blend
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

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();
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
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;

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

/**
 * Renders rich text overlay with animations, neon glow, and outlines.
 */
function renderTextOverlay(
  ctx: CanvasRenderingContext2D,
  item: TextOverlayItem,
  canvasW: number,
  canvasH: number,
  currentTime: number
) {
  ctx.save();

  let tx = (item.x / 100) * canvasW;
  let ty = (item.y / 100) * canvasH;

  // Handle Text Animations
  let currentText = item.text;
  let scale = 1.0;
  let alpha = 1.0;

  const elapsed = currentTime - item.startTime;

  if (item.animation === 'typewriter') {
    const charsPerSec = 14;
    const count = Math.min(item.text.length, Math.floor(elapsed * charsPerSec));
    currentText = item.text.substring(0, count);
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
  if (scale !== 1.0) {
    ctx.scale(scale, scale);
  }

  const fSize = Math.max(12, (item.fontSize / 100) * canvasH);
  ctx.font = `${item.fontStyle || 'normal'} ${item.fontWeight || '700'} ${fSize}px ${item.fontFamily || '"Plus Jakarta Sans", sans-serif'}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Background pill / box if styled
  if (item.backgroundColor && item.backgroundColor !== 'transparent') {
    const metrics = ctx.measureText(currentText);
    const boxW = metrics.width + 24;
    const boxH = fSize * 1.5;
    ctx.fillStyle = item.backgroundColor;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, item.backgroundRadius || 8);
    ctx.fill();
  }

  // Neon Glow or Drop Shadow
  if (item.glowColor) {
    ctx.shadowColor = item.glowColor;
    ctx.shadowBlur = item.glowBlur || 14;
  } else if (item.shadowColor) {
    ctx.shadowColor = item.shadowColor;
    ctx.shadowBlur = item.shadowBlur || 8;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;
  }

  // Stroke Outline
  if (item.strokeWidth && item.strokeWidth > 0 && item.strokeColor) {
    ctx.strokeStyle = item.strokeColor;
    ctx.lineWidth = item.strokeWidth;
    ctx.lineJoin = 'round';
    ctx.strokeText(currentText, 0, 0);
  }

  // Text Fill
  ctx.fillStyle = item.color || '#ffffff';
  ctx.fillText(currentText, 0, 0);

  ctx.restore();
}

/**
 * Renders active subtitle cue with aesthetic preset styles (MrBeast, Cinema, Karaoke).
 */
function renderSubtitleCue(
  ctx: CanvasRenderingContext2D,
  cue: SubtitleCue,
  style: SubtitleStyle,
  canvasW: number,
  canvasH: number
) {
  ctx.save();

  const fontSize = (style.fontSize / 100) * canvasH;
  ctx.font = `800 ${fontSize}px ${style.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let yPos = canvasH * 0.88;
  if (style.position === 'top') yPos = canvasH * 0.12;
  if (style.position === 'middle') yPos = canvasH * 0.5;

  const metrics = ctx.measureText(cue.text);
  const textW = metrics.width;
  const paddingX = 18;
  const paddingY = 10;

  if (style.stylePreset === 'mrbeast') {
    // Bold uppercase yellow with thick black outline
    ctx.fillStyle = '#ffde00';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = Math.max(4, fontSize * 0.22);
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 2;

    ctx.strokeText(cue.text.toUpperCase(), canvasW / 2, yPos);
    ctx.fillText(cue.text.toUpperCase(), canvasW / 2, yPos);
  } else if (style.stylePreset === 'clean') {
    // Dark rounded capsule backdrop
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.beginPath();
    ctx.roundRect(
      canvasW / 2 - textW / 2 - paddingX,
      yPos - fontSize / 2 - paddingY,
      textW + paddingX * 2,
      fontSize + paddingY * 2,
      999
    );
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillText(cue.text, canvasW / 2, yPos);
  } else {
    // Classic cinema serif with shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = style.color || '#ffffff';
    ctx.fillText(cue.text, canvasW / 2, yPos);
  }

  ctx.restore();
}

/**
 * Renders sticker badges (Verified check, social logos, emojis).
 */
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
  ctx.globalAlpha = sticker.opacity ?? 1;

  if (sticker.category === 'verified') {
    // TikTok / Twitter blue verified check badge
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
  } else if (sticker.category === 'social' && sticker.content.startsWith('http')) {
    // Custom transparent PNG logo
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
    // Emoji or badge symbol
    const fontSize = Math.min(sw, sh);
    ctx.font = `${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 6;
    ctx.fillText(sticker.content, 0, 0);
  }

  ctx.restore();
}

/**
 * Renders Visual Effects: Vignette, Film Grain, Scanlines, Bloom.
 */
function renderVisualFX(
  ctx: CanvasRenderingContext2D,
  effects: VisualEffects,
  width: number,
  height: number
) {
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
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let y = 0; y < height; y += 4) {
      ctx.fillRect(0, y, width, 1.5);
    }
    ctx.restore();
  }

  // Film Grain
  if (effects.filmGrain > 0) {
    ctx.save();
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = 128;
    grainCanvas.height = 128;
    const gCtx = grainCanvas.getContext('2d');
    if (gCtx) {
      const imgData = gCtx.createImageData(128, 128);
      const data = imgData.data;
      const intensity = (effects.filmGrain / 100) * 80;
      for (let i = 0; i < data.length; i += 4) {
        const val = Math.random() * intensity;
        data[i] = val;
        data[i + 1] = val;
        data[i + 2] = val;
        data[i + 3] = Math.random() * intensity * 0.8;
      }
      gCtx.putImageData(imgData, 0, 0);

      const pattern = ctx.createPattern(grainCanvas, 'repeat');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
      }
    }
    ctx.restore();
  }
}

/**
 * 1-Click Native High-Res Frame Snapshot grabber.
 */
export function captureFrameSnapshot(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/png');
}

/**
 * High-performance Video and GIF Export engine with synchronized Web Audio and EQ.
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
  audio?: AudioSettings;
  config: ExportConfig;
  onProgress: (p: ExportProgress) => void;
  isCancelledRef: { current: boolean };
}): Promise<{ blob: Blob; filename: string; url: string }> {
  // Preload any custom watermark images
  const loadedImages = new Map<string, HTMLImageElement>();
  for (const zone of zones) {
    if (zone.imageSrc && !loadedImages.has(zone.imageSrc)) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = zone.imageSrc;
      await new Promise((r) => {
        img.onload = r;
        img.onerror = r;
      });
      loadedImages.set(zone.imageSrc, img);
    }
  }

  // Calculate resolution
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

  // Profile presets
  if (config.profile === 'tiktok_reels') {
    targetWidth = 1080;
    targetHeight = 1920;
  } else if (config.profile === 'youtube_landscape') {
    targetWidth = 1920;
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

  targetWidth = targetWidth % 2 === 0 ? targetWidth : targetWidth + 1;
  targetHeight = targetHeight % 2 === 0 ? targetHeight : targetHeight + 1;

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = targetWidth;
  exportCanvas.height = targetHeight;

  const trimStart = Math.max(0, settings.trimStart || 0);
  const trimEnd = settings.trimEnd > trimStart ? settings.trimEnd : video.duration;
  const exportDuration = Math.max(0.5, trimEnd - trimStart);
  const fps = config.fps || 30;

  const canvasStream = exportCanvas.captureStream(fps);

  // Audio setup with EQ & Volume Boost
  let audioContext: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  let sourceNode: MediaElementAudioSourceNode | null = null;

  const userVolume = (audio?.volume ?? 1) * settings.volume;
  const isMuted = audio?.isMuted || settings.isMuted || config.removeAudio;

  if (!isMuted && userVolume > 0) {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioContext = new AudioCtx();
      audioDest = audioContext.createMediaStreamDestination();

      const videoElAny = video as unknown as { __audioSource?: MediaElementAudioSourceNode };
      if (!videoElAny.__audioSource) {
        sourceNode = audioContext.createMediaElementSource(video);
        videoElAny.__audioSource = sourceNode;
      } else {
        sourceNode = videoElAny.__audioSource;
      }

      // Gain Booster
      const gainNode = audioContext.createGain();
      gainNode.gain.value = userVolume;

      // Equalizer Filter
      const biquad = audioContext.createBiquadFilter();
      if (audio?.eqPreset === 'bass_boost') {
        biquad.type = 'lowshelf';
        biquad.frequency.value = 200;
        biquad.gain.value = 8;
      } else if (audio?.eqPreset === 'vocal_boost') {
        biquad.type = 'peaking';
        biquad.frequency.value = 2500;
        biquad.gain.value = 6;
      } else if (audio?.eqPreset === 'treble_boost') {
        biquad.type = 'highshelf';
        biquad.frequency.value = 6000;
        biquad.gain.value = 7;
      } else if (audio?.eqPreset === 'lofi_radio') {
        biquad.type = 'bandpass';
        biquad.frequency.value = 1500;
        biquad.Q.value = 1.2;
      } else {
        biquad.type = 'allpass';
      }

      sourceNode.connect(biquad);
      biquad.connect(gainNode);
      gainNode.connect(audioDest);
      gainNode.connect(audioContext.destination);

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
  if (config.quality === 'ultra') videoBitsPerSecond = 14_000_000;
  if (config.quality === 'high') videoBitsPerSecond = 8_000_000;
  if (config.quality === 'low') videoBitsPerSecond = 2_000_000;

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
      const outputBlob = new Blob(chunks, { type: extType });
      resolve(outputBlob);
    };
    recorder.onerror = (e) => reject(e);
  });

  const originalTime = video.currentTime;
  const originalPaused = video.paused;
  const originalPlaybackRate = video.playbackRate;

  video.pause();
  video.currentTime = trimStart;
  video.playbackRate = 1.0;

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
