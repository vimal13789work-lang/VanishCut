import {
  AudioLayerItem,
  AudioSettings,
  CanvasBackground,
  CropRegion,
  ExportConfig,
  ExportProgress,
  FilterPreset,
  StickerOverlayItem,
  SubtitleCue,
  SubtitleStyle,
  TextOverlayItem,
  TimelineMarker,
  VideoFilters,
  VideoLayerItem,
  VideoSettings,
  VisualEffects,
  WatermarkZone,
} from '../types/editor';
import { PREDEFINED_MACROS } from './predefinedMacros';
import { exportVideoWithEdits } from './videoEngine';

/**
 * Canonical serializable pipeline document for VanishCut Pro.
 * Both the React UI and future automated batch/random modifiers operate on this single schema.
 */
export interface EditorPipelineState {
  zones: WatermarkZone[];
  crop: CropRegion;
  filters: VideoFilters;
  effects: VisualEffects;
  background: CanvasBackground;
  settings: VideoSettings;
  audio: AudioSettings;
  texts: TextOverlayItem[];
  subtitles: SubtitleCue[];
  subtitleStyle: SubtitleStyle;
  stickers: StickerOverlayItem[];
  videoLayers: VideoLayerItem[];
  audioLayers: AudioLayerItem[];
  markers: TimelineMarker[];
  exportConfig: ExportConfig;
}

export interface AutomationExecutionContext {
  duration: number;
  videoWidth: number;
  videoHeight: number;
  currentTime?: number;
  primaryVideoUrl?: string;
  defaultHandle?: string;
}

export type EditorOperation =
  | { type: 'add_watermark'; params: Partial<WatermarkZone> & { type?: WatermarkZone['type'] } }
  | { type: 'update_watermark'; id: string; params: Partial<WatermarkZone> }
  | { type: 'clear_watermarks' }
  | { type: 'set_crop'; params: Partial<CropRegion> }
  | { type: 'set_background'; params: Partial<CanvasBackground> }
  | { type: 'set_filter'; params: Partial<VideoFilters> }
  | { type: 'set_effects'; params: Partial<VisualEffects> }
  | { type: 'set_audio'; params: Partial<AudioSettings> }
  | { type: 'set_transform'; params: Partial<VideoSettings> }
  | { type: 'add_text'; params: Partial<TextOverlayItem> & { text: string } }
  | { type: 'add_subtitle'; params: Partial<SubtitleCue> & { text: string } }
  | { type: 'set_subtitle_style'; params: Partial<SubtitleStyle> }
  | { type: 'shift_subtitles'; deltaSeconds: number }
  | { type: 'add_sticker'; params: Partial<StickerOverlayItem> & { content: string } }
  | { type: 'add_video_layer'; params: Partial<VideoLayerItem> & { url: string } }
  | { type: 'add_audio_layer'; params: Partial<AudioLayerItem> }
  | { type: 'add_marker'; params?: Partial<TimelineMarker> }
  | { type: 'apply_macro'; macroId: string }
  | { type: 'set_export_config'; params: Partial<ExportConfig> }
  | { type: 'reset_editor' };

export type EditorOperationType = EditorOperation['type'];

function clamp(val: number, min: number, max: number): number {
  if (typeof val !== 'number' || !isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function createDefaultEditorState(
  duration = 10,
  overrides?: Partial<EditorPipelineState>
): EditorPipelineState {
  const safeDuration = Math.max(0.5, isFinite(duration) ? duration : 10);

  const base: EditorPipelineState = {
    zones: [],
    crop: {
      enabled: false,
      aspectRatio: 'original',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      zoom: 1,
      panX: 0,
      panY: 0,
    },
    filters: {
      preset: 'normal',
      brightness: 100,
      contrast: 100,
      saturation: 100,
      sepia: 0,
      hueRotate: 0,
      blur: 0,
      temperature: 0,
      tint: 0,
      vibrance: 0,
      exposure: 0,
      fade: 0,
      sharpen: 0,
    },
    effects: {
      vignette: 0,
      filmGrain: 0,
      chromaticAberration: 0,
      scanlines: false,
      bloom: 0,
      invert: false,
      vhsTracking: false,
      halftone: 0,
      sketch: false,
      thermal: false,
      nightVision: false,
      kaleidoscope: 0,
      lightLeak: 0,
      cameraShake: 0,
      kenBurns: 'none',
      letterboxBars: false,
    },
    background: {
      type: 'blur_video',
      color: '#000000',
      gradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
      blurAmount: 20,
    },
    settings: {
      trimStart: 0,
      trimEnd: safeDuration,
      playbackRate: 1.0,
      volume: 1.0,
      isMuted: false,
      rotation: 0,
      flipHorizontal: false,
      flipVertical: false,
    },
    audio: {
      volume: 1.0,
      isMuted: false,
      fadeInDuration: 0,
      fadeOutDuration: 0,
      eqPreset: 'flat',
      bgMusicType: 'none',
      bgMusicVolume: 0.5,
      reverbMix: 0,
      pan: 0,
      compressorEnabled: false,
      autoDucking: false,
    },
    texts: [],
    subtitles: [],
    subtitleStyle: {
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
    stickers: [],
    videoLayers: [],
    audioLayers: [],
    markers: [],
    exportConfig: {
      format: 'mp4',
      quality: 'high',
      resolution: 'original',
      profile: 'custom',
      fps: 30,
      gifFps: 15,
      removeAudio: false,
    },
  };

  if (!overrides) return base;
  return {
    ...base,
    ...overrides,
    crop: { ...base.crop, ...overrides.crop },
    filters: { ...base.filters, ...overrides.filters },
    effects: { ...base.effects, ...overrides.effects },
    background: { ...base.background, ...overrides.background },
    settings: { ...base.settings, ...overrides.settings },
    audio: { ...base.audio, ...overrides.audio },
    subtitleStyle: { ...base.subtitleStyle, ...overrides.subtitleStyle },
    exportConfig: { ...base.exportConfig, ...overrides.exportConfig },
  };
}

export function cloneEditorState(state: EditorPipelineState): EditorPipelineState {
  return JSON.parse(JSON.stringify(state)) as EditorPipelineState;
}

/**
 * Guarantees that any manual or randomly-generated EditorPipelineState satisfies all
 * spatial, timing, and numeric bounds prior to canvas render or export encoding.
 */
export function sanitizeEditorState(
  state: EditorPipelineState,
  clipDuration: number
): EditorPipelineState {
  const safeDur = Math.max(0.5, isFinite(clipDuration) ? clipDuration : 10);
  const next = cloneEditorState(state);

  next.crop.x = clamp(next.crop.x, 0, 95);
  next.crop.y = clamp(next.crop.y, 0, 95);
  next.crop.width = clamp(next.crop.width, 5, 100 - next.crop.x);
  next.crop.height = clamp(next.crop.height, 5, 100 - next.crop.y);
  next.crop.zoom = clamp(next.crop.zoom ?? 1, 1, 3);
  next.crop.panX = clamp(next.crop.panX ?? 0, -50, 50);
  next.crop.panY = clamp(next.crop.panY ?? 0, -50, 50);

  next.filters.brightness = clamp(next.filters.brightness, 20, 200);
  next.filters.contrast = clamp(next.filters.contrast, 20, 200);
  next.filters.saturation = clamp(next.filters.saturation, 0, 300);
  next.filters.sepia = clamp(next.filters.sepia, 0, 100);
  next.filters.hueRotate = ((next.filters.hueRotate % 360) + 360) % 360;
  next.filters.blur = clamp(next.filters.blur, 0, 20);
  next.filters.temperature = clamp(next.filters.temperature, -50, 50);
  next.filters.tint = clamp(next.filters.tint, -50, 50);
  next.filters.vibrance = clamp(next.filters.vibrance, -50, 50);
  next.filters.exposure = clamp(next.filters.exposure ?? 0, -50, 50);
  next.filters.fade = clamp(next.filters.fade ?? 0, 0, 50);
  next.filters.sharpen = clamp(next.filters.sharpen ?? 0, 0, 100);
  if (next.filters.lift !== undefined) next.filters.lift = clamp(next.filters.lift, -30, 30);
  if (next.filters.gamma !== undefined) next.filters.gamma = clamp(next.filters.gamma, -30, 30);
  if (next.filters.gain !== undefined) next.filters.gain = clamp(next.filters.gain, -30, 30);
  if (next.filters.curveMidBoost !== undefined) next.filters.curveMidBoost = clamp(next.filters.curveMidBoost, -30, 30);
  if (next.filters.hslSatShift !== undefined) next.filters.hslSatShift = clamp(next.filters.hslSatShift, -50, 50);
  if (next.filters.hdrRollOff !== undefined) next.filters.hdrRollOff = clamp(next.filters.hdrRollOff, 0, 100);

  next.effects.vignette = clamp(next.effects.vignette, 0, 100);
  next.effects.filmGrain = clamp(next.effects.filmGrain, 0, 100);
  next.effects.chromaticAberration = clamp(next.effects.chromaticAberration, 0, 20);
  next.effects.bloom = clamp(next.effects.bloom, 0, 20);
  next.effects.halftone = clamp(next.effects.halftone ?? 0, 0, 100);
  next.effects.lightLeak = clamp(next.effects.lightLeak ?? 0, 0, 100);
  next.effects.cameraShake = clamp(next.effects.cameraShake ?? 0, 0, 100);
  if (next.effects.motionTrails !== undefined) next.effects.motionTrails = clamp(next.effects.motionTrails, 0, 80);
  if (next.effects.glitchBlocks !== undefined) next.effects.glitchBlocks = clamp(next.effects.glitchBlocks, 0, 100);
  if (next.effects.speedLines !== undefined) next.effects.speedLines = clamp(next.effects.speedLines, 0, 100);
  if (next.effects.raindrops !== undefined) next.effects.raindrops = clamp(next.effects.raindrops, 0, 100);
  if (next.effects.bokehParticles !== undefined) next.effects.bokehParticles = clamp(next.effects.bokehParticles, 0, 100);
  if (next.effects.fisheye !== undefined) next.effects.fisheye = clamp(next.effects.fisheye, 0, 100);
  if (next.effects.tiltShift !== undefined) next.effects.tiltShift = clamp(next.effects.tiltShift, 0, 100);

  next.background.blurAmount = clamp(next.background.blurAmount, 0, 60);

  next.settings.playbackRate = clamp(next.settings.playbackRate, 0.25, 4);
  next.settings.volume = clamp(next.settings.volume, 0, 2);
  next.settings.rotation = ((next.settings.rotation % 360) + 360) % 360;
  const trimStart = clamp(next.settings.trimStart, 0, Math.max(0, safeDur - 0.3));
  const rawEnd = next.settings.trimEnd > 0 ? next.settings.trimEnd : safeDur;
  const trimEnd = clamp(rawEnd, Math.min(safeDur, trimStart + 0.3), safeDur);
  next.settings.trimStart = trimStart;
  next.settings.trimEnd = trimEnd;

  next.audio.volume = clamp(next.audio.volume, 0, 3);
  next.audio.fadeInDuration = clamp(next.audio.fadeInDuration, 0, Math.min(5, safeDur / 2));
  next.audio.fadeOutDuration = clamp(next.audio.fadeOutDuration, 0, Math.min(5, safeDur / 2));
  next.audio.pan = clamp(next.audio.pan ?? 0, -1, 1);
  if (next.audio.noiseGateThreshold !== undefined) {
    next.audio.noiseGateThreshold = clamp(next.audio.noiseGateThreshold, 0, 100);
  }
  if (next.audio.pitchSemitones !== undefined) {
    next.audio.pitchSemitones = clamp(next.audio.pitchSemitones, -12, 12);
  }
  if (next.audio.targetBpm !== undefined) {
    next.audio.targetBpm = clamp(next.audio.targetBpm, 60, 180);
  }
  if (next.exportConfig.targetSizeMb !== undefined) {
    next.exportConfig.targetSizeMb = clamp(next.exportConfig.targetSizeMb, 1, 500);
  }

  next.zones = next.zones.map((z) => {
    const start = clamp(z.startTime, 0, Math.max(0, safeDur - 0.1));
    const end = clamp(z.endTime, Math.min(safeDur, start + 0.1), safeDur);
    return {
      ...z,
      x: clamp(z.x, 0, 96),
      y: clamp(z.y, 0, 96),
      width: clamp(z.width, 2, 100),
      height: clamp(z.height, 2, 100),
      blurStrength: clamp(z.blurStrength, 2, 60),
      mosaicSize: clamp(z.mosaicSize, 2, 32),
      feather: clamp(z.feather ?? 0, 0, 24),
      startTime: start,
      endTime: end,
    };
  });

  next.texts = next.texts.map((t) => {
    const start = clamp(t.startTime, 0, Math.max(0, safeDur - 0.1));
    const end = clamp(t.endTime, Math.min(safeDur, start + 0.1), safeDur);
    return {
      ...t,
      x: clamp(t.x, 2, 98),
      y: clamp(t.y, 2, 98),
      fontSize: clamp(t.fontSize, 8, 96),
      startTime: start,
      endTime: end,
    };
  });

  next.stickers = next.stickers.map((s) => {
    const start = clamp(s.startTime, 0, Math.max(0, safeDur - 0.1));
    const end = clamp(s.endTime, Math.min(safeDur, start + 0.1), safeDur);
    return {
      ...s,
      x: clamp(s.x, 0, 98),
      y: clamp(s.y, 0, 98),
      width: clamp(s.width, 3, 80),
      height: clamp(s.height, 3, 80),
      opacity: clamp(s.opacity ?? 1, 0.05, 1),
      startTime: start,
      endTime: end,
    };
  });

  next.videoLayers = next.videoLayers.map((vl) => {
    const start = clamp(vl.startTime, 0, Math.max(0, safeDur - 0.1));
    const end = clamp(vl.endTime, Math.min(safeDur, start + 0.1), safeDur);
    return {
      ...vl,
      x: clamp(vl.x, 0, 95),
      y: clamp(vl.y, 0, 95),
      width: clamp(vl.width, 5, 100),
      height: clamp(vl.height, 5, 100),
      opacity: clamp(vl.opacity, 0.05, 1),
      volume: clamp(vl.volume, 0, 2),
      startTime: start,
      endTime: end,
    };
  });

  next.audioLayers = next.audioLayers.map((al) => {
    const start = clamp(al.startTime, 0, Math.max(0, safeDur - 0.1));
    const end = clamp(al.endTime, Math.min(safeDur, start + 0.1), safeDur);
    return {
      ...al,
      volume: clamp(al.volume, 0, 2),
      fadeIn: clamp(al.fadeIn, 0, 5),
      fadeOut: clamp(al.fadeOut, 0, 5),
      pan: clamp(al.pan ?? 0, -1, 1),
      startTime: start,
      endTime: end,
    };
  });

  next.subtitles = next.subtitles.map((cue) => {
    const start = clamp(cue.startTime, 0, Math.max(0, safeDur - 0.1));
    const end = clamp(cue.endTime, Math.min(safeDur, start + 0.1), safeDur);
    return { ...cue, startTime: start, endTime: end };
  });

  next.markers = next.markers
    .map((m) => ({ ...m, time: clamp(m.time, 0, safeDur) }))
    .sort((a, b) => a.time - b.time);

  return next;
}

let autoSeqCounter = 1;
function nextUid(prefix: string): string {
  return `${prefix}_${autoSeqCounter++}`;
}

/**
 * Pure headless command dispatcher: executes a single EditorOperation on a state document.
 */
export function applyEditorOperation(
  state: EditorPipelineState,
  op: EditorOperation,
  ctx: AutomationExecutionContext
): { nextState: EditorPipelineState; appliedLabel: string } {
  const safeDur = Math.max(0.5, ctx.duration || 10);
  const next = cloneEditorState(state);
  let appliedLabel: string = op.type;

  switch (op.type) {
    case 'add_watermark': {
      const wType = op.params.type || 'blur';
      const zone: WatermarkZone = {
        id: op.params.id || nextUid('wm'),
        name: op.params.name || `${wType.toUpperCase()} Auto Box`,
        type: wType,
        shape: op.params.shape || 'rect',
        x: op.params.x ?? 6,
        y: op.params.y ?? 6,
        width: op.params.width ?? 28,
        height: op.params.height ?? 10,
        feather: op.params.feather ?? 4,
        blurStrength: op.params.blurStrength ?? 22,
        mosaicSize: op.params.mosaicSize ?? 14,
        inpaintDirection: op.params.inpaintDirection || 'auto',
        solidColor: op.params.solidColor || '#0f172a',
        solidOpacity: op.params.solidOpacity ?? 0.9,
        solidRadius: op.params.solidRadius ?? 8,
        text: op.params.text ?? (ctx.defaultHandle || '@vanishcut'),
        textColor: op.params.textColor || '#ffffff',
        textBgColor: op.params.textBgColor || '#000000',
        fontSize: op.params.fontSize ?? 16,
        fontWeight: op.params.fontWeight || 'bold',
        fontFamily: op.params.fontFamily || '"Plus Jakarta Sans", sans-serif',
        imageSrc: op.params.imageSrc,
        stickerEmoji: op.params.stickerEmoji,
        startTime: op.params.startTime ?? 0,
        endTime: op.params.endTime ?? safeDur,
        isActive: op.params.isActive ?? true,
      };
      next.zones.push(zone);
      appliedLabel = `Added watermark cover (${zone.type})`;
      break;
    }

    case 'update_watermark': {
      next.zones = next.zones.map((z) => (z.id === op.id ? { ...z, ...op.params } : z));
      appliedLabel = `Updated watermark ${op.id}`;
      break;
    }

    case 'clear_watermarks': {
      next.zones = [];
      appliedLabel = 'Cleared watermark zones';
      break;
    }

    case 'set_crop': {
      next.crop = { ...next.crop, ...op.params };
      appliedLabel = `Applied crop (${next.crop.aspectRatio})`;
      break;
    }

    case 'set_background': {
      next.background = { ...next.background, ...op.params };
      appliedLabel = `Set backdrop (${next.background.type})`;
      break;
    }

    case 'set_filter': {
      next.filters = { ...next.filters, ...op.params };
      appliedLabel = `Applied filter (${next.filters.preset})`;
      break;
    }

    case 'set_effects': {
      next.effects = { ...next.effects, ...op.params };
      appliedLabel = 'Updated visual FX';
      break;
    }

    case 'set_audio': {
      next.audio = { ...next.audio, ...op.params };
      appliedLabel = `Configured audio (${next.audio.eqPreset})`;
      break;
    }

    case 'set_transform': {
      next.settings = { ...next.settings, ...op.params };
      appliedLabel = `Applied transform (${next.settings.playbackRate}x, ${next.settings.rotation}°)`;
      break;
    }

    case 'add_text': {
      const start = op.params.startTime ?? clamp(ctx.currentTime ?? 0, 0, safeDur - 0.5);
      const end = op.params.endTime ?? Math.min(safeDur, start + Math.min(4, safeDur));
      const txt: TextOverlayItem = {
        id: op.params.id || nextUid('txt'),
        text: op.params.text,
        x: op.params.x ?? 50,
        y: op.params.y ?? 22,
        fontFamily: op.params.fontFamily || 'Anton, sans-serif',
        fontSize: op.params.fontSize ?? 24,
        color: op.params.color || '#ffffff',
        fontWeight: op.params.fontWeight || 'bold',
        strokeColor: op.params.strokeColor || '#000000',
        strokeWidth: op.params.strokeWidth ?? 4,
        glowColor: op.params.glowColor || '#6366f1',
        glowBlur: op.params.glowBlur ?? 8,
        animation: op.params.animation || 'pop_bounce',
        rotation: op.params.rotation ?? 0,
        letterSpacing: op.params.letterSpacing ?? 0,
        gradientColor: op.params.gradientColor,
        caseTransform: op.params.caseTransform || 'none',
        startTime: start,
        endTime: end,
        isActive: op.params.isActive ?? true,
      };
      next.texts.push(txt);
      appliedLabel = `Added text "${txt.text.slice(0, 18)}"`;
      break;
    }

    case 'add_subtitle': {
      const start = op.params.startTime ?? 0;
      const end = op.params.endTime ?? Math.min(safeDur, start + 2.5);
      next.subtitles.push({
        id: op.params.id || nextUid('sub'),
        startTime: start,
        endTime: end,
        text: op.params.text,
        speaker: op.params.speaker,
      });
      appliedLabel = 'Added subtitle cue';
      break;
    }

    case 'set_subtitle_style': {
      next.subtitleStyle = { ...next.subtitleStyle, ...op.params };
      appliedLabel = `Set subtitle style (${next.subtitleStyle.stylePreset})`;
      break;
    }

    case 'shift_subtitles': {
      next.subtitles = next.subtitles.map((cue) => ({
        ...cue,
        startTime: Math.max(0, cue.startTime + op.deltaSeconds),
        endTime: Math.min(safeDur, Math.max(0.2, cue.endTime + op.deltaSeconds)),
      }));
      appliedLabel = `Shifted subtitles ${op.deltaSeconds >= 0 ? '+' : ''}${op.deltaSeconds}s`;
      break;
    }

    case 'add_sticker': {
      const start = op.params.startTime ?? 0;
      const end = op.params.endTime ?? Math.min(safeDur, start + Math.min(4, safeDur));
      const stk: StickerOverlayItem = {
        id: op.params.id || nextUid('stk'),
        name: op.params.name || 'Stamp',
        category: op.params.category || 'reaction',
        content: op.params.content,
        x: op.params.x ?? 80,
        y: op.params.y ?? 20,
        width: op.params.width ?? 14,
        height: op.params.height ?? 14,
        rotation: op.params.rotation ?? 0,
        opacity: op.params.opacity ?? 1,
        flipHorizontal: op.params.flipHorizontal ?? false,
        flipVertical: op.params.flipVertical ?? false,
        hasShadow: op.params.hasShadow ?? true,
        startTime: start,
        endTime: end,
        isActive: op.params.isActive ?? true,
      };
      next.stickers.push(stk);
      appliedLabel = `Added sticker (${stk.name})`;
      break;
    }

    case 'add_video_layer': {
      const start = op.params.startTime ?? 0;
      const end = op.params.endTime ?? Math.min(safeDur, start + Math.min(6, safeDur));
      const vl: VideoLayerItem = {
        id: op.params.id || nextUid('vl'),
        name: op.params.name || 'Auto PiP Layer',
        type: op.params.type || 'pip_video',
        url: op.params.url,
        startTime: start,
        endTime: end,
        x: op.params.x ?? 66,
        y: op.params.y ?? 62,
        width: op.params.width ?? 28,
        height: op.params.height ?? 30,
        opacity: op.params.opacity ?? 0.94,
        blendMode: op.params.blendMode || 'normal',
        volume: op.params.volume ?? 0.7,
        isMuted: op.params.isMuted ?? true,
        borderRadius: op.params.borderRadius ?? 14,
        borderWidth: op.params.borderWidth ?? 2,
        borderColor: op.params.borderColor || '#6366f1',
        hasShadow: op.params.hasShadow ?? true,
        isActive: op.params.isActive ?? true,
        maskShape: op.params.maskShape || 'squircle',
        rotation: op.params.rotation ?? 0,
        playbackRate: op.params.playbackRate ?? 1,
        flipHorizontal: op.params.flipHorizontal ?? false,
        flipVertical: op.params.flipVertical ?? false,
        chromaKeyEnabled: op.params.chromaKeyEnabled ?? false,
        chromaKeyColor: op.params.chromaKeyColor || '#00ff00',
        chromaKeyTolerance: op.params.chromaKeyTolerance ?? 42,
      };
      next.videoLayers.push(vl);
      appliedLabel = `Added PiP video layer (${vl.maskShape})`;
      break;
    }

    case 'add_audio_layer': {
      const start = op.params.startTime ?? 0;
      const end = op.params.endTime ?? safeDur;
      const al: AudioLayerItem = {
        id: op.params.id || nextUid('al'),
        name: op.params.name || 'Auto Synth Track',
        type: op.params.type || 'bgm',
        url: op.params.url,
        presetMusic: op.params.presetMusic || 'lofi_chill',
        startTime: start,
        endTime: end,
        volume: op.params.volume ?? 0.45,
        isMuted: op.params.isMuted ?? false,
        isSolo: op.params.isSolo ?? false,
        fadeIn: op.params.fadeIn ?? 1.0,
        fadeOut: op.params.fadeOut ?? 1.2,
        loop: op.params.loop ?? true,
        isActive: op.params.isActive ?? true,
        pan: op.params.pan ?? 0,
      };
      next.audioLayers.push(al);
      appliedLabel = `Added audio layer (${al.presetMusic || al.name})`;
      break;
    }

    case 'add_marker': {
      next.markers.push({
        id: op.params?.id || nextUid('mk'),
        time: op.params?.time ?? (ctx.currentTime ?? 0),
        label: op.params?.label || `Section ${next.markers.length + 1}`,
        color: op.params?.color || '#22d3ee',
      });
      appliedLabel = 'Added timeline marker';
      break;
    }

    case 'apply_macro': {
      const macro = PREDEFINED_MACROS.find((m) => m.id === op.macroId);
      if (macro) {
        const res = macro.apply({
          duration: safeDur,
          videoWidth: ctx.videoWidth || 1280,
          videoHeight: ctx.videoHeight || 720,
          currentTime: ctx.currentTime ?? 0,
        });
        if (res.zones) next.zones = res.zones;
        if (res.crop) next.crop = { ...next.crop, ...res.crop };
        if (res.filters) next.filters = { ...next.filters, ...res.filters };
        if (res.effects) next.effects = { ...next.effects, ...res.effects };
        if (res.background) next.background = { ...next.background, ...res.background };
        if (res.settings) next.settings = { ...next.settings, ...res.settings };
        if (res.audio) next.audio = { ...next.audio, ...res.audio };
        if (res.texts) next.texts.push(...res.texts);
        if (res.subtitles) next.subtitles = res.subtitles;
        appliedLabel = `Applied macro: ${macro.name}`;
      }
      break;
    }

    case 'set_export_config': {
      next.exportConfig = { ...next.exportConfig, ...op.params };
      appliedLabel = `Configured export (${next.exportConfig.format})`;
      break;
    }

    case 'reset_editor': {
      return {
        nextState: createDefaultEditorState(safeDur),
        appliedLabel: 'Reset editor state',
      };
    }
  }

  return {
    nextState: sanitizeEditorState(next, safeDur),
    appliedLabel,
  };
}

/**
 * Applies an ordered sequence of EditorOperations atomically and returns the final
 * sanitized state alongside an ordered execution log.
 */
export function applyOperationSequence(
  initialState: EditorPipelineState,
  ops: EditorOperation[],
  ctx: AutomationExecutionContext
): { state: EditorPipelineState; log: string[] } {
  let current = sanitizeEditorState(initialState, ctx.duration);
  const log: string[] = [];

  for (const op of ops) {
    const res = applyEditorOperation(current, op, ctx);
    current = res.nextState;
    log.push(res.appliedLabel);
  }

  return { state: current, log };
}

/**
 * Fast deterministic Mulberry32 PRNG for reproducible randomized video modification plans.
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface RandomSequenceOptions {
  minSteps?: number;
  maxSteps?: number;
  includeWatermark?: boolean;
  includeCrop?: boolean;
  includeColorGrade?: boolean;
  includeVisualFx?: boolean;
  includeText?: boolean;
  includeStickers?: boolean;
  includeAudioDsp?: boolean;
  includeAudioLayer?: boolean;
  includePipLayer?: boolean;
  includeTransform?: boolean;
}

const SAFE_FILTER_PRESETS: FilterPreset[] = [
  'vivid',
  'teal_orange',
  'vintage',
  'warm',
  'noir',
  'cyberpunk',
  'sunset',
  'y2k',
  'anime',
  'cold_steel',
];

const SAFE_HEADLINES = [
  'WATCH TIL END',
  'CLEAN EDITION',
  'STUDIO CUT',
  'PRO REMIX',
  'HIGHLIGHT REEL',
  'VISUAL STORY',
];

const SAFE_STICKER_POOL = ['✨', '🔥', '⚡', '💯', '🎬', '⭐', '🚀'];
const SAFE_BGM_POOL: NonNullable<AudioLayerItem['presetMusic']>[] = [
  'lofi_chill',
  'synthwave_retro',
  'cinematic_epic',
  'corporate_upbeat',
  'ambient_space',
  'trap_beat',
];

/**
 * Generates a conflict-free, ordered sequence of random EditorOperations tailored to a given seed.
 * Designed directly for the upcoming AutoVideoModifier module.
 */
export function buildRandomOperationSequence(
  seed: number,
  ctx: AutomationExecutionContext,
  options: RandomSequenceOptions = {}
): EditorOperation[] {
  const rng = createSeededRng(seed);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const dur = Math.max(1, ctx.duration || 10);

  const candidates: EditorOperation[] = [];

  if (options.includeWatermark !== false) {
    const cornerPresets = [
      { x: 4, y: 5, width: 32, height: 8 },
      { x: 64, y: 84, width: 32, height: 9 },
      { x: 64, y: 5, width: 30, height: 8 },
      { x: 4, y: 84, width: 30, height: 9 },
    ];
    const box = pick(cornerPresets);
    candidates.push({
      type: 'add_watermark',
      params: {
        type: pick(['blur', 'inpaint', 'mosaic'] as const),
        shape: pick(['rect', 'pill'] as const),
        ...box,
        blurStrength: 18 + Math.round(rng() * 14),
        mosaicSize: 10 + Math.round(rng() * 8),
        feather: 4 + Math.round(rng() * 6),
        startTime: 0,
        endTime: dur,
      },
    });
  }

  if (options.includeCrop !== false) {
    const ratios = [
      { aspectRatio: '16:9' as const, enabled: true, x: 0, y: 0, width: 100, height: 100, zoom: 1.05 },
      { aspectRatio: '9:16' as const, enabled: true, x: 22, y: 0, width: 56, height: 100, zoom: 1.0 },
      { aspectRatio: '1:1' as const, enabled: true, x: 20, y: 0, width: 60, height: 100, zoom: 1.0 },
      { aspectRatio: 'free' as const, enabled: true, x: 4, y: 4, width: 92, height: 92, zoom: 1.04 },
    ];
    candidates.push({ type: 'set_crop', params: pick(ratios) });
    candidates.push({
      type: 'set_background',
      params: {
        type: pick(['blur_video', 'gradient', 'solid'] as const),
        blurAmount: 18 + Math.round(rng() * 20),
      },
    });
  }

  if (options.includeColorGrade !== false) {
    candidates.push({
      type: 'set_filter',
      params: {
        preset: pick(SAFE_FILTER_PRESETS),
        brightness: 95 + Math.round(rng() * 15),
        contrast: 100 + Math.round(rng() * 22),
        saturation: 90 + Math.round(rng() * 45),
        vibrance: Math.round(rng() * 24) - 4,
        fade: Math.round(rng() * 16),
        curveMidBoost: Math.round(rng() * 14) - 4,
        hdrRollOff: rng() > 0.5 ? 40 : 0,
      },
    });
  }

  if (options.includeVisualFx !== false) {
    candidates.push({
      type: 'set_effects',
      params: {
        vignette: 15 + Math.round(rng() * 35),
        filmGrain: rng() > 0.45 ? 15 + Math.round(rng() * 25) : 0,
        bloom: rng() > 0.55 ? 8 + Math.round(rng() * 8) : 0,
        chromaticAberration: rng() > 0.65 ? 3 + Math.round(rng() * 4) : 0,
        lightLeak: rng() > 0.6 ? 20 + Math.round(rng() * 30) : 0,
        motionTrails: rng() > 0.78 ? 22 : 0,
        glitchBlocks: rng() > 0.85 ? 25 : 0,
        letterboxBars: rng() > 0.7,
        kenBurns: pick(['none', 'zoom_in', 'zoom_out'] as const),
      },
    });
  }

  if (options.includeTransform !== false) {
    const trimLead = dur > 3 ? Math.round(rng() * 4) / 10 : 0;
    candidates.push({
      type: 'set_transform',
      params: {
        playbackRate: pick([0.85, 1.0, 1.1, 1.25]),
        flipHorizontal: rng() > 0.75,
        trimStart: trimLead,
        trimEnd: dur,
      },
    });
  }

  if (options.includeAudioDsp !== false) {
    candidates.push({
      type: 'set_audio',
      params: {
        eqPreset: pick(['flat', 'vocal_boost', 'bass_boost', 'podcast_clean'] as const),
        volume: Number((0.95 + rng() * 0.45).toFixed(2)),
        fadeInDuration: Number((0.4 + rng() * 1.1).toFixed(1)),
        fadeOutDuration: Number((0.5 + rng() * 1.2).toFixed(1)),
        compressorEnabled: rng() > 0.4,
        truePeakLimiter: true,
        convolverRoom: rng() > 0.7 ? 'studio' : 'none',
      },
    });
  }

  if (options.includeAudioLayer !== false) {
    candidates.push({
      type: 'add_audio_layer',
      params: {
        name: 'Auto Synth Soundtrack',
        type: 'bgm',
        presetMusic: pick(SAFE_BGM_POOL),
        volume: Number((0.25 + rng() * 0.3).toFixed(2)),
        fadeIn: 1.0,
        fadeOut: 1.2,
        startTime: 0,
        endTime: dur,
      },
    });
  }

  if (options.includePipLayer !== false && ctx.primaryVideoUrl) {
    candidates.push({
      type: 'add_video_layer',
      params: {
        url: ctx.primaryVideoUrl,
        maskShape: pick(['squircle', 'circle', 'pill'] as const),
        blendMode: pick(['normal', 'screen'] as const),
        x: 68,
        y: 64,
        width: 26,
        height: 28,
        opacity: 0.9,
        startTime: 0,
        endTime: Math.min(dur, Math.max(1.5, dur * 0.75)),
      },
    });
  }

  if (options.includeText !== false) {
    candidates.push({
      type: 'add_text',
      params: {
        text: pick(SAFE_HEADLINES),
        x: 50,
        y: pick([16, 20, 82]),
        fontSize: 20 + Math.round(rng() * 8),
        animation: pick(['pop_bounce', 'slide_up', 'neon_glow'] as const),
        startTime: 0,
        endTime: Math.min(dur, 4.5),
      },
    });
  }

  if (options.includeStickers !== false) {
    candidates.push({
      type: 'add_sticker',
      params: {
        name: 'Auto Reaction',
        category: 'reaction',
        content: pick(SAFE_STICKER_POOL),
        x: pick([12, 84]),
        y: pick([15, 78]),
        width: 12,
        height: 12,
        rotation: Math.round((rng() - 0.5) * 20),
        startTime: 0,
        endTime: Math.min(dur, 4),
      },
    });
  }

  // Deterministic Fisher-Yates shuffle on non-conflicting step pool
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const minSteps = Math.max(1, options.minSteps ?? 3);
  const maxSteps = Math.min(candidates.length, options.maxSteps ?? candidates.length);
  const targetCount =
    minSteps >= maxSteps
      ? maxSteps
      : minSteps + Math.floor(rng() * (maxSteps - minSteps + 1));

  return candidates.slice(0, targetCount);
}

export function triggerBlobDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}

/**
 * Future-proof headless runner: takes a video element, executes a seed or operation sequence,
 * renders the final edited media via exportVideoWithEdits, and triggers clean download.
 */
export async function runAutomatedModificationPipeline({
  video,
  seed = Date.now(),
  operations,
  sequenceOptions,
  autoDownload = true,
  onProgress,
  isCancelledRef = { current: false },
}: {
  video: HTMLVideoElement;
  seed?: number;
  operations?: EditorOperation[];
  sequenceOptions?: RandomSequenceOptions;
  autoDownload?: boolean;
  onProgress?: (progress: ExportProgress) => void;
  isCancelledRef?: { current: boolean };
}): Promise<{
  seed: number;
  operations: EditorOperation[];
  appliedLog: string[];
  finalState: EditorPipelineState;
  result: { blob: Blob; filename: string; url: string };
}> {
  const duration = Math.max(1, video.duration || 6);
  const ctx: AutomationExecutionContext = {
    duration,
    videoWidth: video.videoWidth || 1280,
    videoHeight: video.videoHeight || 720,
    currentTime: 0,
    primaryVideoUrl: video.currentSrc || video.src,
  };

  const ops =
    operations && operations.length > 0
      ? operations
      : buildRandomOperationSequence(seed, ctx, sequenceOptions);

  const initial = createDefaultEditorState(duration);
  const { state: finalState, log: appliedLog } = applyOperationSequence(initial, ops, ctx);

  const result = await exportVideoWithEdits({
    video,
    zones: finalState.zones,
    crop: finalState.crop,
    filters: finalState.filters,
    settings: finalState.settings,
    effects: finalState.effects,
    background: finalState.background,
    texts: finalState.texts,
    subtitles: finalState.subtitles,
    subtitleStyle: finalState.subtitleStyle,
    stickers: finalState.stickers,
    videoLayers: finalState.videoLayers,
    audioLayers: finalState.audioLayers,
    audio: finalState.audio,
    config: finalState.exportConfig,
    onProgress: onProgress || (() => {}),
    isCancelledRef,
  });

  if (autoDownload && result.url) {
    triggerBlobDownload(result.url, result.filename);
  }

  return {
    seed,
    operations: ops,
    appliedLog,
    finalState,
    result,
  };
}

export interface VanishCutWindowPipelineBridge {
  getState: () => EditorPipelineState;
  getContext: () => AutomationExecutionContext;
  applyOperation: (op: EditorOperation) => { nextState: EditorPipelineState; appliedLabel: string };
  applySequence: (ops: EditorOperation[]) => { state: EditorPipelineState; log: string[] };
  buildRandomSequence: (seed: number, options?: RandomSequenceOptions) => EditorOperation[];
  runAutomatedModifyAndDownload: (options?: {
    seed?: number;
    operations?: EditorOperation[];
    sequenceOptions?: RandomSequenceOptions;
    autoDownload?: boolean;
  }) => Promise<{
    seed: number;
    operations: EditorOperation[];
    appliedLog: string[];
    finalState: EditorPipelineState;
    result: { blob: Blob; filename: string; url: string };
  }>;
  getFeatureStats: () => unknown;
  getAutomationOps: () => unknown[];
}

declare global {
  interface Window {
    __vanishCutPipeline?: VanishCutWindowPipelineBridge;
  }
}

