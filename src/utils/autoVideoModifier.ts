import { AudioLayerItem, ExportProgress, FilterPreset, SubtitleCue } from '../types/editor';
import {
  applyOperationSequence,
  AutomationExecutionContext,
  cloneEditorState,
  createDefaultEditorState,
  createSeededRng,
  EditorOperation,
  EditorPipelineState,
  sanitizeEditorState,
  triggerBlobDownload,
} from './automationPipeline';
import {
  buildIntelligentCleanSlatePlan,
  FrameTelemetry,
  hammingDistanceHex,
  solveOverlayCollisions,
} from './autoVideoAnalyzer';
import {
  parseNaturalLanguageRecipe,
  spawnEvolutionaryChildSeeds,
  summarizePipelineGuardrailReasons,
} from './autoUxEngine';
import { createZipBlob } from './gifEncoder';
import { formatMarkersToChapters } from './projectPersistence';
import { exportVideoWithEdits, renderFrameToCanvas } from './videoEngine';

export type StyleGenomeId =
  | 'balanced_studio'
  | 'clean_minimal'
  | 'viral_hype'
  | 'analog_retro'
  | 'noir_cinema'
  | 'cyber_neon';

export interface StyleGenomeSpec {
  id: StyleGenomeId;
  name: string;
  tagline: string;
  defaultIntensityBudget: number;
  presets: FilterPreset[];
  aspectChoices: Array<'original' | '9:16' | '16:9' | '1:1' | '4:5' | '21:9'>;
  bgmChoices: NonNullable<AudioLayerItem['presetMusic']>[];
  allowStylizedFx: boolean;
  allowSpeedCurve: boolean;
  preferTextHook: boolean;
  preferStickers: boolean;
  letterboxDefault: boolean;
}

export const STYLE_GENOMES: Record<StyleGenomeId, StyleGenomeSpec> = {
  balanced_studio: {
    id: 'balanced_studio',
    name: 'Balanced Studio',
    tagline: 'Clean color pop, safe framing, mild vignette, clear voice EQ',
    defaultIntensityBudget: 65,
    presets: ['vivid', 'teal_orange', 'warm', 'normal'],
    aspectChoices: ['original', '16:9', '9:16', '1:1'],
    bgmChoices: ['corporate_upbeat', 'lofi_chill', 'ambient_space'],
    allowStylizedFx: false,
    allowSpeedCurve: true,
    preferTextHook: true,
    preferStickers: false,
    letterboxDefault: false,
  },
  clean_minimal: {
    id: 'clean_minimal',
    name: 'Clean Minimal',
    tagline: 'Zero heavy FX — crisp exposure, white balance & broadcast polish',
    defaultIntensityBudget: 38,
    presets: ['normal', 'warm', 'cold_steel'],
    aspectChoices: ['original', '16:9', '4:5'],
    bgmChoices: ['ambient_space', 'lofi_chill'],
    allowStylizedFx: false,
    allowSpeedCurve: false,
    preferTextHook: false,
    preferStickers: false,
    letterboxDefault: false,
  },
  viral_hype: {
    id: 'viral_hype',
    name: 'Viral Shorts Hype',
    tagline: '9:16 focus, punchy grade, opening hook banner & rhythmic speed',
    defaultIntensityBudget: 82,
    presets: ['vivid', 'anime', 'y2k', 'teal_orange'],
    aspectChoices: ['9:16', '4:5', '1:1'],
    bgmChoices: ['trap_beat', 'synthwave_retro', 'corporate_upbeat'],
    allowStylizedFx: true,
    allowSpeedCurve: true,
    preferTextHook: true,
    preferStickers: true,
    letterboxDefault: false,
  },
  analog_retro: {
    id: 'analog_retro',
    name: 'Analog Film & VHS',
    tagline: 'Lifted matte blacks, warm grain, golden halation & lofi groove',
    defaultIntensityBudget: 74,
    presets: ['vintage', 'sunset', 'warm'],
    aspectChoices: ['original', '4:5', '16:9'],
    bgmChoices: ['lofi_chill', 'ambient_space'],
    allowStylizedFx: true,
    allowSpeedCurve: false,
    preferTextHook: true,
    preferStickers: false,
    letterboxDefault: false,
  },
  noir_cinema: {
    id: 'noir_cinema',
    name: 'Noir Cinema',
    tagline: '21:9 letterbox framing, dramatic contrast & moody atmospheric score',
    defaultIntensityBudget: 70,
    presets: ['noir', 'cold_steel'],
    aspectChoices: ['21:9', '16:9', 'original'],
    bgmChoices: ['cinematic_epic', 'ambient_space'],
    allowStylizedFx: false,
    allowSpeedCurve: true,
    preferTextHook: true,
    preferStickers: false,
    letterboxDefault: true,
  },
  cyber_neon: {
    id: 'cyber_neon',
    name: 'Cyber Neon Glitch',
    tagline: 'Electric hues, prism highlights, bloom glow & synthwave synth',
    defaultIntensityBudget: 90,
    presets: ['cyberpunk', 'glitch', 'y2k'],
    aspectChoices: ['9:16', '16:9', '1:1'],
    bgmChoices: ['synthwave_retro', 'trap_beat'],
    allowStylizedFx: true,
    allowSpeedCurve: true,
    preferTextHook: true,
    preferStickers: true,
    letterboxDefault: false,
  },
};

export interface DomainLockConfig {
  lockWatermarks: boolean;
  lockCrop: boolean;
  lockColorGrade: boolean;
  lockVisualFx: boolean;
  lockAudio: boolean;
  lockText: boolean;
  lockStickers: boolean;
  lockVideoLayers: boolean;
  lockTransform: boolean;
}

export const DEFAULT_DOMAIN_LOCKS: DomainLockConfig = {
  lockWatermarks: false,
  lockCrop: false,
  lockColorGrade: false,
  lockVisualFx: false,
  lockAudio: false,
  lockText: false,
  lockStickers: false,
  lockVideoLayers: false,
  lockTransform: false,
};

export interface AutoModifierConfig {
  seed: number;
  genomeId: StyleGenomeId;
  intensityBudget: number; // 30..100
  locks: DomainLockConfig;
  telemetry?: FrameTelemetry;
}

export interface SerializedPipelinePlan {
  schemaVersion: 1;
  genomeId: StyleGenomeId;
  seed: number;
  intensityBudget: number;
  operations: EditorOperation[];
  createdAt: number;
}

export interface SeedMatrixTile {
  seed: number;
  genomeId: StyleGenomeId;
  thumbnailUrl: string;
  appliedLog: string[];
  operations: EditorOperation[];
  state: EditorPipelineState;
}

/**
 * Conflict Matrix + Intensity Budget Governor:
 * 1. Prevents mutually exclusive stylized modes (thermal, nightVision, sketch, invert) from stacking.
 * 2. Caps cumulative distortion intensity according to budget (30..100).
 * 3. Guarantees audio headroom (auto-enables compressor if gain > 1.05, auto-ducks layered BGM).
 * 4. Runs the 2D collision solver so overlays never hide behind watermarks or collide.
 */
export function governAndResolvePipelineState(
  state: EditorPipelineState,
  clipDuration: number,
  intensityBudget: number = 75
): EditorPipelineState {
  const clean = sanitizeEditorState(state, clipDuration);
  const budgetRatio = Math.max(0.3, Math.min(1, intensityBudget / 100));

  // 1. Mutually exclusive stylize flags: keep at most ONE active
  const exclusiveFlags: Array<'thermal' | 'nightVision' | 'sketch' | 'invert'> = [
    'thermal',
    'nightVision',
    'sketch',
    'invert',
  ];
  let foundExclusive = false;
  for (const key of exclusiveFlags) {
    if (clean.effects[key]) {
      if (!foundExclusive) {
        foundExclusive = true;
      } else {
        clean.effects[key] = false;
      }
    }
  }

  // 2. Cap CRT + VHS dual scan distortion cleanly
  if (clean.effects.scanlines && clean.effects.vhsTracking && budgetRatio < 0.8) {
    clean.effects.scanlines = false;
  }

  // 3. Cumulative FX + filter budget throttling
  clean.effects.vignette = Math.round(clean.effects.vignette * budgetRatio);
  clean.effects.filmGrain = Math.round(clean.effects.filmGrain * budgetRatio);
  clean.effects.chromaticAberration = Math.round(clean.effects.chromaticAberration * budgetRatio);
  clean.effects.bloom = Math.round(clean.effects.bloom * budgetRatio);
  clean.effects.halftone = Math.round((clean.effects.halftone || 0) * budgetRatio);
  clean.effects.lightLeak = Math.round((clean.effects.lightLeak || 0) * budgetRatio);
  clean.effects.cameraShake = Math.round((clean.effects.cameraShake || 0) * budgetRatio * 0.65);

  if (budgetRatio < 0.55) {
    clean.filters.blur = Math.min(clean.filters.blur, 1);
    clean.filters.contrast = Math.min(125, Math.max(85, clean.filters.contrast));
    clean.filters.saturation = Math.min(155, Math.max(60, clean.filters.saturation));
  }

  // 4. Audio safety & fade protection
  if (clean.audio.volume > 1.05 || clean.audioLayers.length > 0) {
    clean.audio.compressorEnabled = true;
  }
  if (clean.audioLayers.some((l) => l.type === 'bgm' && l.isActive && !l.isMuted)) {
    clean.audio.autoDucking = true;
  }
  if (clean.settings.trimStart > 0.1 || clean.settings.trimEnd < clipDuration - 0.1) {
    clean.audio.fadeInDuration = Math.max(0.15, clean.audio.fadeInDuration);
    clean.audio.fadeOutDuration = Math.max(0.15, clean.audio.fadeOutDuration);
  }

  // 5. Enforce 2D bounding-box non-overlap across overlays
  return solveOverlayCollisions(clean, clipDuration);
}

/**
 * Generates a cohesive, rule-checked sequence of EditorOperations guided by a Style Genome,
 * domain locks, optional telemetry, and deterministic seed.
 */
export function buildGenomeOperationSequence(
  ctx: AutomationExecutionContext,
  config: AutoModifierConfig
): EditorOperation[] {
  const rng = createSeededRng(config.seed);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const genome = STYLE_GENOMES[config.genomeId] || STYLE_GENOMES.balanced_studio;
  const budgetRatio = Math.max(0.3, Math.min(1, config.intensityBudget / 100));
  const dur = Math.max(1, ctx.duration || 10);
  const ops: EditorOperation[] = [];

  // Rule A: Optional intelligent cleanup from live frame telemetry first
  if (config.telemetry) {
    const cleanOps = buildIntelligentCleanSlatePlan(config.telemetry, ctx);
    for (const cop of cleanOps) {
      if (cop.type === 'add_watermark' && config.locks.lockWatermarks) continue;
      if (cop.type === 'set_crop' && config.locks.lockCrop) continue;
      if (cop.type === 'set_filter' && config.locks.lockColorGrade) continue;
      if (cop.type === 'set_audio' && config.locks.lockAudio) continue;
      ops.push(cop);
    }
  }

  // Rule B: Watermark protection if unlocked & no corners detected by telemetry
  if (!config.locks.lockWatermarks && (!config.telemetry || ops.every((o) => o.type !== 'add_watermark'))) {
    const cornerPresets = [
      { x: 4, y: 5, width: 28, height: 8 },
      { x: 68, y: 84, width: 28, height: 8.5 },
      { x: 68, y: 5, width: 26, height: 8 },
      { x: 4, y: 84, width: 26, height: 8.5 },
    ];
    const box = pick(cornerPresets);
    ops.push({
      type: 'add_watermark',
      params: {
        name: `${genome.name} Corner Guard`,
        type: pick(['inpaint', 'blur'] as const),
        shape: 'rect',
        ...box,
        blurStrength: 20 + Math.round(rng() * 10),
        feather: 5,
        startTime: 0,
        endTime: dur,
      },
    });
  }

  // Rule C: Smart Crop & Canvas Framing
  if (!config.locks.lockCrop) {
    const chosenRatio = pick(genome.aspectChoices);
    const zoomAmount = Number((1.02 + rng() * 0.14 * budgetRatio).toFixed(2));
    if (chosenRatio === '9:16') {
      ops.push({
        type: 'set_crop',
        params: {
          enabled: true,
          aspectRatio: '9:16',
          x: 22,
          y: 0,
          width: 56,
          height: 100,
          zoom: zoomAmount,
          panX: Math.round((rng() - 0.5) * 14),
          panY: -4, // slight upper HUD clearance
        },
      });
    } else if (chosenRatio === '1:1') {
      ops.push({
        type: 'set_crop',
        params: { enabled: true, aspectRatio: '1:1', x: 20, y: 0, width: 60, height: 100, zoom: zoomAmount },
      });
    } else if (chosenRatio === '4:5') {
      ops.push({
        type: 'set_crop',
        params: { enabled: true, aspectRatio: '4:5', x: 18, y: 0, width: 64, height: 100, zoom: zoomAmount },
      });
    } else if (chosenRatio === '21:9') {
      ops.push({
        type: 'set_crop',
        params: { enabled: true, aspectRatio: '21:9', x: 0, y: 12, width: 100, height: 76, zoom: 1.04 },
      });
    } else {
      ops.push({
        type: 'set_crop',
        params: { enabled: chosenRatio === '16:9', aspectRatio: chosenRatio, x: 2, y: 2, width: 96, height: 96, zoom: zoomAmount },
      });
    }

    ops.push({
      type: 'set_background',
      params: {
        type: pick(['blur_video', 'gradient'] as const),
        gradient: config.telemetry?.dominantGradient || 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
        blurAmount: Math.round(18 + rng() * 18),
      },
    });
  }

  // Rule D: Cohesive Color Grading
  if (!config.locks.lockColorGrade) {
    const preset = pick(genome.presets);
    const tintBase = config.telemetry?.tintAdjust ?? 0;
    const tempBase = config.telemetry?.temperatureAdjust ?? 0;
    ops.push({
      type: 'set_filter',
      params: {
        preset,
        brightness: 98 + Math.round(rng() * 10 * budgetRatio),
        contrast: 102 + Math.round(rng() * 20 * budgetRatio),
        saturation: preset === 'noir' ? 0 : 96 + Math.round(rng() * 34 * budgetRatio),
        vibrance: Math.round((8 + rng() * 16) * budgetRatio),
        fade: config.genomeId === 'analog_retro' ? Math.round(12 + rng() * 16 * budgetRatio) : Math.round(rng() * 8 * budgetRatio),
        temperature: Math.round(tempBase + (config.genomeId === 'analog_retro' ? 10 : 0)),
        tint: tintBase,
        sharpen: Math.round(10 + rng() * 18),
      },
    });
  }

  // Rule E: Visual Lens FX governed by Genome allowance & Intensity Budget
  if (!config.locks.lockVisualFx) {
    ops.push({
      type: 'set_effects',
      params: {
        vignette: Math.round((15 + rng() * 28) * budgetRatio),
        filmGrain: genome.allowStylizedFx ? Math.round((10 + rng() * 26) * budgetRatio) : 0,
        bloom: config.genomeId === 'cyber_neon' ? Math.round((6 + rng() * 8) * budgetRatio) : 0,
        chromaticAberration: genome.allowStylizedFx && rng() > 0.55 ? Math.round((2 + rng() * 4) * budgetRatio) : 0,
        lightLeak: config.genomeId === 'analog_retro' && rng() > 0.35 ? Math.round((18 + rng() * 25) * budgetRatio) : 0,
        vhsTracking: config.genomeId === 'analog_retro' && budgetRatio > 0.7 && rng() > 0.65,
        letterboxBars: genome.letterboxDefault,
        kenBurns: pick(['none', 'zoom_in', 'zoom_out'] as const),
      },
    });
  }

  // Rule F: Duration-aware Playback Speed & Transform
  if (!config.locks.lockTransform) {
    const safeSpeed =
      !genome.allowSpeedCurve || dur < 4
        ? 1.0
        : pick([0.92, 1.0, 1.08, 1.15]);
    const trimLead = dur > 5 && rng() > 0.5 ? Number((rng() * 0.4).toFixed(2)) : 0;
    ops.push({
      type: 'set_transform',
      params: {
        playbackRate: safeSpeed,
        flipHorizontal: rng() > 0.85,
        trimStart: trimLead,
        trimEnd: dur,
      },
    });
  }

  // Rule G: Audio Mastering + Optional Soundtrack BGM
  if (!config.locks.lockAudio) {
    ops.push({
      type: 'set_audio',
      params: {
        eqPreset: config.genomeId === 'viral_hype' ? 'bass_boost' : 'vocal_boost',
        volume: Number((1.05 + rng() * 0.25).toFixed(2)),
        fadeInDuration: 0.4,
        fadeOutDuration: 0.6,
        compressorEnabled: true,
        autoDucking: true,
      },
    });

    if (budgetRatio >= 0.45 && rng() > 0.2) {
      ops.push({
        type: 'add_audio_layer',
        params: {
          name: `${genome.name} BGM`,
          type: 'bgm',
          presetMusic: pick(genome.bgmChoices),
          volume: Number((0.22 + rng() * 0.16).toFixed(2)),
          fadeIn: 0.8,
          fadeOut: 1.0,
          startTime: 0,
          endTime: dur,
        },
      });
    }
  }

  // Rule H: Kinetic Hook Headline & Color Contrast Alignment
  if (!config.locks.lockText && genome.preferTextHook && rng() > 0.25) {
    const headlines = [
      'WATCH THIS',
      'CLEAN CUT',
      'STUDIO REMIX',
      'WAIT FOR IT',
      'PRO EDITION',
      'HIGHLIGHT',
    ];
    ops.push({
      type: 'add_text',
      params: {
        text: pick(headlines),
        x: 50,
        y: 16,
        fontSize: 22,
        color: config.telemetry?.recommendedTextColor || '#ffffff',
        strokeColor: config.telemetry?.recommendedStrokeColor || '#000000',
        animation: config.genomeId === 'cyber_neon' ? 'neon_glow' : pick(['pop_bounce', 'slide_up'] as const),
        startTime: 0,
        endTime: Math.min(dur, 3.2),
      },
    });
  }

  // Rule I: Non-colliding Reaction / CTA Sticker
  if (!config.locks.lockStickers && genome.preferStickers && rng() > 0.4) {
    const emojis = ['🔥', '⚡', '✨', '🚀', '💯'];
    ops.push({
      type: 'add_sticker',
      params: {
        name: 'Auto Badge',
        category: 'reaction',
        content: pick(emojis),
        x: 82,
        y: 16,
        width: 11,
        height: 11,
        rotation: Math.round((rng() - 0.5) * 14),
        startTime: 0,
        endTime: Math.min(dur, 3.5),
      },
    });
  }

  // Rule J: Optional subtle PiP ghost composite when unlocked on longer clips
  if (!config.locks.lockVideoLayers && ctx.primaryVideoUrl && dur >= 5 && budgetRatio >= 0.78 && rng() > 0.7) {
    ops.push({
      type: 'add_video_layer',
      params: {
        name: 'Corner PiP Accent',
        url: ctx.primaryVideoUrl,
        maskShape: pick(['squircle', 'circle'] as const),
        blendMode: 'normal',
        x: 68,
        y: 62,
        width: 24,
        height: 26,
        opacity: 0.9,
        startTime: 0,
        endTime: Math.min(dur, 4.5),
      },
    });
  }

  return ops;
}

/**
 * Executes an AutoModifierConfig sequence onto current baseState while strictly preserving
 * any locked domains specified by user pins, then runs the Conflict Matrix & Intensity Governor.
 */
export function executeAutoVideoModify(
  baseState: EditorPipelineState,
  ctx: AutomationExecutionContext,
  config: AutoModifierConfig
): {
  seed: number;
  genomeId: StyleGenomeId;
  operations: EditorOperation[];
  appliedLog: string[];
  finalState: EditorPipelineState;
} {
  const lockedSnapshot = cloneEditorState(baseState);
  const ops = buildGenomeOperationSequence(ctx, config);
  const { state: rawModified, log: appliedLog } = applyOperationSequence(
    baseState,
    ops,
    ctx
  );

  // Restore any user-pinned / locked domains strictly
  const merged = cloneEditorState(rawModified);
  if (config.locks.lockWatermarks) merged.zones = lockedSnapshot.zones;
  if (config.locks.lockCrop) {
    merged.crop = lockedSnapshot.crop;
    merged.background = lockedSnapshot.background;
  }
  if (config.locks.lockColorGrade) merged.filters = lockedSnapshot.filters;
  if (config.locks.lockVisualFx) merged.effects = lockedSnapshot.effects;
  if (config.locks.lockAudio) {
    merged.audio = lockedSnapshot.audio;
    merged.audioLayers = lockedSnapshot.audioLayers;
  }
  if (config.locks.lockText) {
    merged.texts = lockedSnapshot.texts;
    merged.subtitles = lockedSnapshot.subtitles;
    merged.subtitleStyle = lockedSnapshot.subtitleStyle;
  }
  if (config.locks.lockStickers) merged.stickers = lockedSnapshot.stickers;
  if (config.locks.lockVideoLayers) merged.videoLayers = lockedSnapshot.videoLayers;
  if (config.locks.lockTransform) merged.settings = lockedSnapshot.settings;

  const finalState = governAndResolvePipelineState(
    merged,
    ctx.duration,
    config.intensityBudget
  );

  return {
    seed: config.seed,
    genomeId: config.genomeId,
    operations: ops,
    appliedLog,
    finalState,
  };
}

/**
 * Generates 4 fast visual preview tiles for a 2x2 Seed Matrix UI selector.
 */
export function renderSeedMatrixSnapshots({
  video,
  baseState,
  ctx,
  genomeId,
  intensityBudget,
  locks,
  seeds,
  telemetry,
}: {
  video: HTMLVideoElement;
  baseState: EditorPipelineState;
  ctx: AutomationExecutionContext;
  genomeId: StyleGenomeId;
  intensityBudget: number;
  locks: DomainLockConfig;
  seeds: number[];
  telemetry?: FrameTelemetry;
}): SeedMatrixTile[] {
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = 256;
  thumbCanvas.height = 144;

  return seeds.slice(0, 4).map((seed) => {
    const result = executeAutoVideoModify(baseState, ctx, {
      seed,
      genomeId,
      intensityBudget,
      locks,
      telemetry,
    });

    if (video.videoWidth && video.videoHeight) {
      renderFrameToCanvas({
        video,
        canvas: thumbCanvas,
        zones: result.finalState.zones,
        crop: result.finalState.crop,
        filters: result.finalState.filters,
        settings: result.finalState.settings,
        effects: result.finalState.effects,
        background: result.finalState.background,
        texts: result.finalState.texts,
        subtitles: result.finalState.subtitles,
        subtitleStyle: result.finalState.subtitleStyle,
        stickers: result.finalState.stickers,
        videoLayers: result.finalState.videoLayers,
        currentTime: ctx.currentTime ?? 0,
        previewScale: 0.5,
      });
    }

    let thumbnailUrl = '';
    try {
      thumbnailUrl = thumbCanvas.toDataURL('image/jpeg', 0.82);
    } catch {
      thumbnailUrl = '';
    }

    return {
      seed,
      genomeId,
      thumbnailUrl,
      appliedLog: result.appliedLog,
      operations: result.operations,
      state: result.finalState,
    };
  });
}

/**
 * Formats download filenames using clean automation tokens.
 */
export function formatFilenameTokens({
  baseName,
  genomeId,
  seed,
  aspectRatio,
  fps,
  ext,
}: {
  baseName: string;
  genomeId: StyleGenomeId;
  seed: number;
  aspectRatio: string;
  fps: number;
  ext: string;
}): string {
  const cleanName = (baseName || 'video').replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const cleanRatio = (aspectRatio || 'orig').replace(':', 'x');
  return `${cleanName}_${genomeId}_seed${seed}_${cleanRatio}_${fps}fps.${ext}`;
}

export function subtitlesToSrtString(cues: SubtitleCue[]): string {
  const fmt = (s: number) => {
    const hrs = Math.floor(s / 3600).toString().padStart(2, '0');
    const mins = Math.floor((s % 3600) / 60).toString().padStart(2, '0');
    const secs = Math.floor(s % 60).toString().padStart(2, '0');
    const ms = Math.round((s % 1) * 1000).toString().padStart(3, '0');
    return `${hrs}:${mins}:${secs},${ms}`;
  };
  return cues
    .map((c, idx) => `${idx + 1}\n${fmt(c.startTime)} --> ${fmt(c.endTime)}\n${c.text}\n`)
    .join('\n');
}

/**
 * Batch Multi-Variant Exporter: generates `variantCount` distinct seeded remixes,
 * bundles them alongside an audit manifest JSON + optional SRT/Chapters sidecars into one `.zip`.
 */
export async function runBatchRemixExport({
  video,
  baseName,
  baseState,
  ctx,
  genomeId,
  intensityBudget,
  locks,
  seeds,
  telemetry,
  onProgress,
  isCancelledRef = { current: false },
  autoDownload = true,
}: {
  video: HTMLVideoElement;
  baseName: string;
  baseState: EditorPipelineState;
  ctx: AutomationExecutionContext;
  genomeId: StyleGenomeId;
  intensityBudget: number;
  locks: DomainLockConfig;
  seeds: number[];
  telemetry?: FrameTelemetry;
  onProgress?: (info: { variantIndex: number; totalVariants: number; innerProgress: ExportProgress }) => void;
  isCancelledRef?: { current: boolean };
  autoDownload?: boolean;
}): Promise<{
  zipBlob: Blob;
  zipFilename: string;
  manifest: Record<string, unknown>;
}> {
  const files: Array<{ filename: string; blob: Blob }> = [];
  const manifestVariants: Array<Record<string, unknown>> = [];

  for (let i = 0; i < seeds.length; i++) {
    if (isCancelledRef.current) break;
    // Ensure distinct seed offsets so zero two batch exports share near-identical transforms
    const baseSeed = seeds[i];
    const seed = i > 0 && telemetry && hammingDistanceHex(telemetry.dHash, '0000000000000000') < 4
      ? baseSeed + (i + 1) * 131
      : baseSeed;
    const modified = executeAutoVideoModify(baseState, ctx, {
      seed,
      genomeId,
      intensityBudget,
      locks,
      telemetry,
    });

    const rendered = await exportVideoWithEdits({
      video,
      zones: modified.finalState.zones,
      crop: modified.finalState.crop,
      filters: modified.finalState.filters,
      settings: modified.finalState.settings,
      effects: modified.finalState.effects,
      background: modified.finalState.background,
      texts: modified.finalState.texts,
      subtitles: modified.finalState.subtitles,
      subtitleStyle: modified.finalState.subtitleStyle,
      stickers: modified.finalState.stickers,
      videoLayers: modified.finalState.videoLayers,
      audioLayers: modified.finalState.audioLayers,
      audio: modified.finalState.audio,
      config: modified.finalState.exportConfig,
      onProgress: (p) => onProgress?.({ variantIndex: i, totalVariants: seeds.length, innerProgress: p }),
      isCancelledRef,
    });

    const ext = rendered.filename.split('.').pop() || 'webm';
    const tokenName = formatFilenameTokens({
      baseName,
      genomeId,
      seed,
      aspectRatio: modified.finalState.crop.aspectRatio,
      fps: modified.finalState.exportConfig.fps,
      ext,
    });

    files.push({ filename: tokenName, blob: rendered.blob });
    manifestVariants.push({
      seed,
      filename: tokenName,
      genomeId,
      appliedLog: modified.appliedLog,
      operations: modified.operations,
    });

    if (rendered.url) {
      URL.revokeObjectURL(rendered.url);
    }
  }

  const manifest = {
    app: 'VanishCut Pro AutoVideoModifier',
    generatedAt: new Date().toISOString(),
    sourceName: baseName,
    genomeId,
    intensityBudget,
    variants: manifestVariants,
  };

  files.push({
    filename: 'audit_manifest.json',
    blob: new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }),
  });

  if (baseState.markers.length > 0) {
    files.push({
      filename: 'chapters.txt',
      blob: new Blob([formatMarkersToChapters(baseState.markers)], { type: 'text/plain' }),
    });
  }

  if (baseState.subtitles.length > 0) {
    files.push({
      filename: 'subtitles.srt',
      blob: new Blob([subtitlesToSrtString(baseState.subtitles)], { type: 'text/plain' }),
    });
  }

  const zipBlob = await createZipBlob(files);
  const zipFilename = `${(baseName || 'clip').replace(/\.[^/.]+$/, '')}_${genomeId}_remix_pack_${seeds.length}x.zip`;

  if (autoDownload) {
    const url = URL.createObjectURL(zipBlob);
    triggerBlobDownload(url, zipFilename);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  return { zipBlob, zipFilename, manifest };
}

/**
 * Exports simultaneous multi-aspect versions (9:16, 1:1, 16:9) of a modified project into a single ZIP bundle.
 */
export async function runMultiAspectRemixExport({
  video,
  baseName,
  baseState,
  ctx,
  config,
  onProgress,
  isCancelledRef = { current: false },
  autoDownload = true,
}: {
  video: HTMLVideoElement;
  baseName: string;
  baseState: EditorPipelineState;
  ctx: AutomationExecutionContext;
  config: AutoModifierConfig;
  onProgress?: (info: { index: number; total: number; aspect: string; innerProgress: ExportProgress }) => void;
  isCancelledRef?: { current: boolean };
  autoDownload?: boolean;
}): Promise<{ zipBlob: Blob; zipFilename: string; manifest: Record<string, unknown> }> {
  const { buildMultiAspectOperationSets } = await import('./advancedVideoAlgorithms');
  const aspectSets = buildMultiAspectOperationSets(['9:16', '1:1', '16:9']);
  const modified = executeAutoVideoModify(baseState, ctx, config);
  const files: Array<{ filename: string; blob: Blob }> = [];
  const entries: Array<Record<string, unknown>> = [];

  for (let i = 0; i < aspectSets.length; i++) {
    if (isCancelledRef.current) break;
    const set = aspectSets[i];
    const aspectState = applyOperationSequence(modified.finalState, set.operations, ctx).state;
    const rendered = await exportVideoWithEdits({
      video,
      zones: aspectState.zones,
      crop: aspectState.crop,
      filters: aspectState.filters,
      settings: aspectState.settings,
      effects: aspectState.effects,
      background: aspectState.background,
      texts: aspectState.texts,
      subtitles: aspectState.subtitles,
      subtitleStyle: aspectState.subtitleStyle,
      stickers: aspectState.stickers,
      videoLayers: aspectState.videoLayers,
      audioLayers: aspectState.audioLayers,
      audio: aspectState.audio,
      config: aspectState.exportConfig,
      onProgress: (p) =>
        onProgress?.({ index: i, total: aspectSets.length, aspect: set.aspectRatio, innerProgress: p }),
      isCancelledRef,
    });
    const ext = rendered.filename.split('.').pop() || 'webm';
    const cleanBase = (baseName || 'clip').replace(/\.[^/.]+$/, '');
    const outName = `${cleanBase}_${set.label}_seed${config.seed}.${ext}`;
    files.push({ filename: outName, blob: rendered.blob });
    entries.push({ aspectRatio: set.aspectRatio, filename: outName });
    if (rendered.url) URL.revokeObjectURL(rendered.url);
  }

  const manifest = {
    app: 'VanishCut Pro Multi-Aspect Pack',
    seed: config.seed,
    genomeId: config.genomeId,
    generatedAt: new Date().toISOString(),
    files: entries,
  };
  files.push({
    filename: 'multi_aspect_manifest.json',
    blob: new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }),
  });

  const zipBlob = await createZipBlob(files);
  const zipFilename = `${(baseName || 'clip').replace(/\.[^/.]+$/, '')}_multi_aspect_pack.zip`;
  if (autoDownload) {
    const url = URL.createObjectURL(zipBlob);
    triggerBlobDownload(url, zipFilename);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  return { zipBlob, zipFilename, manifest };
}

export function serializePipelinePlan(plan: SerializedPipelinePlan): string {
  return JSON.stringify(plan, null, 2);
}

export function parsePipelinePlan(rawJson: string): SerializedPipelinePlan {
  const parsed = JSON.parse(rawJson) as Partial<SerializedPipelinePlan>;
  if (
    parsed.schemaVersion !== 1 ||
    !Array.isArray(parsed.operations) ||
    typeof parsed.seed !== 'number'
  ) {
    throw new Error('Invalid AutoVideoModifier sequence JSON format');
  }
  const genomeId: StyleGenomeId =
    parsed.genomeId && STYLE_GENOMES[parsed.genomeId] ? parsed.genomeId : 'balanced_studio';
  return {
    schemaVersion: 1,
    genomeId,
    seed: parsed.seed,
    intensityBudget: typeof parsed.intensityBudget === 'number' ? parsed.intensityBudget : 75,
    operations: parsed.operations,
    createdAt: parsed.createdAt || Date.now(),
  };
}

export function readAutomationUrlParams(
  searchStr: string
): { seed?: number; genomeId?: StyleGenomeId; intensity?: number } | null {
  try {
    const clean = searchStr.startsWith('?') || searchStr.startsWith('#') ? searchStr.slice(1) : searchStr;
    const params = new URLSearchParams(clean);
    const seedParam = params.get('seed');
    const genomeParam = params.get('genome') as StyleGenomeId | null;
    const intensityParam = params.get('intensity');

    if (!seedParam && !genomeParam) return null;

    const parsedSeed = seedParam ? Number(seedParam) : undefined;
    return {
      seed: parsedSeed && isFinite(parsedSeed) ? parsedSeed : undefined,
      genomeId: genomeParam && STYLE_GENOMES[genomeParam] ? genomeParam : undefined,
      intensity: intensityParam && isFinite(Number(intensityParam)) ? Number(intensityParam) : undefined,
    };
  } catch {
    return null;
  }
}

export function buildEmptyDefaultPlan(duration = 10): EditorPipelineState {
  return createDefaultEditorState(duration);
}

/**
 * Compiles plain English user instructions locally via parseNaturalLanguageRecipe,
 * executes them sequentially, applies conflict guardrails, and returns explanation summaries.
 */
export function runNaturalLanguageAutoEdit({
  prompt,
  baseState,
  ctx,
  intensityBudget = 75,
}: {
  prompt: string;
  baseState: EditorPipelineState;
  ctx: AutomationExecutionContext;
  intensityBudget?: number;
}): {
  finalState: EditorPipelineState;
  operations: EditorOperation[];
  summary: string[];
  guardrailReasons: string[];
} {
  const compiled = parseNaturalLanguageRecipe(prompt, ctx.duration);
  const { state } = applyOperationSequence(baseState, compiled.operations, ctx);
  const finalState = governAndResolvePipelineState(state, ctx.duration, intensityBudget);
  const guardrailReasons = summarizePipelineGuardrailReasons(finalState);
  return {
    finalState,
    operations: compiled.operations,
    summary: compiled.summary,
    guardrailReasons,
  };
}

/**
 * Generates 4 closely related evolutionary child remix variations derived from a liked seed.
 */
export function executeEvolutionaryChildRemixes({
  video,
  baseState,
  ctx,
  parentConfig,
}: {
  video: HTMLVideoElement;
  baseState: EditorPipelineState;
  ctx: AutomationExecutionContext;
  parentConfig: AutoModifierConfig;
}): SeedMatrixTile[] {
  const childSeeds = spawnEvolutionaryChildSeeds(parentConfig.seed, 4);
  return renderSeedMatrixSnapshots({
    video,
    baseState,
    ctx,
    genomeId: parentConfig.genomeId,
    intensityBudget: parentConfig.intensityBudget,
    locks: parentConfig.locks,
    seeds: childSeeds,
    telemetry: parentConfig.telemetry,
  });
}
