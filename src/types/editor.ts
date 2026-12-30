export type WatermarkType =
  | 'blur'
  | 'mosaic'
  | 'inpaint'
  | 'solid'
  | 'text'
  | 'sticker'
  | 'image';

export type WatermarkShape = 'rect' | 'circle' | 'pill';

export type InpaintDirection = 'auto' | 'left' | 'right' | 'top' | 'bottom' | 'bilateral';

export interface KeyframePosition {
  time: number; // in seconds
  x: number;
  y: number;
}

export interface WatermarkZone {
  id: string;
  name: string;
  type: WatermarkType;
  shape?: WatermarkShape; // 'rect' | 'circle' | 'pill'
  // Normalized coordinates (0 to 100 percentage of video width/height)
  x: number;
  y: number;
  width: number;
  height: number;
  feather?: number; // 0 to 20px edge feathering
  // Blur & Mosaic
  blurStrength: number; // 4 to 60
  mosaicSize: number; // 4 to 32
  inpaintDirection: InpaintDirection;
  // Solid Box
  solidColor: string;
  solidOpacity: number;
  solidRadius: number;
  // Text Overlay
  text: string;
  textColor: string;
  textBgColor: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold' | '800';
  fontFamily: string;
  // Image / Sticker
  imageSrc?: string;
  stickerEmoji?: string;
  // Dynamic Watermark Keyframe Motion (for moving/jumping watermarks)
  keyframes?: KeyframePosition[];
  isLocked?: boolean;
  soloPreview?: boolean;
  skinGuard?: boolean;
  defringe?: number; // 0 to 100 edge halo de-fringing
  radialFeather?: boolean;
  alphaInversion?: number; // 0 to 0.9 translucent logo un-blending
  temporalRepair?: boolean;
  resolutionAdaptive?: boolean;
  stationClass?: string;
  // Timeline activation
  startTime: number; // in seconds
  endTime: number; // in seconds
  isActive: boolean;
}

export type TextAnimationType =
  | 'none'
  | 'pop_bounce'
  | 'typewriter'
  | 'pulse'
  | 'slide_up'
  | 'neon_glow';

export interface TextOverlayItem {
  id: string;
  text: string;
  x: number; // 0..100
  y: number; // 0..100
  width?: number;
  height?: number;
  fontFamily: string;
  fontSize: number;
  color: string;
  fontWeight: 'normal' | 'bold' | '900';
  fontStyle?: 'normal' | 'italic';
  strokeColor?: string;
  strokeWidth?: number;
  glowColor?: string;
  glowBlur?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowPreset?: 'none' | 'soft' | 'hard' | 'neon';
  backgroundColor?: string;
  backgroundRadius?: number;
  animation?: TextAnimationType;
  rotation?: number;
  letterSpacing?: number;
  textAlign?: 'left' | 'center' | 'right';
  gradientColor?: string;
  caseTransform?: 'none' | 'upper' | 'lower';
  curvedRadius?: number;
  richColors?: boolean;
  startTime: number;
  endTime: number;
  isActive: boolean;
}

export interface SubtitleCue {
  id: string;
  startTime: number; // in seconds
  endTime: number; // in seconds
  text: string;
  speaker?: string;
}

export interface SubtitleStyle {
  enabled: boolean;
  fontFamily: string;
  fontSize: number;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  backgroundColor: string;
  position: 'bottom' | 'top' | 'middle';
  stylePreset: 'mrbeast' | 'karaoke' | 'cinema' | 'clean';
  wordByWord?: boolean;
  autoWrapChars?: number;
  speakerColors?: boolean;
  progressBar?: boolean;
  emojiDecorate?: boolean;
  richColors?: boolean;
  shadowPreset?: 'none' | 'soft' | 'hard' | 'neon';
  profanityMask?: boolean;
  keywordEmphasis?: boolean;
}

export interface StickerOverlayItem {
  id: string;
  name: string;
  category: 'verified' | 'social' | 'reaction' | 'badge' | 'arrow' | 'custom';
  content: string; // emoji char, image url, or svg
  x: number; // 0..100
  y: number; // 0..100
  width: number;
  height: number;
  rotation?: number;
  opacity?: number;
  flipHorizontal?: boolean;
  flipVertical?: boolean;
  hasShadow?: boolean;
  startTime: number;
  endTime: number;
  isActive: boolean;
}

export type AspectRatioOption =
  | 'free'
  | 'original'
  | '16:9'
  | '9:16'
  | '1:1'
  | '4:5'
  | '21:9'
  | '2:3';

export interface CropRegion {
  enabled: boolean;
  aspectRatio: AspectRatioOption;
  x: number;
  y: number;
  width: number;
  height: number;
  zoom?: number; // 1 to 3x zoom
  panX?: number; // -50 to 50
  panY?: number; // -50 to 50
}

export interface CanvasBackground {
  type: 'blur_video' | 'solid' | 'gradient';
  color: string;
  gradient: string;
  blurAmount: number;
}

export type FilterPreset =
  | 'normal'
  | 'cyberpunk'
  | 'vintage'
  | 'warm'
  | 'noir'
  | 'vivid'
  | 'teal_orange'
  | 'sunset'
  | 'y2k'
  | 'anime'
  | 'glitch'
  | 'cold_steel';

export interface VideoFilters {
  preset: FilterPreset;
  brightness: number; // 0 - 200 (100 = default)
  contrast: number; // 0 - 200 (100 = default)
  saturation: number; // 0 - 300 (100 = default)
  sepia: number; // 0 - 100 (0 = default)
  hueRotate: number; // 0 - 360 (0 = default)
  blur: number; // 0 - 20 (0 = default)
  temperature: number; // -50 (cool) to +50 (warm)
  tint: number; // -50 (green) to +50 (magenta)
  vibrance: number; // -50 to +50
  exposure?: number; // -50 to +50
  fade?: number; // 0 to 50 (matte blacks)
  sharpen?: number; // 0 to 100
  lutName?: string;
  lutIntensity?: number; // 0 to 100
  lift?: number; // -30 to +30 shadow wheel offset
  gamma?: number; // -30 to +30 midtone wheel offset
  gain?: number; // -30 to +30 highlight wheel offset
  splitToneShadowHue?: number; // 0..360
  splitToneHighlightHue?: number; // 0..360
  splitToneBalance?: number; // 0..100
  hslTargetHue?: number; // 0..360 selective hue key
  hslSatShift?: number; // -50..+50
  curveMidBoost?: number; // -30..+30 Bezier S-curve
  hdrRollOff?: number; // 0..100 highlight roll-off compression
  falseColorAssist?: boolean;
}

export interface VisualEffects {
  vignette: number; // 0 to 100
  filmGrain: number; // 0 to 100
  chromaticAberration: number; // 0 to 20
  scanlines: boolean;
  bloom: number; // 0 to 20
  invert: boolean;
  vhsTracking?: boolean;
  halftone?: number; // 0 to 100
  sketch?: boolean;
  thermal?: boolean;
  nightVision?: boolean;
  kaleidoscope?: number; // 0, 2, 4
  lightLeak?: number; // 0 to 100
  cameraShake?: number; // 0 to 100
  kenBurns?: 'none' | 'zoom_in' | 'zoom_out' | 'pan_right';
  letterboxBars?: boolean;
  motionTrails?: number; // 0 to 80 echo motion blur
  ghostStrobe?: boolean;
  glitchBlocks?: number; // 0 to 100 datamosh blocks
  speedLines?: number; // 0 to 100 radial anime speed lines
  raindrops?: number; // 0 to 100 lens condensation
  bokehParticles?: number; // 0 to 100 bokeh orb emitter
  fisheye?: number; // 0 to 100 wide-angle barrel curve
  tiltShift?: number; // 0 to 100 miniature blur band
  duotone?: boolean;
  posterize12fps?: boolean;
}

export interface AudioSettings {
  volume: number; // 0 to 3.0 (up to 300% boost!)
  isMuted: boolean;
  fadeInDuration: number; // 0 to 3s
  fadeOutDuration: number; // 0 to 3s
  eqPreset: 'flat' | 'bass_boost' | 'vocal_boost' | 'treble_boost' | 'lofi_radio' | 'podcast_clean';
  bgMusicType: 'none' | 'lofi_chill' | 'synthwave_beat' | 'ambient_space';
  bgMusicVolume: number; // 0 to 1
  reverbMix?: number; // 0 to 1
  convolverRoom?: 'none' | 'studio' | 'hall';
  pan?: number; // -1 to 1
  compressorEnabled?: boolean;
  truePeakLimiter?: boolean; // -1 dBTP brickwall ceiling
  noiseGateThreshold?: number; // 0 to 100 spectral de-hisser
  pitchSemitones?: number; // -12 to +12
  preservePitchTimeStretch?: boolean;
  targetBpm?: number; // 60 to 180 for tempo sync
  autoDucking?: boolean;
  volumeKeyframes?: Array<{ time: number; gain: number }>;
}

export interface VideoSettings {
  trimStart: number;
  trimEnd: number;
  playbackRate: number;
  volume: number;
  isMuted: boolean;
  rotation: number; // continuous or 0, 90, 180, 270
  flipHorizontal: boolean;
  flipVertical: boolean;
  speedRampCurve?: Array<{ time: number; rate: number }>;
  crossDissolveSec?: number;
}

export interface ExportConfig {
  format: 'mp4' | 'webm' | 'gif';
  quality: 'ultra' | 'high' | 'medium' | 'low';
  resolution: 'original' | '4k' | '2k' | '1080p' | '720p' | '480p';
  profile: 'custom' | 'tiktok_reels' | 'youtube_landscape' | 'youtube_shorts' | 'instagram_square';
  fps: 24 | 30 | 60;
  gifFps: 10 | 15 | 20;
  removeAudio: boolean;
  targetSizeMb?: number;
}

export interface VideoMetadata {
  name: string;
  duration: number;
  width: number;
  height: number;
  aspectRatio: string;
  sizeBytes?: number;
  url: string;
}

export interface ExportProgress {
  isExporting: boolean;
  progress: number; // 0 to 100
  etaSeconds: number;
  currentFrame: number;
  totalFrames: number;
  downloadUrl?: string;
  downloadFilename?: string;
  fileSizeBytes?: number;
  error?: string;
}

export interface ProjectState {
  version: number;
  timestamp: number;
  name: string;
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
  videoLayers?: VideoLayerItem[];
  audioLayers?: AudioLayerItem[];
  markers?: TimelineMarker[];
}

export type MacroCategory = 'social' | 'cinematic' | 'privacy' | 'audio' | 'creative' | 'utility';

export interface MacroRecipe {
  id: string;
  name: string;
  tagline: string;
  category: MacroCategory;
  iconName: string;
  badgeColor: string;
  description: string;
  actionsSummary: string[];
  apply: (ctx: {
    duration: number;
    videoWidth: number;
    videoHeight: number;
    currentTime: number;
  }) => {
    zones?: WatermarkZone[];
    crop?: Partial<CropRegion>;
    filters?: Partial<VideoFilters>;
    effects?: Partial<VisualEffects>;
    background?: Partial<CanvasBackground>;
    settings?: Partial<VideoSettings>;
    audio?: Partial<AudioSettings>;
    texts?: TextOverlayItem[];
    subtitles?: SubtitleCue[];
    mode?: 'editor' | 'merge' | 'split' | 'compress';
    targetTab?: 'watermarks' | 'crop' | 'background' | 'filters' | 'effects' | 'text' | 'stickers' | 'speed' | 'audio';
  };
}

export interface CustomMacro {
  id: string;
  name: string;
  timestamp: number;
  description: string;
  state: {
    zones: WatermarkZone[];
    crop: CropRegion;
    filters: VideoFilters;
    effects: VisualEffects;
    background: CanvasBackground;
    settings: VideoSettings;
    audio: AudioSettings;
  };
}

export interface TimelineMarker {
  id: string;
  time: number;
  label: string;
  color: string; // e.g. '#f59e0b', '#3b82f6', '#10b981', '#ec4899'
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  label: string;
  snapshot: string;
}

export type BlendMode = 'normal' | 'screen' | 'multiply' | 'overlay' | 'lighten';

export interface VideoLayerItem {
  id: string;
  name: string;
  type: 'pip_video' | 'b_roll' | 'reaction_cam' | 'overlay_media';
  url: string;
  startTime: number;
  endTime: number;
  // Normalized 0 to 100 on canvas
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number; // 0 to 1
  blendMode: BlendMode;
  volume: number; // 0 to 2
  isMuted: boolean;
  borderRadius: number; // 0 to 30px
  borderWidth: number; // 0 to 6px
  borderColor: string;
  hasShadow: boolean;
  isActive: boolean;
  maskShape?: 'rect' | 'circle' | 'squircle' | 'pill';
  rotation?: number; // -180 to 180
  playbackRate?: number; // 0.25 to 3
  flipHorizontal?: boolean;
  flipVertical?: boolean;
  chromaKeyEnabled?: boolean;
  chromaKeyColor?: string;
  chromaKeyTolerance?: number;
  featherPx?: number;
  lumaMatte?: boolean;
  perspectiveTiltX?: number; // -20 to 20
  perspectiveTiltY?: number; // -20 to 20
  keyframes?: KeyframePosition[];
  groupId?: string;
  isAdjustmentLayer?: boolean;
  isFreezeFrame?: boolean;
}

export interface AudioLayerItem {
  id: string;
  name: string;
  type: 'bgm' | 'sfx' | 'voiceover' | 'ambient';
  url?: string;
  presetMusic?:
    | 'lofi_chill'
    | 'synthwave_retro'
    | 'cinematic_epic'
    | 'corporate_upbeat'
    | 'ambient_space'
    | 'trap_beat'
    | 'sfx_whoosh'
    | 'sfx_pop'
    | 'sfx_ding'
    | 'sfx_bass_drop'
    | 'sfx_glitch';
  startTime: number;
  endTime: number;
  volume: number; // 0 to 2
  isMuted: boolean;
  isSolo: boolean;
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  loop: boolean;
  isActive: boolean;
  pan?: number; // -1 to 1
  waveformPeaks?: number[];
}

export type CanvasGridType = 'none' | 'thirds' | 'golden' | 'crosshair';
export type SafeZonePlatform = 'none' | 'tiktok' | 'reels' | 'shorts' | 'broadcast';

export interface ExportHistoryEntry {
  id: string;
  filename: string;
  timestamp: number;
  sizeBytes?: number;
  format: ExportConfig['format'];
  aspectRatio: AspectRatioOption;
  seed?: number;
  genomeId?: string;
}

export interface StudioPreferences {
  accentColor: 'indigo' | 'cyan' | 'emerald' | 'rose' | 'amber';
  uiDensity: 'comfortable' | 'compact';
  reducedMotion: boolean;
  colorblindSafe: boolean;
  dyslexiaFont: boolean;
  largeTouchTargets: boolean;
  highContrast: boolean;
  keymapPreset: 'vanishcut' | 'premiere' | 'capcut';
  defaultHandle: string;
  gridType: CanvasGridType;
  safeZone: SafeZonePlatform;
  previewProxyScale: 1 | 0.5;
  batterySaver: boolean;
  autosaveEnabled: boolean;
  autoProxyFallback?: boolean;
  hideMasksOnPlay?: boolean;
  wakeLockOnExport?: boolean;
  leftHandedThumbDock?: boolean;
  gestureCoachSeen?: boolean;
  tasteWeights?: Record<string, number>;
  lastSessionTab?: string;
  lastPlayheadSec?: number;
}

