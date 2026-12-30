import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  AudioSettings,
  CanvasBackground,
  CropRegion,
  ExportConfig,
  ExportProgress,
  ProjectState,
  StickerOverlayItem,
  SubtitleCue,
  SubtitleStyle,
  TextOverlayItem,
  VideoFilters,
  VideoMetadata,
  VideoSettings,
  VisualEffects,
  WatermarkType,
  WatermarkZone,
  CustomMacro,
  MacroRecipe,
  AudioLayerItem,
  VideoLayerItem,
  TimelineMarker,
  StudioPreferences,
  CanvasGridType,
  SafeZonePlatform,
  ExportHistoryEntry,
} from './types/editor';
import {
  ActiveTaskProgress,
  SplitSegment,
  SystemSpecs,
  UserSystemOverride,
  VideoClipItem,
} from './types/system';

import { exportVideoWithEdits } from './utils/videoEngine';
import { generateSampleVideoBlob, SAMPLE_OPTIONS } from './utils/sampleVideos';
import {
  DEFAULT_PREFERENCES,
  downloadCanvasSnapshot,
  exportProjectFile,
  importProjectFile,
  loadDraftFromIDB,
  loadPreferences,
  parseSubtitleContent,
  saveDraftToIDB,
  savePreferences,
} from './utils/projectPersistence';
import { analyzeSystemCapabilities } from './utils/systemDiagnostics';
import {
  compressAndResizeVideo,
  mergeMultipleVideoClips,
  smartScanWatermarksFromVideo,
  splitVideoIntoMultipleSegments,
} from './utils/multiVideoEngine';
import { StudioTheme, THEMES } from './types/theme';
import { multiTrackAudio } from './utils/audioLayerEngine';
import { videoLayerPool } from './utils/videoLayerEngine';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  applyEditorOperation,
  applyOperationSequence,
  AutomationExecutionContext,
  buildRandomOperationSequence,
  createDefaultEditorState,
  EditorOperation,
  EditorPipelineState,
  RandomSequenceOptions,
  runAutomatedModificationPipeline,
} from './utils/automationPipeline';
import {
  getAutomationEligibleOps,
  getFeatureRegistryStats,
} from './utils/featureRegistry';
import {
  AutoModifierConfig,
  DEFAULT_DOMAIN_LOCKS,
  DomainLockConfig,
  SeedMatrixTile,
  StyleGenomeId,
  executeAutoVideoModify,
  governAndResolvePipelineState,
  readAutomationUrlParams,
  renderSeedMatrixSnapshots,
  runBatchRemixExport,
  runMultiAspectRemixExport,
  runNaturalLanguageAutoEdit,
} from './utils/autoVideoModifier';
import { reorderLayerArray } from './utils/advancedVideoAlgorithms';
import {
  FrameTelemetry,
  buildIntelligentCleanSlatePlan,
  findSharpestThumbnailFrame,
  sampleVideoTelemetry,
} from './utils/autoVideoAnalyzer';
import {
  clampViewportZoneBounds,
  deduplicateExportFilename,
  detectSceneCutTimestamps,
  mirrorZoneLayoutX,
  updateLocalTasteProfile,
} from './utils/autoUxEngine';

import { WatermarkPanel } from './components/WatermarkPanel';
import { CropPanel } from './components/CropPanel';
import { FilterPanel } from './components/FilterPanel';
import { VisualEffectsPanel } from './components/VisualEffectsPanel';
import { CanvasBackgroundPanel } from './components/CanvasBackgroundPanel';
import { TextSubtitlePanel } from './components/TextSubtitlePanel';
import { StickerLibraryPanel } from './components/StickerLibraryPanel';
import { SpeedAudioPanel } from './components/SpeedAudioPanel';
import { AudioToolsPanel } from './components/AudioToolsPanel';
import { MacroPanel } from './components/MacroPanel';
import { AutoRemixPanel } from './components/AutoRemixPanel';
import { LayerManagerPanel } from './components/LayerManagerPanel';
import { SampleClipsPanel } from './components/SampleClipsPanel';
import { VideoCanvas } from './components/VideoCanvas';
import { TimelinePanel } from './components/TimelinePanel';
import { ExportModal } from './components/ExportModal';
import { SystemSpecsModal } from './components/SystemSpecsModal';
import { MergeVideosPanel } from './components/MergeVideosPanel';
import { SplitVideoPanel } from './components/SplitVideoPanel';
import { CompressResizePanel } from './components/CompressResizePanel';
import { ActivityProgressModal } from './components/ActivityProgressModal';
import { ContextMenu, ContextMenuPosition } from './components/ContextMenu';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { ConfirmModal } from './components/ConfirmModal';
import { CommandPaletteModal, CommandAction } from './components/CommandPaletteModal';
import { SettingsModal } from './components/SettingsModal';
import { SmartAssistBar } from './components/SmartAssistBar';

import {
  Upload,
  Droplet,
  Crop,
  Sliders,
  Gauge,
  Film,
  Download,
  SplitSquareVertical,
  Sparkles,
  Type,
  Smile,
  Volume2,
  Wand2,
  Maximize,
  Save,
  Undo2,
  Redo2,
  Camera,
  Layers,
  Split,
  Minimize2,
  Cpu,
  Zap,
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  Play,
  Palette,
  Loader2,
  Keyboard,
  Trash2,
  HelpCircle,
  Check,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Music,
  Video,
  Square,
  VolumeX,
  Scissors,
  Settings,
  Flag,
  Scan,
  Smartphone,
} from 'lucide-react';



export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const pwaInstall = usePWAInstall();

  // Studio Preferences & Accessibility
  const [preferences, setPreferences] = useState<StudioPreferences>(() => loadPreferences());
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  // Active Theme
  const [currentTheme, setCurrentTheme] = useState<StudioTheme>(() => {
    try {
      const saved = localStorage.getItem('vanishcut_active_theme') as StudioTheme | null;
      return saved && THEMES[saved] ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });
  const theme = THEMES[currentTheme];

  const handleChangeTheme = useCallback((next: StudioTheme) => {
    setCurrentTheme(next);
    try {
      localStorage.setItem('vanishcut_active_theme', next);
    } catch {}
  }, []);

  const handleChangePreferences = useCallback((next: StudioPreferences) => {
    setPreferences(next);
    savePreferences(next);
  }, []);

  // Studio Operation Mode (Full Editor, Merge Multiple, Split & Break, Compress & Resize)
  const [studioMode, setStudioMode] = useState<'editor' | 'merge' | 'split' | 'compress'>('editor');

  // Active Tool Tab within Editor
  const [activeTab, setActiveTab] = useState<
    | 'watermarks'
    | 'automix'
    | 'crop'
    | 'background'
    | 'filters'
    | 'effects'
    | 'text'
    | 'stickers'
    | 'speed'
    | 'audio'
    | 'layers'
    | 'macros'
    | 'samples'
  >('watermarks');

  // Custom User Saved Macros
  const [customMacros, setCustomMacros] = useState<CustomMacro[]>(() => {
    try {
      const saved = localStorage.getItem('pro_video_editor_custom_macros');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // System Specs & Hardware Diagnostics
  const [systemSpecs, setSystemSpecs] = useState<SystemSpecs | null>(null);
  const [userSystemOverride, setUserSystemOverride] = useState<UserSystemOverride>({});
  const [isSystemModalOpen, setIsSystemModalOpen] = useState<boolean>(false);

  // Multi-Video Merging Sequence
  const [mergeClips, setMergeClips] = useState<VideoClipItem[]>([]);

  // Mobile Bottom Drawer & Sheet State
  const [mobileDrawerExpanded, setMobileDrawerExpanded] = useState<boolean>(true);
  const [mobileDrawerHeight, setMobileDrawerHeight] = useState<'half' | 'tall'>('half');
  const [oneHandedReach, setOneHandedReach] = useState<boolean>(false);
  const drawerTouchYRef = useRef<number | null>(null);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);

  // Right-Click Context Menu State
  const [contextMenuPos, setContextMenuPos] = useState<ContextMenuPosition | null>(null);

  // Keyboard Shortcuts Modal State
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState<boolean>(false);

  // Confirm Delete Current Video Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);

  // Drag and Drop Video File State
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  // Keyboard Shortcut Toast Feedback
  const [shortcutToast, setShortcutToast] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const showShortcutFeedback = useCallback((msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setShortcutToast(msg);
    toastTimeoutRef.current = window.setTimeout(() => setShortcutToast(null), 1800);
  }, []);

  const [frameTelemetry, setFrameTelemetry] = useState<FrameTelemetry | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(false);
  const [exportHistory, setExportHistory] = useState<ExportHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem('vanishcut_export_ledger_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const recordExportEntry = useCallback((entry: Omit<ExportHistoryEntry, 'id' | 'timestamp'>) => {
    setExportHistory((prev) => {
      const dedupedName = deduplicateExportFilename(
        entry.filename,
        prev.map((p) => p.filename)
      );
      const next: ExportHistoryEntry[] = [
        {
          id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
          ...entry,
          filename: dedupedName,
        },
        ...prev,
      ].slice(0, 20);
      try {
        localStorage.setItem('vanishcut_export_ledger_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);



  // Video State
  const [videoMeta, setVideoMeta] = useState<VideoMetadata | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Canonical initial pipeline defaults (shared between React UI & headless automation)
  const initialPipelineDefaults = useMemo(() => {
    const base = createDefaultEditorState(10);
    return {
      ...base,
      settings: { ...base.settings, trimEnd: 0 },
    };
  }, []);

  // Watermark removal zones
  const [zones, setZones] = useState<WatermarkZone[]>(initialPipelineDefaults.zones);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  // Crop & Re-framing
  const [crop, setCrop] = useState<CropRegion>(initialPipelineDefaults.crop);

  // Canvas Backdrop Fill
  const [canvasBg, setCanvasBg] = useState<CanvasBackground>(initialPipelineDefaults.background);

  // Color Filters & Grading
  const [filters, setFilters] = useState<VideoFilters>(initialPipelineDefaults.filters);

  // Visual Effects (FX)
  const [effects, setEffects] = useState<VisualEffects>(initialPipelineDefaults.effects);

  // Audio settings
  const [audio, setAudio] = useState<AudioSettings>(initialPipelineDefaults.audio);

  // Text Overlays
  const [texts, setTexts] = useState<TextOverlayItem[]>(initialPipelineDefaults.texts);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);

  // Subtitles
  const [subtitles, setSubtitles] = useState<SubtitleCue[]>(initialPipelineDefaults.subtitles);
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>(initialPipelineDefaults.subtitleStyle);

  // Stickers & Badges
  const [stickers, setStickers] = useState<StickerOverlayItem[]>(initialPipelineDefaults.stickers);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);

  // Multi-Track Video & Audio Layers
  const [videoLayers, setVideoLayers] = useState<VideoLayerItem[]>(initialPipelineDefaults.videoLayers);
  const [selectedVideoLayerId, setSelectedVideoLayerId] = useState<string | null>(null);
  const [audioLayers, setAudioLayers] = useState<AudioLayerItem[]>(initialPipelineDefaults.audioLayers);
  const [selectedAudioLayerId, setSelectedAudioLayerId] = useState<string | null>(null);

  // Timeline Markers, Loop Trim & Canvas Overlay Guides
  const [markers, setMarkers] = useState<TimelineMarker[]>(initialPipelineDefaults.markers);
  const [loopTrim, setLoopTrim] = useState<boolean>(true);
  const [recoverableDraft, setRecoverableDraft] = useState<ProjectState | null>(null);

  // Quick Command Palette (80+ 1-click tools, filters, presets)
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);

  // Playback & Transform Settings
  const [settings, setSettings] = useState<VideoSettings>(initialPipelineDefaults.settings);

  // Before / After split compare mode
  const [showSplitCompare, setShowSplitCompare] = useState<boolean>(false);
  const [splitPosition, setSplitPosition] = useState<number>(50);

  // Undo / Redo history
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  // Universal Activity Progress Tracker & Modal
  const [activeTask, setActiveTask] = useState<ActiveTaskProgress | null>(null);
  const isCancelledRef = useRef<boolean>(false);

  // Export State & Modal
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [exportConfig, setExportConfig] = useState<ExportConfig>(initialPipelineDefaults.exportConfig);
  const [exportProgress, setExportProgress] = useState<ExportProgress>({
    isExporting: false,
    progress: 0,
    etaSeconds: 0,
    currentFrame: 0,
    totalFrames: 0,
  });

  const [snapshotToast, setSnapshotToast] = useState<string | null>(null);

  // Proactive hardware probe on startup
  useEffect(() => {
    analyzeSystemCapabilities()
      .then((specs) => {
        setSystemSpecs(specs);
        if (specs.recommendedResolution === '720p') {
          setExportConfig((prev) => ({ ...prev, resolution: '720p' }));
        }
      })
      .catch((err) => console.warn('System probe error:', err));
  }, []);

  // Capture state snapshot for undo
  const recordUndoState = useCallback(() => {
    const snapshot = JSON.stringify({
      zones,
      crop,
      filters,
      effects,
      canvasBg,
      settings,
      audio,
      texts,
      subtitles,
      stickers,
      videoLayers,
      audioLayers,
    });
    setUndoStack((prev) => [...prev.slice(-20), snapshot]);
    setRedoStack([]);
  }, [zones, crop, filters, effects, canvasBg, settings, audio, texts, subtitles, stickers, videoLayers, audioLayers]);

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    const current = JSON.stringify({
      zones,
      crop,
      filters,
      effects,
      canvasBg,
      settings,
      audio,
      texts,
      subtitles,
      stickers,
      videoLayers,
      audioLayers,
    });

    setRedoStack((prev) => [...prev, current]);
    setUndoStack((prev) => prev.slice(0, -1));

    try {
      const parsed = JSON.parse(previous);
      if (parsed.zones) setZones(parsed.zones);
      if (parsed.crop) setCrop(parsed.crop);
      if (parsed.filters) setFilters(parsed.filters);
      if (parsed.effects) setEffects(parsed.effects);
      if (parsed.canvasBg) setCanvasBg(parsed.canvasBg);
      if (parsed.settings) setSettings(parsed.settings);
      if (parsed.audio) setAudio(parsed.audio);
      if (parsed.texts) setTexts(parsed.texts);
      if (parsed.subtitles) setSubtitles(parsed.subtitles);
      if (parsed.stickers) setStickers(parsed.stickers);
      if (parsed.videoLayers) setVideoLayers(parsed.videoLayers);
      if (parsed.audioLayers) setAudioLayers(parsed.audioLayers);
    } catch (e) {
      console.warn('Undo parse error:', e);
    }
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    const current = JSON.stringify({
      zones,
      crop,
      filters,
      effects,
      canvasBg,
      settings,
      audio,
      texts,
      subtitles,
      stickers,
      videoLayers,
      audioLayers,
    });

    setUndoStack((prev) => [...prev, current]);
    setRedoStack((prev) => prev.slice(0, -1));

    try {
      const parsed = JSON.parse(next);
      if (parsed.zones) setZones(parsed.zones);
      if (parsed.crop) setCrop(parsed.crop);
      if (parsed.filters) setFilters(parsed.filters);
      if (parsed.effects) setEffects(parsed.effects);
      if (parsed.canvasBg) setCanvasBg(parsed.canvasBg);
      if (parsed.settings) setSettings(parsed.settings);
      if (parsed.audio) setAudio(parsed.audio);
      if (parsed.texts) setTexts(parsed.texts);
      if (parsed.subtitles) setSubtitles(parsed.subtitles);
      if (parsed.stickers) setStickers(parsed.stickers);
      if (parsed.videoLayers) setVideoLayers(parsed.videoLayers);
      if (parsed.audioLayers) setAudioLayers(parsed.audioLayers);
    } catch (e) {
      console.warn('Redo parse error:', e);
    }
  };

  // Load demo clip automatically on mount
  useEffect(() => {
    let isMounted = true;
    const loadDefaultDemo = async () => {
      try {
        const sample = SAMPLE_OPTIONS[0];
        const res = await generateSampleVideoBlob(sample.id);
        if (!isMounted) return;

        const presetZones: WatermarkZone[] = sample.recommendedWatermarkZones.map(
          (z, idx) => ({
            id: `wm_default_${idx}`,
            name: z.name,
            type: z.type,
            shape: 'rect',
            x: z.x,
            y: z.y,
            width: z.width,
            height: z.height,
            blurStrength: 22,
            mosaicSize: 14,
            inpaintDirection: 'auto',
            solidColor: '#000000',
            solidOpacity: 0.9,
            solidRadius: 8,
            text: '@mybrand',
            textColor: '#ffffff',
            textBgColor: '#000000',
            fontSize: 16,
            fontWeight: 'bold',
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            startTime: 0,
            endTime: res.duration,
            isActive: true,
          })
        );

        handleVideoLoaded({
          url: res.url,
          name: 'TikTok_Reels_Sunset_Demo.webm',
          width: res.width,
          height: res.height,
          duration: res.duration,
          presetZones,
        });

        // Initialize merge list with sample clip
        setMergeClips([
          {
            id: 'clip_sample_1',
            name: 'Sunset Dance Clip',
            url: res.url,
            duration: res.duration,
            width: res.width,
            height: res.height,
            trimStart: 0,
            trimEnd: res.duration,
            transition: 'none',
            transitionDuration: 1.0,
          },
        ]);
      } catch (err) {
        console.warn('Demo video load warning:', err);
      }
    };

    loadDefaultDemo();
    return () => {
      isMounted = false;
    };
  }, []);

  // Sync video audio & speed
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.playbackRate = settings.playbackRate;
    video.volume = audio.isMuted || settings.isMuted ? 0 : Math.min(1, audio.volume * settings.volume);
    video.muted = audio.isMuted || settings.isMuted;
  }, [settings.playbackRate, settings.volume, settings.isMuted, audio.volume, audio.isMuted]);

  // Synchronize multi-track audio and secondary PiP video layer elements with playback
  useEffect(() => {
    multiTrackAudio.syncPlayback({
      layers: audioLayers,
      currentTime,
      isPlaying,
    });
    videoLayerPool.sync({ layers: videoLayers, currentTime, isPlaying });
  }, [audioLayers, videoLayers, currentTime, isPlaying]);

  useEffect(() => {
    return () => {
      multiTrackAudio.dispose();
      videoLayerPool.dispose();
    };
  }, []);

  // Build ProjectState snapshot helper
  const buildProjectState = useCallback((): ProjectState => ({
    version: 3,
    timestamp: Date.now(),
    name: videoMeta?.name || 'VanishCut Project',
    zones,
    crop,
    filters,
    effects,
    background: canvasBg,
    settings,
    audio,
    texts,
    subtitles,
    subtitleStyle,
    stickers,
    videoLayers,
    audioLayers,
    markers,
  }), [videoMeta?.name, zones, crop, filters, effects, canvasBg, settings, audio, texts, subtitles, subtitleStyle, stickers, videoLayers, audioLayers, markers]);

  // Headless Pipeline Synchronization & Future AutoVideoModifier Bridge
  const buildPipelineState = useCallback((): EditorPipelineState => ({
    zones,
    crop,
    filters,
    effects,
    background: canvasBg,
    settings,
    audio,
    texts,
    subtitles,
    subtitleStyle,
    stickers,
    videoLayers,
    audioLayers,
    markers,
    exportConfig,
  }), [zones, crop, filters, effects, canvasBg, settings, audio, texts, subtitles, subtitleStyle, stickers, videoLayers, audioLayers, markers, exportConfig]);

  const applyPipelineStateToReact = useCallback((next: EditorPipelineState) => {
    setZones(next.zones);
    setCrop(next.crop);
    setFilters(next.filters);
    setEffects(next.effects);
    setCanvasBg(next.background);
    setSettings(next.settings);
    setAudio(next.audio);
    setTexts(next.texts);
    setSubtitles(next.subtitles);
    setSubtitleStyle(next.subtitleStyle);
    setStickers(next.stickers);
    setVideoLayers(next.videoLayers);
    setAudioLayers(next.audioLayers);
    setMarkers(next.markers);
    setExportConfig(next.exportConfig);
  }, []);

  useEffect(() => {
    const getContext = (): AutomationExecutionContext => ({
      duration: duration || 10,
      videoWidth: videoMeta?.width || 1280,
      videoHeight: videoMeta?.height || 720,
      currentTime,
      primaryVideoUrl: videoMeta?.url,
      defaultHandle: preferences.defaultHandle,
    });

    window.__vanishCutPipeline = {
      getState: buildPipelineState,
      getContext,
      applyOperation: (op: EditorOperation) => {
        recordUndoState();
        const result = applyEditorOperation(buildPipelineState(), op, getContext());
        applyPipelineStateToReact(result.nextState);
        showShortcutFeedback(result.appliedLabel);
        return result;
      },
      applySequence: (ops: EditorOperation[]) => {
        recordUndoState();
        const result = applyOperationSequence(buildPipelineState(), ops, getContext());
        applyPipelineStateToReact(result.state);
        showShortcutFeedback(`Applied ${ops.length} auto-steps`);
        return result;
      },
      buildRandomSequence: (seed: number, options?: RandomSequenceOptions) =>
        buildRandomOperationSequence(seed, getContext(), options),
      runAutomatedModifyAndDownload: async (options) => {
        const video = videoRef.current;
        if (!video) {
          throw new Error('No loaded HTMLVideoElement found in editor session');
        }
        isCancelledRef.current = false;
        const output = await runAutomatedModificationPipeline({
          video,
          seed: options?.seed,
          operations: options?.operations,
          sequenceOptions: options?.sequenceOptions,
          autoDownload: options?.autoDownload ?? true,
          onProgress: setExportProgress,
          isCancelledRef,
        });
        applyPipelineStateToReact(output.finalState);
        return output;
      },
      getFeatureStats: () => getFeatureRegistryStats(),
      getAutomationOps: () => getAutomationEligibleOps(),
    };

    return () => {
      delete window.__vanishCutPipeline;
    };
  }, [
    buildPipelineState,
    applyPipelineStateToReact,
    recordUndoState,
    showShortcutFeedback,
    duration,
    videoMeta?.width,
    videoMeta?.height,
    videoMeta?.url,
    currentTime,
    preferences.defaultHandle,
  ]);

  // Check IndexedDB for saved draft on startup
  useEffect(() => {
    loadDraftFromIDB()
      .then((draft) => {
        if (draft && (draft.zones?.length || draft.texts?.length || draft.stickers?.length || draft.videoLayers?.length)) {
          setRecoverableDraft(draft);
        }
      })
      .catch(() => {});
  }, []);

  // Auto-save edits to IndexedDB when enabled
  useEffect(() => {
    if (!preferences.autosaveEnabled || !videoMeta) return;
    const timer = window.setTimeout(() => {
      saveDraftToIDB(buildProjectState()).catch(() => {});
    }, 2500);
    return () => clearTimeout(timer);
  }, [preferences.autosaveEnabled, videoMeta, buildProjectState]);

  // URL Seed / Genome Launcher (?seed=1234&genome=viral_hype)
  const appliedUrlRecipeRef = useRef<boolean>(false);
  useEffect(() => {
    if (appliedUrlRecipeRef.current || !videoMeta || duration <= 0) return;
    const urlCfg = readAutomationUrlParams(window.location.search || window.location.hash);
    if (!urlCfg) return;

    appliedUrlRecipeRef.current = true;
    const ctx: AutomationExecutionContext = {
      duration,
      videoWidth: videoMeta.width || 1280,
      videoHeight: videoMeta.height || 720,
      currentTime: 0,
      primaryVideoUrl: videoMeta.url,
      defaultHandle: preferences.defaultHandle,
    };
    const res = executeAutoVideoModify(buildPipelineState(), ctx, {
      seed: urlCfg.seed ?? 42424,
      genomeId: urlCfg.genomeId ?? 'balanced_studio',
      intensityBudget: urlCfg.intensity ?? 70,
      locks: DEFAULT_DOMAIN_LOCKS,
    });
    applyPipelineStateToReact(res.finalState);
    showShortcutFeedback(`URL AutoMix Applied (Seed ${res.seed})`);
  }, [
    videoMeta,
    duration,
    preferences.defaultHandle,
    buildPipelineState,
    applyPipelineStateToReact,
    showShortcutFeedback,
  ]);

  // Universal Clipboard Paste handler (images -> stickers, SRT text -> subtitles)
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              const stk: StickerOverlayItem = {
                id: `stk_paste_${Date.now()}`,
                name: 'Pasted Graphic',
                category: 'custom',
                content: reader.result,
                x: 42,
                y: 42,
                width: 18,
                height: 18,
                opacity: 1,
                startTime: currentTime,
                endTime: Math.min(Math.max(duration, 1), currentTime + 4),
                isActive: true,
              };
              setStickers((prev) => [...prev, stk]);
              setSelectedStickerId(stk.id);
              showShortcutFeedback('Pasted clipboard image overlay');
            }
          };
          reader.readAsDataURL(blob);
          return;
        }
      }
      const textData = e.clipboardData?.getData('text/plain');
      if (textData && textData.includes('-->')) {
        const parsed = parseSubtitleContent(textData);
        if (parsed.length > 0) {
          setSubtitles((prev) => [...prev, ...parsed]);
          showShortcutFeedback(`Pasted ${parsed.length} caption cues`);
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [currentTime, duration, showShortcutFeedback]);

  // AutoVideoModifier Handlers
  const getAutomationCtx = useCallback((): AutomationExecutionContext => ({
    duration: duration || 10,
    videoWidth: videoMeta?.width || 1280,
    videoHeight: videoMeta?.height || 720,
    currentTime,
    primaryVideoUrl: videoMeta?.url,
    defaultHandle: preferences.defaultHandle,
  }), [duration, videoMeta?.width, videoMeta?.height, videoMeta?.url, currentTime, preferences.defaultHandle]);

  const handleAutoFixVideo = useCallback((): FrameTelemetry | null => {
    const video = videoRef.current;
    if (!video) return null;
    recordUndoState();
    const ctx = getAutomationCtx();
    const telemetry = sampleVideoTelemetry(video);
    const ops = buildIntelligentCleanSlatePlan(telemetry, ctx);
    const { state } = applyOperationSequence(buildPipelineState(), ops, ctx);
    const resolved = governAndResolvePipelineState(state, ctx.duration, 70);
    applyPipelineStateToReact(resolved);
    showShortcutFeedback('Auto-Fix Applied (Balance, Crop, Corners, Audio)');
    return telemetry;
  }, [recordUndoState, getAutomationCtx, buildPipelineState, applyPipelineStateToReact, showShortcutFeedback]);

  const handleApplyGenomeSeed = useCallback((config: AutoModifierConfig) => {
    recordUndoState();
    const ctx = getAutomationCtx();
    const base = createDefaultEditorState(ctx.duration, {
      zones,
      crop,
      filters,
      effects,
      background: canvasBg,
      settings,
      audio,
      texts,
      subtitles,
      subtitleStyle,
      stickers,
      videoLayers,
      audioLayers,
      markers,
      exportConfig,
    });
    const res = executeAutoVideoModify(base, ctx, config);
    applyPipelineStateToReact(res.finalState);
    showShortcutFeedback(`Applied ${config.genomeId.replace(/_/g, ' ')} (Seed ${res.seed})`);
    return {
      seed: res.seed,
      appliedLog: res.appliedLog,
      operations: res.operations,
    };
  }, [
    recordUndoState,
    getAutomationCtx,
    zones,
    crop,
    filters,
    effects,
    canvasBg,
    settings,
    audio,
    texts,
    subtitles,
    subtitleStyle,
    stickers,
    videoLayers,
    audioLayers,
    markers,
    exportConfig,
    applyPipelineStateToReact,
    showShortcutFeedback,
  ]);

  const handleRunLuckyDownload = useCallback(async (config: AutoModifierConfig) => {
    const video = videoRef.current;
    if (!video) return;
    recordUndoState();
    const ctx = getAutomationCtx();
    const telemetry = config.telemetry || sampleVideoTelemetry(video);
    const res = executeAutoVideoModify(buildPipelineState(), ctx, { ...config, telemetry });
    applyPipelineStateToReact(res.finalState);

    isCancelledRef.current = false;
    setActiveTask({
      taskType: 'compress',
      taskTitle: `Auto-Remixing & Exporting (Seed ${res.seed})`,
      isProcessing: true,
      progress: 5,
      elapsedSeconds: 0,
      etaSeconds: Math.round(ctx.duration * 0.9),
      currentStepMessage: res.appliedLog[0] || 'Rendering edited frames...',
    });

    try {
      const rendered = await exportVideoWithEdits({
        video,
        zones: res.finalState.zones,
        crop: res.finalState.crop,
        filters: res.finalState.filters,
        settings: res.finalState.settings,
        effects: res.finalState.effects,
        background: res.finalState.background,
        texts: res.finalState.texts,
        subtitles: res.finalState.subtitles,
        subtitleStyle: res.finalState.subtitleStyle,
        stickers: res.finalState.stickers,
        videoLayers: res.finalState.videoLayers,
        audioLayers: res.finalState.audioLayers,
        audio: res.finalState.audio,
        config: res.finalState.exportConfig,
        onProgress: (p) => {
          setActiveTask((prev) =>
            prev
              ? {
                  ...prev,
                  progress: p.progress,
                  etaSeconds: p.etaSeconds,
                  isProcessing: p.isExporting,
                  currentStepMessage: `Rendering frame ${p.currentFrame}/${p.totalFrames}`,
                }
              : null
          );
        },
        isCancelledRef,
      });

      if (rendered.url) {
        const outName = `${(videoMeta?.name || 'clip').replace(/\.[^/.]+$/, '')}_${config.genomeId}_seed${res.seed}.${rendered.filename.split('.').pop() || 'webm'}`;
        const a = document.createElement('a');
        a.href = rendered.url;
        a.download = outName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(rendered.url), 4000);
        recordExportEntry({
          filename: outName,
          sizeBytes: rendered.blob.size,
          format: res.finalState.exportConfig.format,
          aspectRatio: res.finalState.crop.aspectRatio,
          seed: res.seed,
          genomeId: config.genomeId,
        });
        const nextWeights = updateLocalTasteProfile(preferences.tasteWeights || {}, config.genomeId, 1);
        handleChangePreferences({ ...preferences, tasteWeights: nextWeights });
      }

      setActiveTask({
        taskType: 'compress',
        taskTitle: 'Auto-Remix Complete',
        isProcessing: false,
        progress: 100,
        elapsedSeconds: 0,
        etaSeconds: 0,
        currentStepMessage: `Downloaded remix (Seed ${res.seed})`,
      });
    } catch {
      if (!isCancelledRef.current) {
        setActiveTask((prev) =>
          prev ? { ...prev, isProcessing: false, error: 'Auto-remix export failed' } : null
        );
      }
    }
  }, [recordUndoState, getAutomationCtx, buildPipelineState, applyPipelineStateToReact, videoMeta?.name]);

  const handleRunBatchZipExport = useCallback(async (config: AutoModifierConfig, count: number) => {
    const video = videoRef.current;
    if (!video) return;
    const ctx = getAutomationCtx();
    const seeds = Array.from({ length: count }, (_, idx) => config.seed + idx * 313);
    const telemetry = config.telemetry || sampleVideoTelemetry(video);

    isCancelledRef.current = false;
    setActiveTask({
      taskType: 'split',
      taskTitle: `Generating ${count}x Auto-Remix Pack`,
      isProcessing: true,
      progress: 0,
      elapsedSeconds: 0,
      etaSeconds: Math.round(ctx.duration * count),
      currentStepMessage: `Preparing variant 1 of ${count}...`,
    });

    try {
      const pack = await runBatchRemixExport({
        video,
        baseName: videoMeta?.name || 'video',
        baseState: buildPipelineState(),
        ctx,
        genomeId: config.genomeId,
        intensityBudget: config.intensityBudget,
        locks: config.locks,
        seeds,
        telemetry,
        isCancelledRef,
        autoDownload: true,
        onProgress: ({ variantIndex, totalVariants, innerProgress }) => {
          const overall = Math.round(
            ((variantIndex + innerProgress.progress / 100) / Math.max(1, totalVariants)) * 100
          );
          setActiveTask((prev) =>
            prev
              ? {
                  ...prev,
                  progress: overall,
                  etaSeconds: innerProgress.etaSeconds,
                  currentStepMessage: `Rendering variant ${variantIndex + 1}/${totalVariants} (${innerProgress.progress}%)`,
                }
              : null
          );
        },
      });

      setActiveTask({
        taskType: 'split',
        taskTitle: `Exported ${count}x Remix Zip Pack`,
        isProcessing: false,
        progress: 100,
        elapsedSeconds: 0,
        etaSeconds: 0,
        currentStepMessage: `Downloaded ${pack.zipFilename} with audit_manifest.json`,
      });
    } catch {
      if (!isCancelledRef.current) {
        setActiveTask((prev) =>
          prev ? { ...prev, isProcessing: false, error: 'Batch remix export failed' } : null
        );
      }
    }
  }, [getAutomationCtx, videoMeta?.name, buildPipelineState]);

  const handleRunMultiAspectPackExport = useCallback(async (config: AutoModifierConfig) => {
    const video = videoRef.current;
    if (!video) return;
    const ctx = getAutomationCtx();
    const telemetry = config.telemetry || sampleVideoTelemetry(video);

    isCancelledRef.current = false;
    setActiveTask({
      taskType: 'split',
      taskTitle: 'Exporting 9:16 + 1:1 + 16:9 Pack',
      isProcessing: true,
      progress: 0,
      elapsedSeconds: 0,
      etaSeconds: Math.round(ctx.duration * 3),
      currentStepMessage: 'Preparing 9:16 vertical export...',
    });

    try {
      const pack = await runMultiAspectRemixExport({
        video,
        baseName: videoMeta?.name || 'video',
        baseState: buildPipelineState(),
        ctx,
        config: { ...config, telemetry },
        isCancelledRef,
        autoDownload: true,
        onProgress: ({ index, total, aspect, innerProgress }) => {
          const overall = Math.round(((index + innerProgress.progress / 100) / Math.max(1, total)) * 100);
          setActiveTask((prev) =>
            prev
              ? {
                  ...prev,
                  progress: overall,
                  etaSeconds: innerProgress.etaSeconds,
                  currentStepMessage: `Rendering ${aspect} (${index + 1}/${total}) - ${innerProgress.progress}%`,
                }
              : null
          );
        },
      });

      setActiveTask({
        taskType: 'split',
        taskTitle: 'Exported Multi-Aspect Zip Pack',
        isProcessing: false,
        progress: 100,
        elapsedSeconds: 0,
        etaSeconds: 0,
        currentStepMessage: `Downloaded ${pack.zipFilename}`,
      });
    } catch {
      if (!isCancelledRef.current) {
        setActiveTask((prev) =>
          prev ? { ...prev, isProcessing: false, error: 'Multi-aspect pack export failed' } : null
        );
      }
    }
  }, [getAutomationCtx, videoMeta?.name, buildPipelineState]);

  const handleGenerateSeedMatrix = useCallback((
    genomeId: StyleGenomeId,
    intensityBudget: number,
    locks: DomainLockConfig,
    seeds: number[]
  ): SeedMatrixTile[] => {
    const video = videoRef.current;
    if (!video) return [];
    const ctx = getAutomationCtx();
    const telemetry = sampleVideoTelemetry(video);
    return renderSeedMatrixSnapshots({
      video,
      baseState: buildPipelineState(),
      ctx,
      genomeId,
      intensityBudget,
      locks,
      seeds,
      telemetry,
    });
  }, [getAutomationCtx, buildPipelineState]);

  const handleExtractSharpestCover = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    const best = await findSharpestThumbnailFrame(video);
    if (best.pngBlob) {
      const url = URL.createObjectURL(best.pngBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(videoMeta?.name || 'clip').replace(/\.[^/.]+$/, '')}_best_cover.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      showShortcutFeedback(`Saved sharpest frame @ ${best.timestamp.toFixed(1)}s`);
    }
  }, [videoMeta?.name, showShortcutFeedback]);

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;

    setCurrentTime(video.currentTime);

    const trimEnd = settings.trimEnd > settings.trimStart ? settings.trimEnd : video.duration;
    if (loopTrim && video.currentTime >= trimEnd) {
      video.currentTime = settings.trimStart;
      video.play().catch(() => {});
    } else if (!loopTrim && video.currentTime >= trimEnd && isPlaying) {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;

    const dur = video.duration || 6;
    setDuration(dur);
    setSettings((prev) => ({
      ...prev,
      trimEnd: prev.trimEnd > 0 ? prev.trimEnd : dur,
    }));
    window.setTimeout(() => {
      if (videoRef.current && videoRef.current.readyState >= 2) {
        setFrameTelemetry(sampleVideoTelemetry(videoRef.current));
      }
    }, 180);
  };

  const handleAutoSceneCutMarkers = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !duration) return;
    const origTime = video.currentTime;
    const wasPlaying = !video.paused;
    if (wasPlaying) video.pause();
    const samples: Array<{ time: number; meanLuma: number }> = [];
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 48;
    probeCanvas.height = 27;
    const pCtx = probeCanvas.getContext('2d', { willReadFrequently: true });
    const count = Math.min(20, Math.max(6, Math.round(duration * 2)));
    for (let i = 0; i <= count; i++) {
      const t = (i / count) * duration;
      await new Promise<void>((res) => {
        const done = () => {
          video.removeEventListener('seeked', done);
          res();
        };
        video.addEventListener('seeked', done, { once: true });
        video.currentTime = t;
        window.setTimeout(done, 180);
      });
      if (pCtx && video.videoWidth) {
        pCtx.drawImage(video, 0, 0, 48, 27);
        const img = pCtx.getImageData(0, 0, 48, 27).data;
        let lSum = 0;
        for (let px = 0; px < img.length; px += 4) {
          lSum += img[px] * 0.299 + img[px + 1] * 0.587 + img[px + 2] * 0.114;
        }
        samples.push({ time: Number(t.toFixed(2)), meanLuma: lSum / (48 * 27) });
      }
    }
    video.currentTime = origTime;
    const cutTimes = detectSceneCutTimestamps(samples);
    if (cutTimes.length === 0) {
      showShortcutFeedback('No sharp scene cuts detected in clip');
    } else {
      const cutMarkers: TimelineMarker[] = cutTimes.map((t, idx) => ({
        id: `cut_${Date.now()}_${idx}`,
        time: t,
        label: `Cut ${idx + 1}`,
        color: '#06b6d4',
      }));
      setMarkers((prev) => [...prev, ...cutMarkers]);
      showShortcutFeedback(`Added ${cutMarkers.length} scene-cut chapter marker(s)`);
    }
  }, [duration, showShortcutFeedback]);

  const handleRunNaturalLanguagePrompt = useCallback((prompt: string) => {
    recordUndoState();
    const ctx = getAutomationCtx();
    const res = runNaturalLanguageAutoEdit({
      prompt,
      baseState: buildPipelineState(),
      ctx,
      intensityBudget: 75,
    });
    if (res.operations.length === 0) {
      showShortcutFeedback('No recognized edit keywords — try "moody 9:16 vocal under 8mb"');
      return;
    }
    applyPipelineStateToReact(res.finalState);
    showShortcutFeedback(`Applied: ${res.summary.slice(0, 2).join(' + ')}`);
  }, [recordUndoState, getAutomationCtx, buildPipelineState, applyPipelineStateToReact, showShortcutFeedback]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      const trimEnd = settings.trimEnd > settings.trimStart ? settings.trimEnd : duration;
      if (video.currentTime >= trimEnd) {
        video.currentTime = settings.trimStart;
      }
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleSeek = (time: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.max(0, Math.min(duration, time));
    setCurrentTime(video.currentTime);
  };

  const handleVideoLoaded = (data: {
    url: string;
    name: string;
    width: number;
    height: number;
    duration: number;
    sizeBytes?: number;
    presetZones?: WatermarkZone[];
  }) => {
    if (videoMeta?.url && videoMeta.url.startsWith('blob:')) {
      URL.revokeObjectURL(videoMeta.url);
    }

    setVideoMeta({
      name: data.name,
      duration: data.duration,
      width: data.width,
      height: data.height,
      aspectRatio: `${data.width}:${data.height}`,
      sizeBytes: data.sizeBytes,
      url: data.url,
    });

    setDuration(data.duration);
    setCurrentTime(0);
    setSettings((prev) => ({
      ...prev,
      trimStart: 0,
      trimEnd: data.duration,
    }));

    if (data.presetZones && data.presetZones.length > 0) {
      setZones(data.presetZones);
      setSelectedZoneId(data.presetZones[0].id);
    }
  };

  const handleLoadFile = useCallback((file: File) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = url;

    video.onloadedmetadata = () => {
      handleVideoLoaded({
        url,
        name: file.name,
        width: video.videoWidth || 1280,
        height: video.videoHeight || 720,
        duration: video.duration || 10,
        sizeBytes: file.size,
      });

      // Also add to merge list
      setMergeClips((prev) => [
        ...prev,
        {
          id: `clip_${Date.now()}`,
          name: file.name,
          url,
          duration: video.duration || 10,
          width: video.videoWidth || 1280,
          height: video.videoHeight || 720,
          sizeBytes: file.size,
          trimStart: 0,
          trimEnd: video.duration || 10,
          transition: 'none',
          transitionDuration: 1.0,
        },
      ]);
      showShortcutFeedback(`Loaded "${file.name}"`);
    };
  }, [showShortcutFeedback]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleLoadFile(file);
  };


  // Watermark management
  const handleAddZone = (type: WatermarkType) => {
    recordUndoState();
    const newZone: WatermarkZone = {
      id: `wm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: `${type.toUpperCase()} Box ${zones.length + 1}`,
      type,
      shape: 'rect',
      x: 35,
      y: 40,
      width: 30,
      height: 12,
      blurStrength: 20,
      mosaicSize: 14,
      inpaintDirection: 'auto',
      solidColor: '#0f172a',
      solidOpacity: 0.9,
      solidRadius: 8,
      text: preferences.defaultHandle || '@yourhandle',
      textColor: '#ffffff',
      textBgColor: '#000000',
      fontSize: 16,
      fontWeight: 'bold',
      fontFamily: '"Plus Jakarta Sans", sans-serif',
      startTime: 0,
      endTime: duration || 10,
      isActive: true,
    };
    setZones((prev) => [...prev, newZone]);
    setSelectedZoneId(newZone.id);
  };

  const handleUpdateZone = (id: string, updates: Partial<WatermarkZone>) => {
    setZones((prev) => prev.map((z) => (z.id === id ? { ...z, ...updates } : z)));
  };

  const handleDeleteZone = (id: string) => {
    recordUndoState();
    setZones((prev) => prev.filter((z) => z.id !== id));
    if (selectedZoneId === id) setSelectedZoneId(null);
  };

  const handleDuplicateZone = (id: string) => {
    const existing = zones.find((z) => z.id === id);
    if (!existing) return;
    recordUndoState();
    const duplicated: WatermarkZone = {
      ...existing,
      id: `wm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: `${existing.name} (Copy)`,
      x: Math.min(80, existing.x + 3),
      y: Math.min(80, existing.y + 3),
    };
    setZones((prev) => [...prev, duplicated]);
    setSelectedZoneId(duplicated.id);
    showShortcutFeedback('Box Duplicated');
  };

  const handleSmartAutoScan = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const detected = smartScanWatermarksFromVideo(video);
    if (detected.length === 0) {
      showShortcutFeedback('No corner logos detected at current frame');
      return;
    }
    recordUndoState();
    setZones((prev) => [...prev, ...detected]);
    setSelectedZoneId(detected[0].id);
    showShortcutFeedback(`Smart Scan found ${detected.length} corner region(s)`);
  }, [recordUndoState, showShortcutFeedback]);

  const handleAddMarker = useCallback(() => {
    const palette = ['#f59e0b', '#22d3ee', '#10b981', '#ec4899', '#818cf8'];
    const nextMarker: TimelineMarker = {
      id: `mk_${Date.now()}`,
      time: currentTime,
      label: `Chapter ${markers.length + 1}`,
      color: palette[markers.length % palette.length],
    };
    setMarkers((prev) => [...prev, nextMarker]);
    showShortcutFeedback(`Flag @ ${formatTimecode(currentTime)}`);
  }, [currentTime, markers.length, showShortcutFeedback]);

  const handleDeleteMarker = useCallback((id: string) => {
    setMarkers((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const handleRippleTrimLeft = useCallback(() => {
    recordUndoState();
    setSettings((prev) => ({
      ...prev,
      trimStart: Math.min(currentTime, (prev.trimEnd > 0 ? prev.trimEnd : duration) - 0.3),
    }));
    showShortcutFeedback(`Trimmed Left to ${formatTimecode(currentTime)}`);
  }, [currentTime, duration, recordUndoState, showShortcutFeedback]);

  const handleRippleTrimRight = useCallback(() => {
    recordUndoState();
    setSettings((prev) => ({
      ...prev,
      trimEnd: Math.max(currentTime, prev.trimStart + 0.3),
    }));
    showShortcutFeedback(`Trimmed Right to ${formatTimecode(currentTime)}`);
  }, [currentTime, recordUndoState, showShortcutFeedback]);

  const handleApplyProjectState = useCallback((state: ProjectState, label = 'Loaded Project') => {
    recordUndoState();
    if (state.zones) setZones(state.zones);
    if (state.crop) setCrop(state.crop);
    if (state.filters) setFilters(state.filters);
    if (state.effects) setEffects(state.effects);
    if (state.background) setCanvasBg(state.background);
    if (state.settings) setSettings(state.settings);
    if (state.audio) setAudio(state.audio);
    if (state.texts) setTexts(state.texts);
    if (state.subtitles) setSubtitles(state.subtitles);
    if (state.subtitleStyle) setSubtitleStyle(state.subtitleStyle);
    if (state.stickers) setStickers(state.stickers);
    if (state.videoLayers) setVideoLayers(state.videoLayers);
    if (state.audioLayers) setAudioLayers(state.audioLayers);
    if (state.markers) setMarkers(state.markers);
    showShortcutFeedback(label);
  }, [recordUndoState, showShortcutFeedback]);

  const handleExportCurrentProject = useCallback(() => {
    exportProjectFile(buildProjectState());
    showShortcutFeedback('Exported .vanishcut Project');
  }, [buildProjectState, showShortcutFeedback]);

  const handleImportProjectFromFile = useCallback(async (file: File) => {
    try {
      const parsed = await importProjectFile(file);
      handleApplyProjectState(parsed, `Loaded "${parsed.name}"`);
    } catch {
      showShortcutFeedback('Invalid .vanishcut file');
    }
  }, [handleApplyProjectState, showShortcutFeedback]);

  const handleApplyMacro = (macro: MacroRecipe) => {
    recordUndoState();
    const result = macro.apply({
      duration: duration || 10,
      videoWidth: videoMeta?.width || 1280,
      videoHeight: videoMeta?.height || 720,
      currentTime,
    });

    if (result.zones) {
      setZones(result.zones);
      if (result.zones.length > 0) setSelectedZoneId(result.zones[0].id);
    }
    if (result.crop) setCrop((prev) => ({ ...prev, ...result.crop }));
    if (result.filters) setFilters((prev) => ({ ...prev, ...result.filters }));
    if (result.effects) setEffects((prev) => ({ ...prev, ...result.effects }));
    if (result.background) setCanvasBg((prev) => ({ ...prev, ...result.background }));
    if (result.settings) setSettings((prev) => ({ ...prev, ...result.settings }));
    if (result.audio) setAudio((prev) => ({ ...prev, ...result.audio }));
    if (result.texts) setTexts((prev) => [...prev, ...result.texts!]);
    if (result.subtitles) setSubtitles(result.subtitles);
    if (result.mode) setStudioMode(result.mode);
    if (result.targetTab) setActiveTab(result.targetTab);

    showShortcutFeedback(`⚡ Macro: ${macro.name}`);
  };

  const handleApplyCustomMacro = (macro: CustomMacro) => {
    recordUndoState();
    if (macro.state.zones) setZones(macro.state.zones);
    if (macro.state.crop) setCrop(macro.state.crop);
    if (macro.state.filters) setFilters(macro.state.filters);
    if (macro.state.effects) setEffects(macro.state.effects);
    if (macro.state.background) setCanvasBg(macro.state.background);
    if (macro.state.settings) setSettings(macro.state.settings);
    if (macro.state.audio) setAudio(macro.state.audio);
    showShortcutFeedback(`⚡ Preset: ${macro.name}`);
  };

  const handleSaveCurrentAsMacro = (name: string, description: string) => {
    const newMacro: CustomMacro = {
      id: `custom_${Date.now()}`,
      name,
      description,
      timestamp: Date.now(),
      state: {
        zones,
        crop,
        filters,
        effects,
        background: canvasBg,
        settings,
        audio,
      },
    };
    setCustomMacros((prev) => {
      const updated = [newMacro, ...prev];
      try {
        localStorage.setItem('pro_video_editor_custom_macros', JSON.stringify(updated));
      } catch (e) {
        console.warn('Failed to save to localStorage:', e);
      }
      return updated;
    });
    showShortcutFeedback(`Saved Macro: ${name}`);
  };

  const handleDeleteCustomMacro = (id: string) => {
    setCustomMacros((prev) => {
      const updated = prev.filter((m) => m.id !== id);
      try {
        localStorage.setItem('pro_video_editor_custom_macros', JSON.stringify(updated));
      } catch (e) {
        console.warn('Failed to update localStorage:', e);
      }
      return updated;
    });
    showShortcutFeedback('Macro Removed');
  };

  const handleApplyPreset = (presetName: string) => {
    recordUndoState();
    const d = duration || 10;
    if (presetName === 'tiktok') {
      const z1: WatermarkZone = {
        id: `wm_tt1_${Date.now()}`,
        name: 'TikTok Top-Left Handle',
        type: 'blur',
        shape: 'rect',
        x: 5,
        y: 6,
        width: 44,
        height: 6,
        blurStrength: 24,
        mosaicSize: 14,
        inpaintDirection: 'auto',
        solidColor: '#000000',
        solidOpacity: 0.9,
        solidRadius: 8,
        text: '',
        textColor: '#ffffff',
        textBgColor: '#000000',
        fontSize: 16,
        fontWeight: 'bold',
        fontFamily: '"Plus Jakarta Sans", sans-serif',
        startTime: 0,
        endTime: d,
        isActive: true,
      };
      const z2: WatermarkZone = {
        id: `wm_tt2_${Date.now()}`,
        name: 'TikTok Bottom-Right Logo',
        type: 'inpaint',
        shape: 'rect',
        x: 50,
        y: 86,
        width: 44,
        height: 7,
        blurStrength: 20,
        mosaicSize: 14,
        inpaintDirection: 'auto',
        solidColor: '#000000',
        solidOpacity: 0.9,
        solidRadius: 8,
        text: '',
        textColor: '#ffffff',
        textBgColor: '#000000',
        fontSize: 16,
        fontWeight: 'bold',
        fontFamily: '"Plus Jakarta Sans", sans-serif',
        startTime: 0,
        endTime: d,
        isActive: true,
      };
      setZones((prev) => [...prev, z1, z2]);
      setSelectedZoneId(z1.id);
    }
  };

  // Text overlay handlers
  const handleAddText = () => {
    recordUndoState();
    const newText: TextOverlayItem = {
      id: `txt_${Date.now()}`,
      text: 'SAMPLE HEADLINE',
      x: 50,
      y: 35,
      fontSize: 24,
      fontFamily: 'Anton, sans-serif',
      color: '#ffffff',
      fontWeight: 'bold',
      strokeColor: '#000000',
      strokeWidth: 4,
      glowColor: '#6366f1',
      glowBlur: 10,
      animation: 'pop_bounce',
      startTime: currentTime,
      endTime: Math.min(duration, currentTime + 3.0),
      isActive: true,
    };
    setTexts((prev) => [...prev, newText]);
    setSelectedTextId(newText.id);
  };

  const handleUpdateText = (id: string, updates: Partial<TextOverlayItem>) => {
    setTexts((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
  };

  const handleDeleteText = (id: string) => {
    recordUndoState();
    setTexts((prev) => prev.filter((t) => t.id !== id));
    if (selectedTextId === id) setSelectedTextId(null);
  };

  // Sticker handlers
  const handleAddSticker = (
    category: StickerOverlayItem['category'],
    content: string,
    name: string
  ) => {
    recordUndoState();
    const newStk: StickerOverlayItem = {
      id: `stk_${Date.now()}`,
      name,
      category,
      content,
      x: 50,
      y: 50,
      width: 14,
      height: 14,
      rotation: 0,
      opacity: 1,
      startTime: currentTime,
      endTime: Math.min(duration, currentTime + 3.5),
      isActive: true,
    };
    setStickers((prev) => [...prev, newStk]);
    setSelectedStickerId(newStk.id);
  };

  const handleUpdateSticker = (id: string, updates: Partial<StickerOverlayItem>) => {
    setStickers((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
  };

  const handleDeleteSticker = (id: string) => {
    recordUndoState();
    setStickers((prev) => prev.filter((s) => s.id !== id));
    if (selectedStickerId === id) setSelectedStickerId(null);
  };

  // Video Layer Handlers
  const handleAddVideoLayer = (layer: VideoLayerItem) => {
    recordUndoState();
    setVideoLayers((prev) => [...prev, layer]);
    setSelectedVideoLayerId(layer.id);
    showShortcutFeedback(`Added ${layer.name}`);
  };

  const handleUpdateVideoLayer = (id: string, updates: Partial<VideoLayerItem>) => {
    setVideoLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...updates } : l)));
  };

  const handleDeleteVideoLayer = (id: string) => {
    recordUndoState();
    setVideoLayers((prev) => prev.filter((l) => l.id !== id));
    if (selectedVideoLayerId === id) setSelectedVideoLayerId(null);
    showShortcutFeedback('Video layer removed');
  };

  const handleReorderVideoLayers = (index: number, direction: 'up' | 'down') => {
    recordUndoState();
    setVideoLayers((prev) => reorderLayerArray(prev, index, direction));
    showShortcutFeedback(`Moved layer ${direction}`);
  };

  // Audio Layer Handlers
  const handleAddAudioLayer = (layer: AudioLayerItem) => {
    recordUndoState();
    setAudioLayers((prev) => [...prev, layer]);
    setSelectedAudioLayerId(layer.id);
    showShortcutFeedback(`Added ${layer.name}`);
  };

  const handleUpdateAudioLayer = (id: string, updates: Partial<AudioLayerItem>) => {
    setAudioLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...updates } : l)));
  };

  const handleDeleteAudioLayer = (id: string) => {
    recordUndoState();
    setAudioLayers((prev) => prev.filter((l) => l.id !== id));
    if (selectedAudioLayerId === id) setSelectedAudioLayerId(null);
    showShortcutFeedback('Audio track removed');
  };

  // Snapshot frame
  const handleCaptureSnapshot = () => {
    const canvas = document.querySelector('main canvas') as HTMLCanvasElement;
    if (canvas) {
      downloadCanvasSnapshot(canvas, videoMeta?.name || 'video_snapshot', 'png');
      showShortcutFeedback('Clean frame snapshot saved!');
    }
  };

  // Delete / Unload current video and reset canvas project
  const handleDeleteCurrentVideo = useCallback(() => {
    if (videoMeta?.url && videoMeta.url.startsWith('blob:')) {
      URL.revokeObjectURL(videoMeta.url);
    }
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.src = '';
    }
    setVideoMeta(null);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setZones([]);
    setSelectedZoneId(null);
    setTexts([]);
    setSelectedTextId(null);
    setStickers([]);
    setSelectedStickerId(null);
    setSubtitles([]);
    setVideoLayers([]);
    setSelectedVideoLayerId(null);
    setAudioLayers([]);
    setSelectedAudioLayerId(null);
    multiTrackAudio.dispose();
    setUndoStack([]);
    setRedoStack([]);
    setSettings((prev) => ({
      ...prev,
      trimStart: 0,
      trimEnd: 0,
      rotation: 0,
      flipHorizontal: false,
      flipVertical: false,
      playbackRate: 1,
    }));
    showShortcutFeedback('Video Removed & Project Cleared');
  }, [videoMeta, showShortcutFeedback]);

  // Format timecode for context menu and HUD
  const formatTimecode = (seconds: number): string => {
    if (isNaN(seconds) || seconds < 0) return '00:00.00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
  };

  // Add watermark zone at exact cursor position from context menu
  const handleAddZoneAtPos = (type: 'blur' | 'inpaint' | 'mosaic' | 'text', x: number, y: number) => {
    recordUndoState();
    const newZone: WatermarkZone = {
      id: `wm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: `${type.toUpperCase()} Box ${zones.length + 1}`,
      type,
      shape: 'rect',
      x: Math.max(0, Math.min(80, x - 10)),
      y: Math.max(0, Math.min(80, y - 5)),
      width: 20,
      height: 10,
      blurStrength: 20,
      mosaicSize: 14,
      inpaintDirection: 'auto',
      solidColor: '#0f172a',
      solidOpacity: 0.9,
      solidRadius: 8,
      text: '@yourhandle',
      textColor: '#ffffff',
      textBgColor: '#000000',
      fontSize: 16,
      fontWeight: 'bold',
      fontFamily: '"Plus Jakarta Sans", sans-serif',
      startTime: 0,
      endTime: duration || 10,
      isActive: true,
    };
    setZones((prev) => [...prev, newZone]);
    setSelectedZoneId(newZone.id);
    showShortcutFeedback(`Added ${type.toUpperCase()} Box`);
  };

  // Clean edge crop for borders
  const handleCleanEdgeCrop = () => {
    recordUndoState();
    setCrop({
      enabled: true,
      aspectRatio: 'free',
      x: 4,
      y: 4,
      width: 92,
      height: 92,
      zoom: 1,
      panX: 0,
      panY: 0,
    });
    showShortcutFeedback('Auto-Trimmed 4% Edge Borders');
  };

  // Drag and drop video file anywhere onto window
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const videoFile = Array.from(files).find((f) => f.type.startsWith('video/'));
      if (videoFile) {
        handleLoadFile(videoFile);
      }
    }
  };

  // Global Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (isCommandPaletteOpen) setIsCommandPaletteOpen(false);
        if (isSettingsOpen) setIsSettingsOpen(false);
        if (contextMenuPos) setContextMenuPos(null);
        if (isShortcutsModalOpen) setIsShortcutsModalOpen(false);
        if (isDeleteModalOpen) setIsDeleteModalOpen(false);
        if (selectedZoneId) setSelectedZoneId(null);
        if (selectedTextId) setSelectedTextId(null);
        if (selectedStickerId) setSelectedStickerId(null);
        if (selectedVideoLayerId) setSelectedVideoLayerId(null);
        if (selectedAudioLayerId) setSelectedAudioLayerId(null);
        if (isInput) target.blur();
        return;
      }

      // Open Settings: Ctrl+, / Cmd+,
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setIsSettingsOpen((prev) => !prev);
        return;
      }

      // Quick Command Palette: Ctrl+K / Cmd+K
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }

      // CapCut / Premiere Split: Ctrl+B
      if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        setStudioMode('split');
        setMobileDrawerExpanded(true);
        showShortcutFeedback(`Split Mode @ ${formatTimecode(currentTime)}`);
        return;
      }

      if (isInput) return;

      // Play / Pause toggle: Space, K
      if (e.code === 'Space' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        togglePlay();
        showShortcutFeedback(isPlaying ? 'Paused' : 'Playing');
        return;
      }

      // Shuttle Controls: J (Rewind 1s), L (Forward 1s)
      if (e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        handleSeek(Math.max(0, currentTime - 1));
        showShortcutFeedback('-1.0s');
        return;
      }
      if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        handleSeek(Math.min(duration, currentTime + 1));
        showShortcutFeedback('+1.0s');
        return;
      }

      // Arrow Seek: Left / Right
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const delta = e.shiftKey ? 5 : e.altKey ? 1 / 30 : 1;
        handleSeek(Math.max(0, currentTime - delta));
        showShortcutFeedback(`-${delta < 1 ? '1 frame' : delta + 's'}`);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const delta = e.shiftKey ? 5 : e.altKey ? 1 / 30 : 1;
        handleSeek(Math.min(duration, currentTime + delta));
        showShortcutFeedback(`+${delta < 1 ? '1 frame' : delta + 's'}`);
        return;
      }

      // Trim In & Out points
      if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        setSettings((prev) => ({ ...prev, trimStart: currentTime }));
        showShortcutFeedback(`Trim In: ${formatTimecode(currentTime)}`);
        return;
      }
      if (e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        setSettings((prev) => ({ ...prev, trimEnd: currentTime }));
        showShortcutFeedback(`Trim Out: ${formatTimecode(currentTime)}`);
        return;
      }

      // Ripple Trim In [Q] & Out [W]
      if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        handleRippleTrimLeft();
        return;
      }
      if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        handleRippleTrimRight();
        return;
      }

      // Add Timeline Marker Flag [F]
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleAddMarker();
        return;
      }

      // Split Video at Playhead: S (or Premiere C razor when preset = premiere)
      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setStudioMode('split');
        setMobileDrawerExpanded(true);
        showShortcutFeedback(`Split Mode @ ${formatTimecode(currentTime)}`);
        return;
      }

      // Delete selected item / zone / layer: Delete or Backspace
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedZoneId) {
          e.preventDefault();
          handleDeleteZone(selectedZoneId);
          showShortcutFeedback('Zone Deleted');
        } else if (selectedTextId) {
          e.preventDefault();
          handleDeleteText(selectedTextId);
          showShortcutFeedback('Text Deleted');
        } else if (selectedStickerId) {
          e.preventDefault();
          handleDeleteSticker(selectedStickerId);
          showShortcutFeedback('Sticker Deleted');
        } else if (selectedVideoLayerId) {
          e.preventDefault();
          handleDeleteVideoLayer(selectedVideoLayerId);
          showShortcutFeedback('Video Layer Deleted');
        } else if (selectedAudioLayerId) {
          e.preventDefault();
          handleDeleteAudioLayer(selectedAudioLayerId);
          showShortcutFeedback('Audio Track Deleted');
        }
        return;
      }

      // Undo / Redo
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
          showShortcutFeedback('Redo');
        } else {
          handleUndo();
          showShortcutFeedback('Undo');
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        handleRedo();
        showShortcutFeedback('Redo');
        return;
      }

      // Split Compare Toggle: C (unless Premiere razor preset uses C to split)
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        if (preferences.keymapPreset === 'premiere') {
          setStudioMode('split');
          setMobileDrawerExpanded(true);
          showShortcutFeedback(`Split Mode @ ${formatTimecode(currentTime)}`);
        } else {
          setShowSplitCompare((prev) => !prev);
          showShortcutFeedback(!showSplitCompare ? 'Compare On' : 'Compare Off');
        }
        return;
      }

      if (preferences.keymapPreset === 'premiere' && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        setStudioMode('editor');
        showShortcutFeedback('Select Tool (Editor)');
        return;
      }

      // Macros Panel: Shift+M (check before lowercase M)
      if (e.shiftKey && (e.key === 'M' || e.key === 'm')) {
        e.preventDefault();
        setActiveTab('macros');
        setMobileDrawerExpanded(true);
        showShortcutFeedback('Macros Panel');
        return;
      }

      // Toggle Audio Mute: M
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setAudio((prev) => {
          const nextMuted = !prev.isMuted;
          showShortcutFeedback(nextMuted ? 'Audio Muted' : 'Audio Unmuted');
          return { ...prev, isMuted: nextMuted };
        });
        return;
      }

      // Capture Snapshot: P
      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        handleCaptureSnapshot();
        return;
      }

      // Add New Watermark Zone: N
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        handleAddZone('blur');
        showShortcutFeedback('Added Blur Box');
        return;
      }

      // Export Video Modal: E
      if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        if (videoMeta) setIsExportModalOpen(true);
        return;
      }

      // Duplicate Zone: Ctrl+D
      if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D')) {
        if (selectedZoneId) {
          e.preventDefault();
          handleDuplicateZone(selectedZoneId);
          return;
        }
      }

      // Upload / Replace Video: U
      if (e.key === 'u' || e.key === 'U') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }

      // Shortcuts Modal: ?
      if (e.key === '?') {
        e.preventDefault();
        setIsShortcutsModalOpen((prev) => !prev);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isPlaying,
    currentTime,
    duration,
    contextMenuPos,
    isShortcutsModalOpen,
    isDeleteModalOpen,
    isSettingsOpen,
    selectedZoneId,
    selectedTextId,
    selectedStickerId,
    selectedVideoLayerId,
    selectedAudioLayerId,
    isCommandPaletteOpen,
    showSplitCompare,
    videoMeta,
    audio,
    preferences.keymapPreset,
    togglePlay,
    handleSeek,
    handleRippleTrimLeft,
    handleRippleTrimRight,
    handleAddMarker,
    handleDeleteZone,
    handleDeleteText,
    handleDeleteSticker,
    handleDeleteVideoLayer,
    handleDeleteAudioLayer,
    handleUndo,
    handleRedo,
    showShortcutFeedback,
  ]);


  // Multi-Video Merging Runner
  const handleExecuteMerge = async () => {
    if (mergeClips.length < 2) return;
    isCancelledRef.current = false;

    setActiveTask({
      taskType: 'merge',
      taskTitle: `Merging ${mergeClips.length} Videos`,
      isProcessing: true,
      progress: 0,
      elapsedSeconds: 0,
      etaSeconds: 8,
      currentStepMessage: 'Initializing multi-clip timeline sequence...',
    });

    try {
      await mergeMultipleVideoClips({
        clips: mergeClips,
        resolution: (systemSpecs?.recommendedResolution as '720p' | '1080p') || '1080p',
        fps: 30,
        onProgress: (p) => setActiveTask(p),
        isCancelledRef,
      });
    } catch (err) {
      if (!isCancelledRef.current) {
        console.error('Merge error:', err);
        setActiveTask((prev) => (prev ? { ...prev, isProcessing: false, error: 'Merge operation failed' } : null));
      }
    }
  };

  // Split Video Runner
  const handleExecuteSplit = async (segments: SplitSegment[]) => {
    const video = videoRef.current;
    if (!video) return;

    isCancelledRef.current = false;
    setActiveTask({
      taskType: 'split',
      taskTitle: `Splitting Video into ${segments.length} Parts`,
      isProcessing: true,
      progress: 0,
      elapsedSeconds: 0,
      etaSeconds: Math.round(duration * 0.8),
      currentStepMessage: 'Preparing video segmentation...',
    });

    try {
      await splitVideoIntoMultipleSegments({
        video,
        segments,
        fps: 30,
        onProgress: (p) => setActiveTask(p),
        isCancelledRef,
      });
    } catch (err) {
      if (!isCancelledRef.current) {
        setActiveTask((prev) => (prev ? { ...prev, isProcessing: false, error: 'Split operation failed' } : null));
      }
    }
  };

  // Compress & Resize Runner
  const handleExecuteCompress = async (targetSizeMb: number, resolution: '480p' | '720p' | '1080p') => {
    const video = videoRef.current;
    if (!video) return;

    isCancelledRef.current = false;
    setActiveTask({
      taskType: 'compress',
      taskTitle: `Compressing to < ${targetSizeMb} MB (${resolution})`,
      isProcessing: true,
      progress: 0,
      elapsedSeconds: 0,
      etaSeconds: Math.round(duration * 0.6),
      currentStepMessage: 'Calculating target bitrate and downscaling frames...',
    });

    try {
      await compressAndResizeVideo({
        video,
        targetSizeMb,
        targetResolution: resolution,
        fps: 30,
        onProgress: (p) => setActiveTask(p),
        isCancelledRef,
      });
    } catch (err) {
      if (!isCancelledRef.current) {
        setActiveTask((prev) => (prev ? { ...prev, isProcessing: false, error: 'Compression failed' } : null));
      }
    }
  };

  // Video Export execution with optional Screen Wake Lock
  const handleStartExport = async () => {
    const video = videoRef.current;
    if (!video) return;

    let wakeSentinel: { release?: () => Promise<void> } | null = null;
    if (preferences.wakeLockOnExport && 'wakeLock' in navigator) {
      try {
        wakeSentinel = await (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release?: () => Promise<void> }> } }).wakeLock.request('screen');
        setWakeLockActive(true);
      } catch {}
    }

    isCancelledRef.current = false;
    setExportProgress({
      isExporting: true,
      progress: 0,
      etaSeconds: 5,
      currentFrame: 0,
      totalFrames: 100,
    });

    try {
      const result = await exportVideoWithEdits({
        video,
        zones,
        crop,
        filters,
        settings,
        effects,
        background: canvasBg,
        texts,
        subtitles,
        subtitleStyle,
        stickers,
        videoLayers,
        audioLayers,
        audio,
        config: exportConfig,
        onProgress: (p) => setExportProgress(p),
        isCancelledRef,
      });
      recordExportEntry({
        filename: result.filename,
        sizeBytes: result.blob.size,
        format: exportConfig.format,
        aspectRatio: crop.aspectRatio,
      });
    } catch (err: unknown) {
      if (!isCancelledRef.current) {
        setExportProgress((prev) => ({
          ...prev,
          isExporting: false,
          error: (err as Error)?.message || 'Export error occurred.',
        }));
      }
    } finally {
      setWakeLockActive(false);
      wakeSentinel?.release?.().catch(() => {});
    }
  };

  // Quick 1-tap sample video loader for fast testing on mobile & desktop
  const handleLoadQuickSample = async (sampleId: string) => {
    const sample = SAMPLE_OPTIONS.find((s) => s.id === sampleId);
    if (!sample) return;
    try {
      setLoadingSampleId(sampleId);
      const res = await generateSampleVideoBlob(sample.id);
      const presetZones: WatermarkZone[] = sample.recommendedWatermarkZones.map((z, idx) => ({
        id: `wm_preset_${Date.now()}_${idx}`,
        name: z.name,
        type: z.type,
        x: z.x,
        y: z.y,
        width: z.width,
        height: z.height,
        blurStrength: 20,
        mosaicSize: 14,
        inpaintDirection: 'auto',
        solidColor: '#000000',
        solidOpacity: 0.9,
        solidRadius: 8,
        text: z.text || '@mybrand',
        textColor: '#ffffff',
        textBgColor: '#000000',
        fontSize: 16,
        fontWeight: 'bold',
        fontFamily: '"Plus Jakarta Sans", sans-serif',
        startTime: 0,
        endTime: res.duration,
        isActive: true,
      }));

      handleVideoLoaded({
        url: res.url,
        name: `${sample.title}.webm`,
        width: res.width,
        height: res.height,
        duration: res.duration,
        presetZones,
      });
    } catch (err) {
      console.error('Failed to load sample clip:', err);
    } finally {
      setLoadingSampleId(null);
    }
  };

  // Tool Tabs list for Desktop Sidebar
  const DESKTOP_TABS = [
    { id: 'watermarks', label: 'Erase', icon: Droplet },
    { id: 'layers', label: 'Layers', icon: Layers },
    { id: 'crop', label: 'Crop', icon: Crop },
    { id: 'background', label: 'Frame', icon: Maximize },
    { id: 'filters', label: 'Filters', icon: Sliders },
    { id: 'effects', label: 'Lens FX', icon: Wand2 },
    { id: 'text', label: 'Text/SRT', icon: Type },
    { id: 'stickers', label: 'Stickers', icon: Smile },
    { id: 'speed', label: 'Speed', icon: Gauge },
    { id: 'audio', label: 'Audio', icon: Volume2 },
    { id: 'macros', label: 'Macros', icon: Zap },
    { id: 'samples', label: 'Clips', icon: Film },
  ] as const;

  // Comprehensive Mobile Tool Dock (All 16 editing features 1-tap accessible)
  const ALL_MOBILE_TOOLS = [
    { id: 'watermarks', label: 'Erase', icon: Droplet, tab: 'watermarks' as const },
    { id: 'automix', label: 'AutoMix', icon: Sparkles, tab: 'automix' as const },
    { id: 'layers', label: 'Layers', icon: Layers, tab: 'layers' as const },
    { id: 'crop', label: 'Crop', icon: Crop, tab: 'crop' as const },
    { id: 'background', label: 'Frame', icon: Maximize, tab: 'background' as const },
    { id: 'filters', label: 'Filters', icon: Sliders, tab: 'filters' as const },
    { id: 'effects', label: 'Lens FX', icon: Wand2, tab: 'effects' as const },
    { id: 'text', label: 'Text/SRT', icon: Type, tab: 'text' as const },
    { id: 'stickers', label: 'Stickers', icon: Smile, tab: 'stickers' as const },
    { id: 'speed', label: 'Speed', icon: Gauge, tab: 'speed' as const },
    { id: 'audio', label: 'Audio', icon: Volume2, tab: 'audio' as const },
    { id: 'macros', label: 'Macros', icon: Zap, tab: 'macros' as const },
    { id: 'merge', label: 'Merge', icon: SplitSquareVertical, isMode: 'merge' as const },
    { id: 'split', label: 'Split', icon: Split, isMode: 'split' as const },
    { id: 'compress', label: 'Compress', icon: Minimize2, isMode: 'compress' as const },
    { id: 'samples', label: 'Clips', icon: Film, tab: 'samples' as const },
  ];

  // Shared Tool Panel Content (rendered identically in Desktop Sidebar and Mobile Bottom Drawer)
  const renderToolContent = () => {
    if (studioMode === 'editor') {
      switch (activeTab) {
        case 'watermarks':
          return (
            <WatermarkPanel
              zones={zones}
              selectedZoneId={selectedZoneId}
              onSelectZone={setSelectedZoneId}
              onAddZone={handleAddZone}
              onUpdateZone={handleUpdateZone}
              onDeleteZone={handleDeleteZone}
              onDuplicateZone={handleDuplicateZone}
              onSmartAutoScan={handleSmartAutoScan}
              onMirrorZonesX={() => {
                recordUndoState();
                setZones((prev) => prev.map(mirrorZoneLayoutX));
                showShortcutFeedback('Mirrored watermark zones across X axis');
              }}
              onClampZonesBounds={() => {
                recordUndoState();
                setZones((prev) => prev.map(clampViewportZoneBounds));
                showShortcutFeedback('Clamped all zones inside frame bounds');
              }}
              onApplyPreset={handleApplyPreset}
              currentTime={currentTime}
              duration={duration}
            />
          );
        case 'layers':
          return (
            <LayerManagerPanel
              videoLayers={videoLayers}
              onAddVideoLayer={handleAddVideoLayer}
              onUpdateVideoLayer={handleUpdateVideoLayer}
              onDeleteVideoLayer={handleDeleteVideoLayer}
              onReorderVideoLayers={handleReorderVideoLayers}
              audioLayers={audioLayers}
              onAddAudioLayer={handleAddAudioLayer}
              onUpdateAudioLayer={handleUpdateAudioLayer}
              onDeleteAudioLayer={handleDeleteAudioLayer}
              currentTime={currentTime}
              duration={duration}
              zones={zones}
              texts={texts}
              stickers={stickers}
            />
          );
        case 'crop':
          return (
            <CropPanel
              crop={crop}
              onChangeCrop={(c) => {
                recordUndoState();
                setCrop(c);
              }}
              videoWidth={videoMeta?.width || 1280}
              videoHeight={videoMeta?.height || 720}
            />
          );
        case 'background':
          return (
            <CanvasBackgroundPanel
              crop={crop}
              onChangeCrop={setCrop}
              background={canvasBg}
              onChangeBackground={setCanvasBg}
            />
          );
        case 'filters':
          return <FilterPanel filters={filters} onChangeFilters={setFilters} />;
        case 'effects':
          return (
            <VisualEffectsPanel
              effects={effects}
              onChangeEffects={setEffects}
              filters={filters}
              onChangeFilters={setFilters}
            />
          );
        case 'text':
          return (
            <TextSubtitlePanel
              texts={texts}
              onAddText={handleAddText}
              onUpdateText={handleUpdateText}
              onDeleteText={handleDeleteText}
              selectedTextId={selectedTextId}
              onSelectText={setSelectedTextId}
              subtitles={subtitles}
              onChangeSubtitles={setSubtitles}
              subtitleStyle={subtitleStyle}
              onChangeSubtitleStyle={setSubtitleStyle}
              onQuickAddHeadline={(headline) => {
                recordUndoState();
                const id = `txt_hook_${Date.now()}`;
                setTexts((prev) => [
                  ...prev,
                  {
                    id,
                    text: headline,
                    x: 50,
                    y: 22,
                    fontSize: 22,
                    fontFamily: 'Anton, sans-serif',
                    color: '#fde047',
                    fontWeight: '900',
                    strokeColor: '#000000',
                    strokeWidth: 4,
                    animation: 'pop_bounce',
                    startTime: 0,
                    endTime: Math.min(duration || 10, 3.2),
                    isActive: true,
                  },
                ]);
                setSelectedTextId(id);
              }}
              currentTime={currentTime}
              duration={duration}
            />
          );
        case 'stickers':
          return (
            <StickerLibraryPanel
              stickers={stickers}
              onAddSticker={handleAddSticker}
              onUpdateSticker={handleUpdateSticker}
              onDeleteSticker={handleDeleteSticker}
              selectedStickerId={selectedStickerId}
              onSelectSticker={setSelectedStickerId}
              currentTime={currentTime}
              duration={duration}
            />
          );
        case 'speed':
          return (
            <SpeedAudioPanel
              settings={settings}
              onChangeSettings={setSettings}
            />
          );
        case 'audio':
          return (
            <AudioToolsPanel
              audio={audio}
              onChangeAudio={setAudio}
              videoRef={videoRef}
              videoUrl={videoMeta?.url}
              currentTime={currentTime}
              duration={duration}
              onAddAudioLayer={handleAddAudioLayer}
              onApplySilenceSpeedRamp={(curve) => {
                recordUndoState();
                setSettings((prev) => ({ ...prev, speedRampCurve: curve }));
                showShortcutFeedback('Applied 2.0x speed ramp across silences');
              }}
              onSeek={handleSeek}
            />
          );
        case 'automix':
          return (
            <AutoRemixPanel
              hasVideo={!!videoMeta}
              onAutoFixVideo={handleAutoFixVideo}
              onApplyGenomeSeed={handleApplyGenomeSeed}
              onRunLuckyDownload={handleRunLuckyDownload}
              onRunBatchZipExport={handleRunBatchZipExport}
              onRunMultiAspectPackExport={handleRunMultiAspectPackExport}
              onSetTargetSizeMb={(mb) => setExportConfig((prev) => ({ ...prev, targetSizeMb: mb }))}
              onGenerateSeedMatrix={handleGenerateSeedMatrix}
              onApplySeedTile={(tile) => {
                recordUndoState();
                applyPipelineStateToReact(tile.state);
                showShortcutFeedback(`Applied Seed ${tile.seed}`);
              }}
              onImportPlanOperations={(ops, loadedSeed) => {
                recordUndoState();
                const ctx = getAutomationCtx();
                const res = applyOperationSequence(buildPipelineState(), ops, ctx);
                applyPipelineStateToReact(governAndResolvePipelineState(res.state, ctx.duration, 80));
                showShortcutFeedback(`Loaded Plan JSON (Seed ${loadedSeed})`);
              }}
              onExtractSharpestCover={handleExtractSharpestCover}
              onPromoteCurrentAsMacro={handleSaveCurrentAsMacro}
              tasteWeights={preferences.tasteWeights}
              exportHistory={exportHistory}
            />
          );
        case 'macros':
          return (
            <MacroPanel
              onApplyMacro={handleApplyMacro}
              onApplyCustomMacro={handleApplyCustomMacro}
              onSaveCurrentAsMacro={handleSaveCurrentAsMacro}
              customMacros={customMacros}
              onDeleteCustomMacro={handleDeleteCustomMacro}
              currentTime={currentTime}
              duration={duration}
            />
          );
        case 'samples':
          return <SampleClipsPanel onLoadVideo={handleVideoLoaded} />;
        default:
          return null;
      }
    } else if (studioMode === 'merge') {
      return (
        <MergeVideosPanel
          clips={mergeClips}
          onAddClips={(newClips) => setMergeClips((prev) => [...prev, ...newClips])}
          onUpdateClip={(id, updates) =>
            setMergeClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)))
          }
          onRemoveClip={(id) => setMergeClips((prev) => prev.filter((c) => c.id !== id))}
          onReorderClips={(from, to) => {
            const updated = [...mergeClips];
            const [moved] = updated.splice(from, 1);
            updated.splice(to, 0, moved);
            setMergeClips(updated);
          }}
          onStartMerge={handleExecuteMerge}
        />
      );
    } else if (studioMode === 'split') {
      return (
        <SplitVideoPanel
          duration={duration}
          currentTime={currentTime}
          onStartSplit={handleExecuteSplit}
          markers={markers}
        />
      );
    } else if (studioMode === 'compress') {
      return (
        <CompressResizePanel
          duration={duration}
          videoWidth={videoMeta?.width || 1280}
          videoHeight={videoMeta?.height || 720}
          sizeBytes={videoMeta?.sizeBytes}
          onStartCompress={handleExecuteCompress}
        />
      );
    }
    return null;
  };

  // 80+ Searchable 1-Click Fast Actions for Command Palette (⌘K)
  const commandActions = useMemo<CommandAction[]>(() => {
    const list: CommandAction[] = [
      // --- Erase & Watermarks ---
      {
        id: 'cmd_add_blur',
        title: 'Add Blur Erase Zone',
        subtitle: 'Creates a Gaussian blur region to obscure logos/text',
        category: 'Erase & Watermarks',
        keywords: ['blur', 'watermark', 'erase', 'remove', 'logo', 'box'],
        shortcut: 'N',
        icon: Droplet,
        execute: () => {
          handleAddZone('blur');
          showShortcutFeedback('Added Blur Erase Zone');
        },
      },
      {
        id: 'cmd_add_mosaic',
        title: 'Add Mosaic Pixelate Zone',
        subtitle: 'Conceals watermark with 8-bit retro pixel blocks',
        category: 'Erase & Watermarks',
        keywords: ['mosaic', 'pixelate', 'pixels', 'censor', 'watermark'],
        icon: Sparkles,
        execute: () => {
          handleAddZone('mosaic');
          showShortcutFeedback('Added Mosaic Censor Zone');
        },
      },
      {
        id: 'cmd_add_inpaint',
        title: 'Add Inpaint Edge Blending Box',
        subtitle: 'Interpolates surrounding pixels for seamless object vanishing',
        category: 'Erase & Watermarks',
        keywords: ['inpaint', 'blend', 'seamless', 'content aware', 'vanish'],
        icon: Wand2,
        execute: () => {
          handleAddZone('inpaint');
          showShortcutFeedback('Added Inpaint Zone');
        },
      },
      {
        id: 'cmd_add_solid',
        title: 'Add Solid Color Patch',
        subtitle: 'Covers watermark with custom color bar or box',
        category: 'Erase & Watermarks',
        keywords: ['solid', 'color', 'patch', 'box', 'bar', 'cover'],
        icon: Square,
        execute: () => {
          handleAddZone('solid');
          showShortcutFeedback('Added Solid Color Box');
        },
      },
      {
        id: 'cmd_add_text_zone',
        title: 'Add Custom Brand Handle Tag',
        subtitle: 'Replaces watermark with your username or social handle',
        category: 'Erase & Watermarks',
        keywords: ['handle', 'username', 'brand', 'replace', 'tag', 'text'],
        icon: Type,
        execute: () => {
          handleAddZone('text');
          showShortcutFeedback('Added Brand Tag');
        },
      },
      {
        id: 'cmd_clean_edge_crop',
        title: 'Auto-Trim 4% Border Edge Watermarks',
        subtitle: 'Instantly crops black bars and border logos in 1-click',
        category: 'Erase & Watermarks',
        keywords: ['border', 'edge', 'black bar', 'trim', 'crop', 'clean'],
        icon: Crop,
        execute: handleCleanEdgeCrop,
      },
      {
        id: 'cmd_clear_all_zones',
        title: 'Clear All Watermark Zones',
        subtitle: 'Removes all active blur, mosaic, and overlay boxes',
        category: 'Erase & Watermarks',
        keywords: ['clear', 'remove all', 'delete all', 'reset', 'watermarks'],
        icon: Trash2,
        execute: () => {
          recordUndoState();
          setZones([]);
          setSelectedZoneId(null);
          showShortcutFeedback('All watermark zones cleared');
        },
      },

      // --- Aspect Ratios (1-Click Re-framing) ---
      {
        id: 'cmd_aspect_9_16',
        title: 'Aspect: 9:16 Vertical (TikTok, Reels, Shorts)',
        subtitle: 'Optimal 1080x1920 mobile portrait crop',
        category: 'Aspect Ratios',
        keywords: ['tiktok', 'reels', 'shorts', 'vertical', '9:16', 'portrait', 'mobile'],
        icon: Crop,
        execute: () => {
          recordUndoState();
          setCrop({
            enabled: true,
            aspectRatio: '9:16',
            x: 21.875,
            y: 0,
            width: 56.25,
            height: 100,
            zoom: 1,
            panX: 0,
            panY: 0,
          });
          showShortcutFeedback('9:16 Vertical Crop Applied');
        },
      },
      {
        id: 'cmd_aspect_16_9',
        title: 'Aspect: 16:9 Landscape (YouTube, Desktop)',
        subtitle: 'Standard widescreen 1920x1080 horizontal frame',
        category: 'Aspect Ratios',
        keywords: ['youtube', 'landscape', '16:9', 'horizontal', 'desktop', 'wide'],
        icon: Crop,
        execute: () => {
          recordUndoState();
          setCrop({
            enabled: true,
            aspectRatio: '16:9',
            x: 0,
            y: 0,
            width: 100,
            height: 100,
            zoom: 1,
            panX: 0,
            panY: 0,
          });
          showShortcutFeedback('16:9 Landscape Applied');
        },
      },
      {
        id: 'cmd_aspect_1_1',
        title: 'Aspect: 1:1 Square (Instagram Feed)',
        subtitle: 'Square 1080x1080 aspect ratio',
        category: 'Aspect Ratios',
        keywords: ['instagram', 'square', '1:1', 'feed', 'post'],
        icon: Crop,
        execute: () => {
          recordUndoState();
          setCrop({
            enabled: true,
            aspectRatio: '1:1',
            x: 21.875,
            y: 0,
            width: 56.25,
            height: 100,
            zoom: 1,
            panX: 0,
            panY: 0,
          });
          showShortcutFeedback('1:1 Square Crop Applied');
        },
      },
      {
        id: 'cmd_aspect_4_5',
        title: 'Aspect: 4:5 Portrait (Instagram Feed)',
        subtitle: 'Maximized height vertical feed crop 1080x1350',
        category: 'Aspect Ratios',
        keywords: ['instagram', 'portrait', '4:5', 'feed'],
        icon: Crop,
        execute: () => {
          recordUndoState();
          setCrop({
            enabled: true,
            aspectRatio: '4:5',
            x: 10,
            y: 0,
            width: 80,
            height: 100,
            zoom: 1,
            panX: 0,
            panY: 0,
          });
          showShortcutFeedback('4:5 Portrait Applied');
        },
      },
      {
        id: 'cmd_aspect_21_9',
        title: 'Aspect: 21:9 Cinematic Ultrawide',
        subtitle: 'Anamorphic widescreen cinema letterbox',
        category: 'Aspect Ratios',
        keywords: ['cinematic', 'ultrawide', '21:9', 'movie', 'film', 'letterbox'],
        icon: Crop,
        execute: () => {
          recordUndoState();
          setCrop({
            enabled: true,
            aspectRatio: '21:9',
            x: 0,
            y: 15,
            width: 100,
            height: 70,
            zoom: 1,
            panX: 0,
            panY: 0,
          });
          showShortcutFeedback('21:9 Ultrawide Applied');
        },
      },
      {
        id: 'cmd_aspect_original',
        title: 'Reset Aspect Ratio (Original Full View)',
        subtitle: 'Disables cropping and restores source dimensions',
        category: 'Aspect Ratios',
        keywords: ['original', 'reset crop', 'full', 'native'],
        icon: Maximize,
        execute: () => {
          recordUndoState();
          setCrop({
            enabled: false,
            aspectRatio: 'original',
            x: 0,
            y: 0,
            width: 100,
            height: 100,
            zoom: 1,
            panX: 0,
            panY: 0,
          });
          showShortcutFeedback('Restored Original Aspect');
        },
      },

      // --- Color Grades ---
      {
        id: 'cmd_filter_vivid',
        title: 'Color Grade: Vivid Pop Boost',
        subtitle: 'Saturated energetic tones for viral social videos',
        category: 'Color Grades',
        keywords: ['vivid', 'pop', 'bright', 'saturated', 'viral', 'filter'],
        icon: Sliders,
        execute: () => {
          recordUndoState();
          setFilters({
            preset: 'vivid',
            brightness: 105,
            contrast: 115,
            saturation: 135,
            sepia: 0,
            hueRotate: 0,
            blur: 0,
            temperature: 5,
            tint: 0,
            vibrance: 25,
          });
          showShortcutFeedback('Vivid Color Boost Applied');
        },
      },
      {
        id: 'cmd_filter_teal_orange',
        title: 'Color Grade: Cinematic Teal & Orange',
        subtitle: 'Hollywood blockbuster complementary color contrast',
        category: 'Color Grades',
        keywords: ['teal', 'orange', 'cinematic', 'hollywood', 'movie', 'grade'],
        icon: Sliders,
        execute: () => {
          recordUndoState();
          setFilters({
            preset: 'teal_orange',
            brightness: 98,
            contrast: 120,
            saturation: 110,
            sepia: 12,
            hueRotate: 15,
            blur: 0,
            temperature: 10,
            tint: -5,
            vibrance: 15,
          });
          showShortcutFeedback('Teal & Orange Applied');
        },
      },
      {
        id: 'cmd_filter_vintage',
        title: 'Color Grade: Vintage 90s Film',
        subtitle: 'Faded warm analog aesthetic with nostalgic patina',
        category: 'Color Grades',
        keywords: ['vintage', 'retro', '90s', 'analog', 'nostalgia', 'film'],
        icon: Sliders,
        execute: () => {
          recordUndoState();
          setFilters({
            preset: 'vintage',
            brightness: 102,
            contrast: 95,
            saturation: 85,
            sepia: 38,
            hueRotate: -5,
            blur: 0,
            temperature: 15,
            tint: 8,
            vibrance: -10,
          });
          showShortcutFeedback('Vintage 90s Film Applied');
        },
      },
      {
        id: 'cmd_filter_bw',
        title: 'Color Grade: Noir High-Contrast B&W',
        subtitle: 'Dramatic monochrome with deep shadows and highlights',
        category: 'Color Grades',
        keywords: ['bw', 'black and white', 'monochrome', 'noir', 'greyscale'],
        icon: Sliders,
        execute: () => {
          recordUndoState();
          setFilters({
            preset: 'noir',
            brightness: 100,
            contrast: 130,
            saturation: 0,
            sepia: 0,
            hueRotate: 0,
            blur: 0,
            temperature: 0,
            tint: 0,
            vibrance: 0,
          });
          showShortcutFeedback('Noir B&W Applied');
        },
      },
      {
        id: 'cmd_filter_cyberpunk',
        title: 'Color Grade: Cyberpunk Cold Neon',
        subtitle: 'Futuristic electric blues and magenta hues',
        category: 'Color Grades',
        keywords: ['cyberpunk', 'neon', 'blue', 'future', 'scifi'],
        icon: Sliders,
        execute: () => {
          recordUndoState();
          setFilters({
            preset: 'cyberpunk',
            brightness: 105,
            contrast: 125,
            saturation: 140,
            sepia: 0,
            hueRotate: 175,
            blur: 0,
            temperature: -25,
            tint: 20,
            vibrance: 35,
          });
          showShortcutFeedback('Cyberpunk Neon Applied');
        },
      },
      {
        id: 'cmd_filter_reset',
        title: 'Reset Color Grading (Neutral)',
        subtitle: 'Restores neutral zeroed balance',
        category: 'Color Grades',
        keywords: ['reset filter', 'normal', 'neutral', 'flat'],
        icon: Sliders,
        execute: () => {
          recordUndoState();
          setFilters({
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
          });
          showShortcutFeedback('Color Grading Reset');
        },
      },

      // --- Visual FX ---
      {
        id: 'cmd_fx_vignette',
        title: 'Lens FX: Vignette Corner Falloff',
        subtitle: 'Focuses viewer attention on the center action',
        category: 'Visual FX',
        keywords: ['vignette', 'corner', 'shadow', 'lens', 'focus'],
        icon: Wand2,
        execute: () => {
          recordUndoState();
          setEffects((prev) => ({ ...prev, vignette: 45 }));
          showShortcutFeedback('Vignette Applied');
        },
      },
      {
        id: 'cmd_fx_grain',
        title: 'Lens FX: 35mm Analog Film Grain',
        subtitle: 'Subtle procedural grain texture removes digital sterility',
        category: 'Visual FX',
        keywords: ['grain', 'film grain', '35mm', 'texture', 'analog'],
        icon: Wand2,
        execute: () => {
          recordUndoState();
          setEffects((prev) => ({ ...prev, filmGrain: 35 }));
          showShortcutFeedback('35mm Film Grain Applied');
        },
      },
      {
        id: 'cmd_fx_chroma',
        title: 'Lens FX: Chromatic Aberration Fringe',
        subtitle: 'Prismatic RGB color splitting on high contrast edges',
        category: 'Visual FX',
        keywords: ['chromatic', 'aberration', 'rgb', 'fringe', 'lens', 'prism'],
        icon: Wand2,
        execute: () => {
          recordUndoState();
          setEffects((prev) => ({ ...prev, chromaticAberration: 25 }));
          showShortcutFeedback('Chromatic Aberration Applied');
        },
      },
      {
        id: 'cmd_fx_scanlines',
        title: 'Lens FX: Toggle Retro CRT Scanlines',
        subtitle: 'Horizontal scanline overlay resembling classic CRT displays',
        category: 'Visual FX',
        keywords: ['scanlines', 'crt', 'retro', 'tv', 'arcade'],
        icon: Wand2,
        execute: () => {
          recordUndoState();
          setEffects((prev) => {
            const next = !prev.scanlines;
            showShortcutFeedback(next ? 'CRT Scanlines Enabled' : 'Scanlines Disabled');
            return { ...prev, scanlines: next };
          });
        },
      },
      {
        id: 'cmd_fx_bloom',
        title: 'Lens FX: Dreamy Bloom & Soft Glow',
        subtitle: 'Ethereal highlight bloom for dreamscapes and music videos',
        category: 'Visual FX',
        keywords: ['bloom', 'glow', 'dreamy', 'soft', 'diffuse', 'highlights'],
        icon: Wand2,
        execute: () => {
          recordUndoState();
          setEffects((prev) => ({ ...prev, bloom: 40 }));
          showShortcutFeedback('Bloom Glow Applied');
        },
      },
      {
        id: 'cmd_fx_invert',
        title: 'Lens FX: Toggle Color Inversion',
        subtitle: 'Photographic negative color invert effect',
        category: 'Visual FX',
        keywords: ['invert', 'negative', 'xray', 'flip colors'],
        icon: Wand2,
        execute: () => {
          recordUndoState();
          setEffects((prev) => {
            const next = !prev.invert;
            showShortcutFeedback(next ? 'Colors Inverted' : 'Color Invert Disabled');
            return { ...prev, invert: next };
          });
        },
      },
      {
        id: 'cmd_fx_reset',
        title: 'Reset All Visual FX',
        subtitle: 'Disables vignette, grain, bloom, and scanlines',
        category: 'Visual FX',
        keywords: ['reset fx', 'clear fx', 'remove effects'],
        icon: Wand2,
        execute: () => {
          recordUndoState();
          setEffects({
            vignette: 0,
            filmGrain: 0,
            chromaticAberration: 0,
            scanlines: false,
            bloom: 0,
            invert: false,
          });
          showShortcutFeedback('Visual FX Cleared');
        },
      },

      // --- Audio & EQ ---
      {
        id: 'cmd_audio_mute',
        title: 'Audio: Toggle Mute',
        subtitle: 'Instantly silences or restores original audio',
        category: 'Audio & EQ',
        keywords: ['mute', 'silence', 'audio', 'sound', 'volume'],
        shortcut: 'M',
        icon: VolumeX,
        execute: () => {
          setAudio((prev) => {
            const next = !prev.isMuted;
            showShortcutFeedback(next ? 'Audio Muted' : 'Audio Unmuted');
            return { ...prev, isMuted: next };
          });
        },
      },
      {
        id: 'cmd_audio_eq_bass',
        title: 'Audio EQ: Bass Boost Preset',
        subtitle: 'Deep low-end rumble boost (+6dB @ 80Hz)',
        category: 'Audio & EQ',
        keywords: ['bass', 'boost', 'subwoofer', 'lows', 'eq'],
        icon: Volume2,
        execute: () => {
          setAudio((prev) => ({ ...prev, eqPreset: 'bass_boost' }));
          showShortcutFeedback('Bass Boost EQ Applied');
        },
      },
      {
        id: 'cmd_audio_eq_vocal',
        title: 'Audio EQ: Vocal Enhancer Preset',
        subtitle: 'Boosts dialogue and vocal clarity (1kHz - 3kHz)',
        category: 'Audio & EQ',
        keywords: ['vocal', 'dialogue', 'speech', 'voice', 'clarity', 'eq'],
        icon: Volume2,
        execute: () => {
          setAudio((prev) => ({ ...prev, eqPreset: 'vocal_boost' }));
          showShortcutFeedback('Vocal Enhancer EQ Applied');
        },
      },
      {
        id: 'cmd_audio_fade_in',
        title: 'Audio: Add 2s Smooth Fade In',
        subtitle: 'Gradually ramps volume from silence',
        category: 'Audio & EQ',
        keywords: ['fade in', 'ramp', 'smooth', 'audio intro'],
        icon: Volume2,
        execute: () => {
          setAudio((prev) => ({ ...prev, fadeInDuration: 2.0 }));
          showShortcutFeedback('2s Fade In Applied');
        },
      },
      {
        id: 'cmd_audio_fade_out',
        title: 'Audio: Add 2s Smooth Fade Out',
        subtitle: 'Gradually drops volume to zero at conclusion',
        category: 'Audio & EQ',
        keywords: ['fade out', 'outro', 'smooth', 'ending'],
        icon: Volume2,
        execute: () => {
          setAudio((prev) => ({ ...prev, fadeOutDuration: 2.0 }));
          showShortcutFeedback('2s Fade Out Applied');
        },
      },
      {
        id: 'cmd_audio_boost_150',
        title: 'Audio Volume Boost: 150%',
        subtitle: 'Amplifies quiet dialogue and recordings',
        category: 'Audio & EQ',
        keywords: ['boost volume', 'loud', 'amplify', 'gain'],
        icon: Volume2,
        execute: () => {
          setAudio((prev) => ({ ...prev, volume: 1.5, isMuted: false }));
          showShortcutFeedback('Volume Boosted to 150%');
        },
      },

      // --- Speed & Time ---
      {
        id: 'cmd_speed_1x',
        title: 'Speed: Normal (1.0x)',
        subtitle: 'Real-time 100% playback rate',
        category: 'Speed & Time',
        keywords: ['normal', '1x', '100%', 'realtime', 'speed'],
        icon: Gauge,
        execute: () => {
          setSettings((prev) => ({ ...prev, playbackRate: 1.0 }));
          showShortcutFeedback('Speed: 1.0x (Normal)');
        },
      },
      {
        id: 'cmd_speed_slow_mo',
        title: 'Speed: Smooth Slow-Mo (0.5x)',
        subtitle: 'Half-speed dramatic playback',
        category: 'Speed & Time',
        keywords: ['slow', 'slowmo', 'slow-motion', 'half speed', '0.5x'],
        icon: Gauge,
        execute: () => {
          setSettings((prev) => ({ ...prev, playbackRate: 0.5 }));
          showShortcutFeedback('Speed: 0.5x (Slow-Mo)');
        },
      },
      {
        id: 'cmd_speed_fast_15',
        title: 'Speed: Fast-Forward (1.5x)',
        subtitle: '1.5x brisk playback',
        category: 'Speed & Time',
        keywords: ['fast', 'fast forward', '1.5x'],
        icon: Gauge,
        execute: () => {
          setSettings((prev) => ({ ...prev, playbackRate: 1.5 }));
          showShortcutFeedback('Speed: 1.5x');
        },
      },
      {
        id: 'cmd_speed_2x',
        title: 'Speed: Double Speed (2.0x)',
        subtitle: 'Double speed dynamic playback',
        category: 'Speed & Time',
        keywords: ['2x', 'double speed', 'fast'],
        icon: Gauge,
        execute: () => {
          setSettings((prev) => ({ ...prev, playbackRate: 2.0 }));
          showShortcutFeedback('Speed: 2.0x');
        },
      },
      {
        id: 'cmd_trim_in',
        title: 'Set Trim In Point at Playhead',
        subtitle: 'Sets video start boundary to current timecode',
        category: 'Speed & Time',
        keywords: ['trim in', 'in point', 'cut start', 'start boundary'],
        shortcut: 'I',
        icon: Scissors,
        execute: () => {
          setSettings((prev) => ({ ...prev, trimStart: currentTime }));
          showShortcutFeedback(`Trim In: ${formatTimecode(currentTime)}`);
        },
      },
      {
        id: 'cmd_trim_out',
        title: 'Set Trim Out Point at Playhead',
        subtitle: 'Sets video end boundary to current timecode',
        category: 'Speed & Time',
        keywords: ['trim out', 'out point', 'cut end', 'end boundary'],
        shortcut: 'O',
        icon: Scissors,
        execute: () => {
          setSettings((prev) => ({ ...prev, trimEnd: currentTime }));
          showShortcutFeedback(`Trim Out: ${formatTimecode(currentTime)}`);
        },
      },

      // --- Transforms ---
      {
        id: 'cmd_rotate_90',
        title: 'Rotate 90° Clockwise',
        subtitle: 'Turns canvas clockwise',
        category: 'Transforms',
        keywords: ['rotate', '90 degrees', 'turn', 'orientation'],
        icon: RotateCw,
        execute: () => {
          recordUndoState();
          setSettings((prev) => ({ ...prev, rotation: (prev.rotation + 90) % 360 }));
          showShortcutFeedback('Rotated 90°');
        },
      },
      {
        id: 'cmd_rotate_180',
        title: 'Rotate 180° Upside Down',
        subtitle: 'Flips upside down 180 degrees',
        category: 'Transforms',
        keywords: ['rotate 180', 'upside down', 'flip'],
        icon: RotateCw,
        execute: () => {
          recordUndoState();
          setSettings((prev) => ({ ...prev, rotation: (prev.rotation + 180) % 360 }));
          showShortcutFeedback('Rotated 180°');
        },
      },
      {
        id: 'cmd_flip_h',
        title: 'Flip Horizontal (Mirror Selfie)',
        subtitle: 'Flips video left-to-right to fix selfie lens reflection',
        category: 'Transforms',
        keywords: ['flip horizontal', 'mirror', 'selfie', 'reflect'],
        icon: FlipHorizontal,
        execute: () => {
          recordUndoState();
          setSettings((prev) => ({ ...prev, flipHorizontal: !prev.flipHorizontal }));
          showShortcutFeedback('Flipped Horizontally');
        },
      },
      {
        id: 'cmd_flip_v',
        title: 'Flip Vertical (Invert Axes)',
        subtitle: 'Flips canvas along vertical axis',
        category: 'Transforms',
        keywords: ['flip vertical', 'invert axis'],
        icon: FlipVertical,
        execute: () => {
          recordUndoState();
          setSettings((prev) => ({ ...prev, flipVertical: !prev.flipVertical }));
          showShortcutFeedback('Flipped Vertically');
        },
      },

      // --- Canvas Backdrop ---
      {
        id: 'cmd_bg_blur',
        title: 'Backdrop: Blurred Video Ambient',
        subtitle: 'Pills or letterboxed areas filled with soft blurred video frame',
        category: 'Canvas Backdrop',
        keywords: ['backdrop', 'ambient', 'blur', 'background', 'fill'],
        icon: Maximize,
        execute: () => {
          recordUndoState();
          setCanvasBg({
            type: 'blur_video',
            color: '#000000',
            gradient: '',
            blurAmount: 25,
          });
          showShortcutFeedback('Ambient Video Backdrop');
        },
      },
      {
        id: 'cmd_bg_black',
        title: 'Backdrop: Solid Pitch Black Fill',
        subtitle: 'Clean high contrast black padding',
        category: 'Canvas Backdrop',
        keywords: ['black', 'solid', 'backdrop', 'letterbox'],
        icon: Square,
        execute: () => {
          recordUndoState();
          setCanvasBg({
            type: 'solid',
            color: '#000000',
            gradient: '',
            blurAmount: 0,
          });
          showShortcutFeedback('Solid Black Backdrop');
        },
      },
      {
        id: 'cmd_bg_indigo',
        title: 'Backdrop: Deep Indigo Gradient',
        subtitle: 'Sophisticated modern dark gradient background',
        category: 'Canvas Backdrop',
        keywords: ['gradient', 'indigo', 'modern', 'backdrop'],
        icon: Palette,
        execute: () => {
          recordUndoState();
          setCanvasBg({
            type: 'gradient',
            color: '#000000',
            gradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
            blurAmount: 0,
          });
          showShortcutFeedback('Indigo Gradient Backdrop');
        },
      },

      // --- Multi-Track Layers & Overlays (Tools & Export category) ---
      {
        id: 'cmd_layer_pip_bottom_right',
        title: 'Add PiP: Reaction Cam (Bottom-Right)',
        subtitle: 'Picture-in-picture video overlay positioned bottom-right',
        category: 'Tools & Export',
        keywords: ['pip', 'picture in picture', 'reaction', 'camera', 'overlay', 'layer'],
        icon: Video,
        execute: () => {
          recordUndoState();
          const safeDur = duration || 10;
          const newL: VideoLayerItem = {
            id: `vlayer_${Date.now()}`,
            name: `Reaction Cam ${videoLayers.length + 1}`,
            type: 'pip_video',
            url: videoMeta?.url || '',
            startTime: Math.max(0, currentTime),
            endTime: Math.min(safeDur, currentTime + 6),
            x: 68,
            y: 62,
            width: 28,
            height: 32,
            opacity: 0.95,
            blendMode: 'normal',
            borderRadius: 14,
            borderWidth: 2,
            borderColor: '#6366f1',
            hasShadow: true,
            isMuted: true,
            volume: 0.8,
            isActive: true,
          };
          setVideoLayers((prev) => [...prev, newL]);
          setSelectedVideoLayerId(newL.id);
          setActiveTab('layers');
          showShortcutFeedback('Added PiP Reaction Cam');
        },
      },
      {
        id: 'cmd_layer_pip_top_left',
        title: 'Add PiP: Gameplay Cam (Top-Left)',
        subtitle: 'Picture-in-picture video overlay positioned top-left',
        category: 'Tools & Export',
        keywords: ['pip', 'gameplay', 'facecam', 'top left', 'overlay', 'layer'],
        icon: Video,
        execute: () => {
          recordUndoState();
          const safeDur = duration || 10;
          const newL: VideoLayerItem = {
            id: `vlayer_${Date.now()}`,
            name: `Gameplay Cam ${videoLayers.length + 1}`,
            type: 'pip_video',
            url: videoMeta?.url || '',
            startTime: Math.max(0, currentTime),
            endTime: Math.min(safeDur, currentTime + 6),
            x: 5,
            y: 6,
            width: 28,
            height: 32,
            opacity: 0.95,
            blendMode: 'normal',
            borderRadius: 14,
            borderWidth: 2,
            borderColor: '#06b6d4',
            hasShadow: true,
            isMuted: true,
            volume: 0.8,
            isActive: true,
          };
          setVideoLayers((prev) => [...prev, newL]);
          setSelectedVideoLayerId(newL.id);
          setActiveTab('layers');
          showShortcutFeedback('Added PiP Gameplay Cam');
        },
      },
      {
        id: 'cmd_audio_bgm_lofi',
        title: 'Add Offline BGM: Lo-Fi Chill Synthesizer',
        subtitle: 'Relaxed Rhodes chord progression generated locally in browser',
        category: 'Tools & Export',
        keywords: ['lofi', 'bgm', 'music', 'chill', 'procedural', 'audio track'],
        icon: Music,
        execute: () => {
          recordUndoState();
          const safeDur = duration || 10;
          const newA: AudioLayerItem = {
            id: `alayer_${Date.now()}`,
            name: 'Lo-Fi Chill Synthesizer',
            type: 'bgm',
            presetMusic: 'lofi_chill',
            volume: 0.65,
            isMuted: false,
            isSolo: false,
            fadeIn: 1.5,
            fadeOut: 1.5,
            startTime: 0,
            endTime: safeDur,
            loop: true,
            isActive: true,
          };
          setAudioLayers((prev) => [...prev, newA]);
          setSelectedAudioLayerId(newA.id);
          showShortcutFeedback('Added Lo-Fi Chill BGM Track');
        },
      },
      {
        id: 'cmd_audio_bgm_synthwave',
        title: 'Add Offline BGM: Synthwave Pulse',
        subtitle: '80s arpeggiated bassline synthesized in browser',
        category: 'Tools & Export',
        keywords: ['synthwave', '80s', 'retro', 'pulse', 'synth', 'music', 'bgm'],
        icon: Music,
        execute: () => {
          recordUndoState();
          const safeDur = duration || 10;
          const newA: AudioLayerItem = {
            id: `alayer_${Date.now()}`,
            name: 'Synthwave Pulse BGM',
            type: 'bgm',
            presetMusic: 'synthwave_retro',
            volume: 0.6,
            isMuted: false,
            isSolo: false,
            fadeIn: 1.0,
            fadeOut: 1.5,
            startTime: 0,
            endTime: safeDur,
            loop: true,
            isActive: true,
          };
          setAudioLayers((prev) => [...prev, newA]);
          setSelectedAudioLayerId(newA.id);
          showShortcutFeedback('Added Synthwave Pulse Track');
        },
      },
      {
        id: 'cmd_audio_bgm_cinematic',
        title: 'Add Offline BGM: Cinematic Drone',
        subtitle: 'Deep atmospheric drone for documentary / travel videos',
        category: 'Tools & Export',
        keywords: ['cinematic', 'drone', 'ambient', 'atmospheric', 'music', 'bgm'],
        icon: Music,
        execute: () => {
          recordUndoState();
          const safeDur = duration || 10;
          const newA: AudioLayerItem = {
            id: `alayer_${Date.now()}`,
            name: 'Cinematic Drone BGM',
            type: 'bgm',
            presetMusic: 'cinematic_epic',
            volume: 0.7,
            isMuted: false,
            isSolo: false,
            fadeIn: 2.0,
            fadeOut: 2.0,
            startTime: 0,
            endTime: safeDur,
            loop: true,
            isActive: true,
          };
          setAudioLayers((prev) => [...prev, newA]);
          setSelectedAudioLayerId(newA.id);
          showShortcutFeedback('Added Cinematic Drone Track');
        },
      },
      {
        id: 'cmd_open_layers',
        title: 'Open Multi-Track Layer Studio',
        subtitle: 'Manage PiP overlays, blend modes, audio tracks, and z-index',
        category: 'Tools & Export',
        keywords: ['layers', 'multitrack', 'tracks', 'stack', 'pip', 'audio'],
        icon: Layers,
        execute: () => {
          setActiveTab('layers');
          setMobileDrawerExpanded(true);
        },
      },

      // --- Tools & Export ---
      {
        id: 'cmd_export_video',
        title: 'Export Video / GIF with All Edits',
        subtitle: 'Opens export modal (MP4, WebM, animated GIF)',
        category: 'Tools & Export',
        keywords: ['export', 'render', 'save', 'download', 'mp4', 'gif', 'webm'],
        shortcut: 'E',
        icon: Download,
        execute: () => {
          if (videoMeta) setIsExportModalOpen(true);
          else showShortcutFeedback('Upload a video first');
        },
      },
      {
        id: 'cmd_split_mode',
        title: 'Split & Cut Video Mode',
        subtitle: 'Break long video into social segment clips',
        category: 'Tools & Export',
        keywords: ['split', 'cut', 'segments', 'chunks', 'parts'],
        shortcut: 'S',
        icon: Split,
        execute: () => {
          setStudioMode('split');
          setMobileDrawerExpanded(true);
        },
      },
      {
        id: 'cmd_merge_mode',
        title: 'Merge Multiple Video Clips',
        subtitle: 'Concatenate multiple clips into one single video',
        category: 'Tools & Export',
        keywords: ['merge', 'combine', 'concatenate', 'join', 'clips'],
        icon: SplitSquareVertical,
        execute: () => {
          setStudioMode('merge');
          setMobileDrawerExpanded(true);
        },
      },
      {
        id: 'cmd_compress_mode',
        title: 'Compress Video Under Messaging Limits',
        subtitle: 'Compress video under Discord 8MB or WhatsApp 16MB limits',
        category: 'Tools & Export',
        keywords: ['compress', 'resize', 'discord', 'whatsapp', 'shrink', 'size'],
        icon: Minimize2,
        execute: () => {
          setStudioMode('compress');
          setMobileDrawerExpanded(true);
        },
      },
      {
        id: 'cmd_split_compare',
        title: 'Toggle Split Screen Compare',
        subtitle: 'Shows live interactive slider between original & edited frame',
        category: 'Tools & Export',
        keywords: ['compare', 'before after', 'split screen', 'slider'],
        shortcut: 'C',
        icon: SplitSquareVertical,
        execute: () => {
          setShowSplitCompare((prev) => {
            const next = !prev;
            showShortcutFeedback(next ? 'Compare Mode ON' : 'Compare Mode OFF');
            return next;
          });
        },
      },
      {
        id: 'cmd_capture_snapshot',
        title: 'Capture Clean Frame Snapshot',
        subtitle: 'Downloads high-res PNG frame directly to device',
        category: 'Tools & Export',
        keywords: ['snapshot', 'frame', 'screenshot', 'png', 'photo', 'camera'],
        shortcut: 'P',
        icon: Camera,
        execute: handleCaptureSnapshot,
      },
      {
        id: 'cmd_open_macros',
        title: 'Open Predefined Macros Panel',
        subtitle: 'One-click automatic watermark detection and styling recipes',
        category: 'Tools & Export',
        keywords: ['macros', 'automate', 'recipes', 'presets', 'quick'],
        shortcut: 'Shift+M',
        icon: Zap,
        execute: () => {
          setActiveTab('macros');
          setMobileDrawerExpanded(true);
        },
      },
      {
        id: 'cmd_system_specs',
        title: 'Open Hardware Diagnostics & Config',
        subtitle: 'View detected CPU cores, RAM, and GPU encoding tier',
        category: 'Tools & Export',
        keywords: ['hardware', 'diagnostics', 'specs', 'cpu', 'gpu', 'ram', 'tier'],
        icon: Cpu,
        execute: () => setIsSystemModalOpen(true),
      },
      {
        id: 'cmd_shortcuts_guide',
        title: 'View Keyboard Shortcuts Guide',
        subtitle: 'Browse all fast navigation and editing hotkeys',
        category: 'Tools & Export',
        keywords: ['keyboard', 'shortcuts', 'hotkeys', 'keys', 'guide', 'help'],
        shortcut: '?',
        icon: Keyboard,
        execute: () => setIsShortcutsModalOpen(true),
      },
      {
        id: 'cmd_upload_video',
        title: 'Upload Video from Device',
        subtitle: 'Load MP4, WebM, MOV, or MKV file from computer or phone',
        category: 'Tools & Export',
        keywords: ['upload', 'load', 'import', 'open', 'file'],
        shortcut: 'U',
        icon: Upload,
        execute: () => fileInputRef.current?.click(),
      },
      {
        id: 'cmd_smart_scan_wm',
        title: 'Smart Auto-Scan Watermarks (4 Corners)',
        subtitle: 'Detects bright overlays/handles on corners and masks them automatically',
        category: 'Erase & Watermarks',
        keywords: ['auto', 'scan', 'detect', 'watermark', 'corner', 'smart'],
        icon: Scan,
        execute: handleSmartAutoScan,
      },
      {
        id: 'cmd_add_marker',
        title: 'Add Timeline Chapter Marker Flag',
        subtitle: 'Drops a timeline bookmark & YouTube chapter flag at playhead',
        category: 'Speed & Time',
        keywords: ['marker', 'flag', 'chapter', 'bookmark', 'youtube'],
        shortcut: 'F',
        icon: Flag,
        execute: handleAddMarker,
      },
      {
        id: 'cmd_export_gif',
        title: 'Export as 256-Color Animated GIF',
        subtitle: 'Opens export modal preconfigured for offline animated GIF output',
        category: 'Tools & Export',
        keywords: ['gif', 'animated', 'meme', 'loop', 'export'],
        icon: Sparkles,
        execute: () => {
          setExportConfig((prev) => ({ ...prev, format: 'gif' }));
          if (videoMeta) setIsExportModalOpen(true);
        },
      },
      {
        id: 'cmd_save_project',
        title: 'Save Editable .vanishcut Project File',
        subtitle: 'Download editable timeline, zones, layers, and effects backup',
        category: 'Tools & Export',
        keywords: ['save', 'project', 'backup', 'vanishcut', 'json'],
        icon: Save,
        execute: handleExportCurrentProject,
      },
      {
        id: 'cmd_open_automix',
        title: 'Open AutoVideoModifier Studio & Batch Pack',
        subtitle: 'Style genomes, domain locks, 4-seed matrix preview, and multi-variant zip export',
        category: 'Tools & Export',
        keywords: ['automix', 'auto', 'random', 'remix', 'genome', 'seed', 'batch', 'zip'],
        icon: Sparkles,
        execute: () => {
          setStudioMode('editor');
          setActiveTab('automix');
          setMobileDrawerExpanded(true);
        },
      },
      {
        id: 'cmd_smart_autofix_all',
        title: '1-Tap Auto-Fix Video (Exposure, Borders, Corners, Audio)',
        subtitle: 'Analyzes frame telemetry and automatically balances color, crop, corner shields, and EQ',
        category: 'Tools & Export',
        keywords: ['autofix', 'fix', 'enhance', 'balance', 'smart', 'auto'],
        icon: Wand2,
        execute: () => {
          if (videoMeta) handleAutoFixVideo();
          else showShortcutFeedback('Upload a video first');
        },
      },
      {
        id: 'cmd_open_settings',
        title: 'Open Studio Preferences, 9 Themes & Offline Cache',
        subtitle: 'Switch Light/Dark themes, accessibility toggles, keymaps, and storage quota',
        category: 'Tools & Export',
        keywords: ['settings', 'preferences', 'theme', 'light', 'dark', 'accessibility', 'storage'],
        shortcut: 'Ctrl+,',
        icon: Settings,
        execute: () => setIsSettingsOpen(true),
      },
    ];

    return list;
  }, [
    duration,
    currentTime,
    videoMeta,
    videoLayers,
    selectedZoneId,
    showShortcutFeedback,
    recordUndoState,
    handleCleanEdgeCrop,
    handleCaptureSnapshot,
    handleSmartAutoScan,
    handleAddMarker,
    handleExportCurrentProject,
    handleAutoFixVideo,
  ]);

  const rootThemeClasses = [
    theme.bgClass,
    theme.isLight ? 'vc-theme-light' : '',
    preferences.reducedMotion ? 'vc-reduced-motion' : '',
    preferences.highContrast ? 'vc-high-contrast' : '',
    preferences.dyslexiaFont ? 'vc-dyslexia-font' : '',
    preferences.largeTouchTargets ? 'vc-large-touch' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={theme.cssVars as React.CSSProperties}
      className={`flex flex-col h-[100dvh] w-screen overflow-hidden ${rootThemeClasses} font-['Plus_Jakarta_Sans',sans-serif]`}
    >
      {/* Hidden Video Source */}
      {videoMeta && (
        <video
          ref={videoRef}
          src={videoMeta.url}
          playsInline
          loop
          crossOrigin="anonymous"
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          className="hidden"
        />
      )}

      {/* Shortcut HUD Toast Notification */}
      {shortcutToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-neutral-900/95 border border-indigo-500/50 text-white text-xs font-semibold px-4 py-2 rounded-2xl shadow-2xl flex items-center gap-2 backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-150">
          <Zap className="w-3.5 h-3.5 text-indigo-400" />
          <span>{shortcutToast}</span>
        </div>
      )}

      {/* Snapshot Toast notification */}
      {snapshotToast && (
        <div className="fixed top-16 right-4 sm:right-6 z-50 bg-emerald-600 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 animate-bounce">
          <Camera className="w-4 h-4" />
          <span>{snapshotToast}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <header className={`h-13 sm:h-14 border-b ${theme.borderClass} ${theme.surfaceClass} backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4 shrink-0 z-40`}>
        {/* Zone 1: Wordmark & Desktop Mode Switcher */}
        <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-tr from-indigo-600 via-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-950/40 shrink-0">
              <Film className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white fill-white/20" />
            </div>
            <span className="text-sm sm:text-base font-extrabold tracking-tight whitespace-nowrap">
              VanishCut <span className="hidden sm:inline font-normal text-xs text-indigo-400">Pro</span>
            </span>
          </div>

          {/* Desktop Studio Mode Switcher (visible on lg+) */}
          <div className="hidden lg:flex items-center gap-1 bg-neutral-900/90 border border-neutral-800 p-1 rounded-xl text-xs">
            <button
              onClick={() => setStudioMode('editor')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
                studioMode === 'editor'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Droplet className="w-3.5 h-3.5" />
              <span>Studio & Erase</span>
            </button>

            <button
              onClick={() => setStudioMode('merge')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
                studioMode === 'merge'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Merge</span>
            </button>

            <button
              onClick={() => setStudioMode('split')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
                studioMode === 'split'
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Split className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>

            <button
              onClick={() => setStudioMode('compress')}
              className={`px-3 py-1 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
                studioMode === 'compress'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Compress</span>
            </button>
          </div>
        </div>

        {/* Zone 2: System Diagnostic Widget */}
        <div className="flex items-center gap-2">
          {systemSpecs ? (
            <button
              onClick={() => setIsSystemModalOpen(true)}
              className="flex items-center gap-1.5 py-1 px-2 sm:px-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs text-neutral-300 transition-colors"
              title="Open System Configuration & Hardware Capabilities"
            >
              <Zap className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="font-mono-numbers font-semibold">
                {systemSpecs.cpuCores}C
              </span>
              <span className="text-[11px] text-neutral-500 hidden sm:inline">
                ({systemSpecs.tier.toUpperCase()})
              </span>
            </button>
          ) : null}

          {/* Theme Quick Switcher (4 Quick Themes + Settings gear for all 9) */}
          <div className="hidden xl:flex items-center gap-1 bg-neutral-900/60 border border-neutral-800 p-0.5 rounded-lg text-xs">
            {(['dark', 'light', 'obsidian', 'neon'] as StudioTheme[]).map((tKey) => (
              <button
                key={tKey}
                onClick={() => handleChangeTheme(tKey)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors ${
                  currentTheme === tKey ? 'bg-neutral-800 text-white font-bold' : 'text-neutral-400 hover:text-white'
                }`}
              >
                {THEMES[tKey].badge}
              </button>
            ))}
          </div>

          {/* Undo / Redo Quick Controls */}
          <div className="hidden sm:flex items-center gap-1">
            <button
              onClick={() => {
                handleUndo();
                showShortcutFeedback('Undo');
              }}
              disabled={undoStack.length === 0}
              className="p-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 disabled:opacity-35 transition-colors"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                handleRedo();
                showShortcutFeedback('Redo');
              }}
              disabled={redoStack.length === 0}
              className="p-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 disabled:opacity-35 transition-colors"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Zone 3: Primary Actions (Snapshot, Compare, Replace, Delete, Commands, Settings, Export) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {videoMeta ? (
            <>
              {/* Snapshot */}
              <button
                onClick={handleCaptureSnapshot}
                className="p-1.5 sm:py-1.5 sm:px-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                title="Save Clean Frame Snapshot (P)"
              >
                <Camera className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden xl:inline">Snapshot</span>
              </button>

              {/* Compare */}
              <button
                onClick={() => setShowSplitCompare(!showSplitCompare)}
                className={`p-1.5 sm:py-1.5 sm:px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  showSplitCompare
                    ? 'bg-indigo-950/80 border-indigo-500 text-indigo-300 shadow'
                    : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:text-white'
                }`}
                title="Compare Before & After Erasing (C)"
              >
                <SplitSquareVertical className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Compare</span>
              </button>

              {/* Replace / Change Video */}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 sm:py-1.5 sm:px-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 hover:text-cyan-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                title="Replace / Change Video (U)"
              >
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                <span className="hidden md:inline">Replace</span>
              </button>

              {/* Delete / Clear Video */}
              <button
                onClick={() => setIsDeleteModalOpen(true)}
                className="p-1.5 sm:py-1.5 sm:px-2.5 rounded-xl bg-neutral-900 hover:bg-rose-950/70 border border-neutral-800 hover:border-rose-500/50 text-neutral-300 hover:text-rose-400 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                title="Remove / Clear Current Video"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Delete</span>
              </button>
            </>
          ) : (
            /* Upload Video button when no video */
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 sm:py-1.5 sm:px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-md"
              title="Upload Video from Device"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Video</span>
            </button>
          )}

          {/* Quick Command Palette Button */}
          <button
            onClick={() => setIsCommandPaletteOpen(true)}
            className="p-1.5 sm:py-1.5 sm:px-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-cyan-400 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            title="Quick Command Palette (Ctrl+K / ⌘K)"
          >
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Commands</span>
            <kbd className="hidden md:inline px-1 py-0.5 bg-neutral-800 border border-neutral-700 text-[10px] text-neutral-400 rounded font-mono">⌘K</kbd>
          </button>

          {/* Keyboard Shortcuts Button */}
          <button
            onClick={() => setIsShortcutsModalOpen(true)}
            className="p-1.5 sm:py-1.5 sm:px-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-indigo-400 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            title="Keyboard Shortcuts Guide (?)"
          >
            <Keyboard className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden xl:inline">Keys</span>
          </button>

          {/* Install Offline PWA Button (shown only when installable) */}
          {pwaInstall.isInstallable && !pwaInstall.isInstalled && (
            <button
              onClick={() => pwaInstall.install()}
              className="hidden sm:flex p-1.5 sm:py-1.5 sm:px-2.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/80 border border-emerald-500/40 text-emerald-300 text-xs font-semibold items-center gap-1.5 transition-colors"
              title="Install VanishCut Pro for Offline Mobile & Desktop Use"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Install App</span>
            </button>
          )}

          {/* Preferences, Themes & Offline Cache */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-1.5 sm:py-1.5 sm:px-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-white text-xs font-semibold flex items-center gap-1 transition-colors"
            title="Studio Preferences, 9 Themes & Offline Storage (Ctrl+,)"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          <input
            ref={projectInputRef}
            type="file"
            accept=".vanishcut,.json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportProjectFromFile(f);
            }}
            className="hidden"
          />

          {/* Export Video */}
          <button
            onClick={() => setIsExportModalOpen(true)}
            disabled={!videoMeta}
            className="py-1.5 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 active:scale-95 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-indigo-950/50 transition-all disabled:opacity-40"
            title="Export Video (E)"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Export</span>
            <span className="hidden sm:inline">Video</span>
          </button>
        </div>
      </header>

      {/* OFFLINE DRAFT RECOVERY BANNER (IndexedDB) */}
      {recoverableDraft && (
        <div className="bg-indigo-950/90 border-b border-indigo-500/40 px-4 py-2 flex items-center justify-between gap-3 text-xs text-indigo-100 z-30 shrink-0">
          <div className="flex items-center gap-2 truncate">
            <Save className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
            <span className="truncate">
              Offline auto-saved project draft found (<strong className="text-white">{recoverableDraft.name}</strong>).
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                handleApplyProjectState(recoverableDraft, 'Draft Restored from IndexedDB');
                setRecoverableDraft(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
            >
              Restore Draft
            </button>
            <button
              onClick={() => setRecoverableDraft(null)}
              className="px-2 py-1 rounded-lg bg-neutral-900/60 hover:bg-neutral-800 text-neutral-300"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* WORKSPACE AREA (Responsive: side-by-side on lg+, stacked on mobile/tablet) */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
        {/* Desktop Left Studio Sidebar (Visible only on lg+) */}
        <aside className={`hidden lg:flex lg:w-88 xl:w-96 border-r ${theme.borderClass} ${theme.surfaceClass} flex-col shrink-0 z-30`}>
          {/* Navigation for Studio Mode */}
          {studioMode === 'editor' && (
            <div className={`border-b ${theme.borderClass} bg-neutral-900/40`}>
              <div className="px-2 pt-2">
                <button
                  onClick={() => setActiveTab('automix')}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors ${
                    activeTab === 'automix'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-neutral-800/80 hover:bg-neutral-800 text-indigo-300'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    AutoVideoModifier & Batch Remix
                  </span>
                  <span className="text-[11px] opacity-80">6 Genomes</span>
                </button>
              </div>
              <div className="grid grid-cols-6 p-1.5 gap-1 text-[10px]">
                {DESKTOP_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as typeof activeTab)}
                      className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg font-semibold transition-all ${
                        isActive
                          ? 'bg-neutral-800 text-indigo-400 shadow-sm'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-850'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Tab Panel Body */}
          <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
            {renderToolContent()}
          </div>
        </aside>

        {/* Center Canvas Viewport & Scrubber Timeline */}
        <main className="flex-1 flex flex-col bg-neutral-950 relative overflow-hidden">
          {videoMeta && (
            <SmartAssistBar
              videoName={videoMeta.name}
              videoWidth={videoMeta.width}
              videoHeight={videoMeta.height}
              duration={duration}
              crop={crop}
              telemetry={frameTelemetry}
              onApplyQuickOrientationFlip={(target) => {
                recordUndoState();
                if (target === '9:16') {
                  setCrop({ enabled: true, aspectRatio: '9:16', x: 21.875, y: 0, width: 56.25, height: 100, zoom: 1, panX: 0, panY: 0 });
                } else {
                  setCrop({ enabled: true, aspectRatio: '16:9', x: 0, y: 0, width: 100, height: 100, zoom: 1, panX: 0, panY: 0 });
                }
                showShortcutFeedback(`Switched to ${target}`);
              }}
              onApplySceneGrade={(partial, label) => {
                recordUndoState();
                setFilters((prev) => ({ ...prev, ...partial }));
                showShortcutFeedback(`Applied ${label}`);
              }}
              onAutoSceneCutMarkers={handleAutoSceneCutMarkers}
              onRunNaturalLanguagePrompt={handleRunNaturalLanguagePrompt}
            />
          )}

          {videoMeta ? (
            <div className="flex-1 min-h-[200px] max-h-[46vh] sm:max-h-[50vh] lg:max-h-none relative flex items-center justify-center p-2 sm:p-3 overflow-hidden">
              <VideoCanvas
                videoRef={videoRef}
                zones={zones}
                selectedZoneId={selectedZoneId}
                onSelectZone={setSelectedZoneId}
                onUpdateZone={handleUpdateZone}
                onDeleteZone={handleDeleteZone}
                crop={crop}
                onChangeCrop={setCrop}
                filters={filters}
                settings={settings}
                effects={effects}
                background={canvasBg}
                texts={texts}
                selectedTextId={selectedTextId}
                onSelectText={setSelectedTextId}
                onUpdateText={handleUpdateText}
                onDeleteText={handleDeleteText}
                subtitles={subtitles}
                subtitleStyle={subtitleStyle}
                stickers={stickers}
                selectedStickerId={selectedStickerId}
                onSelectSticker={setSelectedStickerId}
                onUpdateSticker={handleUpdateSticker}
                onDeleteSticker={handleDeleteSticker}
                videoLayers={videoLayers}
                selectedVideoLayerId={selectedVideoLayerId}
                onSelectVideoLayer={setSelectedVideoLayerId}
                onUpdateVideoLayer={handleUpdateVideoLayer}
                onDeleteVideoLayer={handleDeleteVideoLayer}
                currentTime={currentTime}
                activeTab={activeTab}
                showSplitCompare={showSplitCompare}
                splitPosition={splitPosition}
                onSplitChange={setSplitPosition}
                onOpenContextMenu={(pos) => setContextMenuPos(pos)}
                onOpenUpload={() => fileInputRef.current?.click()}
                onDeleteVideo={() => setIsDeleteModalOpen(true)}
                onOpenShortcuts={() => setIsShortcutsModalOpen(true)}
                onCaptureSnapshot={handleCaptureSnapshot}
                onOpenMacros={() => {
                  setActiveTab('macros');
                  setMobileDrawerExpanded(true);
                }}
                onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
                onDuplicateZone={handleDuplicateZone}
                onSeek={handleSeek}
                gridType={preferences.gridType}
                onChangeGridType={(g: CanvasGridType) => handleChangePreferences({ ...preferences, gridType: g })}
                safeZone={preferences.safeZone}
                onChangeSafeZone={(sz: SafeZonePlatform) => handleChangePreferences({ ...preferences, safeZone: sz })}
                previewProxyScale={preferences.previewProxyScale}
                videoWidth={videoMeta?.width || 1280}
                videoHeight={videoMeta?.height || 720}
                videoDuration={duration}
                videoSizeBytes={videoMeta?.sizeBytes}
                isPlaying={isPlaying}
                hideMasksOnPlay={Boolean(preferences.hideMasksOnPlay)}
                gestureCoachSeen={Boolean(preferences.gestureCoachSeen)}
                onDismissGestureCoach={() => handleChangePreferences({ ...preferences, gestureCoachSeen: true })}
              />
            </div>
          ) : (
            /* Responsive Welcome State with 1-Tap Demo Clip Loaders */
            <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 text-center max-w-xl mx-auto overflow-y-auto custom-scrollbar">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-gradient-to-tr from-indigo-600/20 via-violet-600/20 to-cyan-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-4 sm:mb-6 shadow-2xl">
                <Film className="w-8 h-8 sm:w-10 sm:h-10" />
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-white mb-2 tracking-tight">
                Mobile & Desktop Video Studio Suite
              </h2>
              <p className="text-xs sm:text-sm text-neutral-400 mb-5 max-w-md leading-relaxed">
                100% offline browser editing: Erase watermarks, merge clips, break into social chunks,
                and compress under messaging limits. Drag & drop any video or click below to start.
              </p>

              {/* Primary Upload Button */}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full sm:w-auto py-3.5 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xl shadow-indigo-950/60 transition-all mb-4"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Video from Device</span>
              </button>

              <div className="text-[11px] text-neutral-500 mb-5 flex items-center justify-center gap-2">
                <span>Or drop video anywhere</span>
                <span>•</span>
                <button
                  onClick={() => setIsShortcutsModalOpen(true)}
                  className="text-indigo-400 hover:underline flex items-center gap-1 font-semibold"
                >
                  <Keyboard className="w-3 h-3" />
                  <span>View Shortcuts (?)</span>
                </button>
              </div>

              {/* Instant 1-Tap Demo Presets (ideal for mobile testing) */}
              <div className="w-full bg-neutral-900/60 border border-neutral-800 rounded-2xl p-3 sm:p-4 text-left">
                <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider block mb-2.5 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  Try Instant Offline Demo Video
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'tiktok_reels', title: 'TikTok / Reels 9:16', desc: 'Vertical watermark & handle' },
                    { id: 'drone_landscape', title: 'Drone Flyover 16:9', desc: 'Telemetry & center watermark' },
                    { id: 'sports_action', title: 'Action Sports 16:9', desc: 'Timestamp & brand watermark' },
                  ].map((demo) => (
                    <button
                      key={demo.id}
                      onClick={() => handleLoadQuickSample(demo.id)}
                      disabled={loadingSampleId !== null}
                      className="p-2.5 rounded-xl bg-neutral-950/80 hover:bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-left transition-all active:scale-98 disabled:opacity-50 group flex flex-col justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-white group-hover:text-indigo-300 transition-colors">
                          {demo.title}
                        </div>
                        <div className="text-[10px] text-neutral-500 mt-0.5">{demo.desc}</div>
                      </div>
                      <div className="mt-2 text-[10px] text-cyan-400 font-semibold flex items-center gap-1">
                        {loadingSampleId === demo.id ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Generating...</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-2.5 h-2.5 fill-cyan-400" />
                            <span>Tap to Load</span>
                          </>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* BOTTOM TIMELINE (When video is loaded) */}
          {videoMeta && (
            <TimelinePanel
              currentTime={currentTime}
              duration={duration}
              isPlaying={isPlaying}
              onTogglePlay={togglePlay}
              onSeek={handleSeek}
              settings={settings}
              onChangeSettings={setSettings}
              zones={zones}
              selectedZoneId={selectedZoneId}
              onSelectZone={setSelectedZoneId}
              onUpdateZone={handleUpdateZone}
              texts={texts}
              selectedTextId={selectedTextId}
              onSelectText={setSelectedTextId}
              onUpdateText={handleUpdateText}
              subtitles={subtitles}
              stickers={stickers}
              selectedStickerId={selectedStickerId}
              onSelectSticker={setSelectedStickerId}
              onUpdateSticker={handleUpdateSticker}
              videoLayers={videoLayers}
              selectedVideoLayerId={selectedVideoLayerId}
              onSelectVideoLayer={setSelectedVideoLayerId}
              onUpdateVideoLayer={handleUpdateVideoLayer}
              audioLayers={audioLayers}
              selectedAudioLayerId={selectedAudioLayerId}
              onSelectAudioLayer={setSelectedAudioLayerId}
              onUpdateAudioLayer={handleUpdateAudioLayer}
              markers={markers}
              onAddMarker={handleAddMarker}
              onDeleteMarker={handleDeleteMarker}
              loopTrim={loopTrim}
              onToggleLoopTrim={() => setLoopTrim((l) => !l)}
              onRippleTrimLeft={handleRippleTrimLeft}
              onRippleTrimRight={handleRippleTrimRight}
              onOpenLayersTab={() => {
                setActiveTab('layers');
                setMobileDrawerExpanded(true);
              }}
              onSplitAtPlayhead={() => {
                setStudioMode('split');
                setMobileDrawerExpanded(true);
              }}
              audio={audio}
              onChangeAudio={setAudio}
            />
          )}
        </main>

        {/* Mobile Interactive Bottom Sheet Drawer (Visible only on < lg) */}
        <div className={`lg:hidden flex flex-col border-t ${theme.borderClass} ${theme.surfaceClass} shrink-0 z-30 transition-all duration-300`}>
          {/* Expanded Drawer Tool Panel */}
          {mobileDrawerExpanded && (
            <div
              className={`flex flex-col border-b ${theme.borderClass} transition-all duration-300 ${
                mobileDrawerHeight === 'tall' ? 'h-[58vh]' : 'h-[38vh]'
              }`}
            >
              {/* Drawer Top Grab Handle & Controls Bar */}
              <div
                onClick={() => setMobileDrawerHeight((h) => (h === 'tall' ? 'half' : 'tall'))}
                onTouchStart={(e) => {
                  drawerTouchYRef.current = e.touches[0]?.clientY ?? null;
                }}
                onTouchEnd={(e) => {
                  if (drawerTouchYRef.current === null) return;
                  const endY = e.changedTouches[0]?.clientY ?? drawerTouchYRef.current;
                  const dy = endY - drawerTouchYRef.current;
                  drawerTouchYRef.current = null;
                  if (dy > 45) {
                    if (mobileDrawerHeight === 'tall') setMobileDrawerHeight('half');
                    else setMobileDrawerExpanded(false);
                  } else if (dy < -45) {
                    setMobileDrawerHeight('tall');
                  }
                }}
                className="pt-1.5 pb-1 px-3 flex items-center justify-between cursor-pointer border-b border-neutral-800/60 bg-neutral-900/60 touch-none"
              >
                <div className="flex items-center gap-2">
                  <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="text-xs font-bold text-neutral-200 capitalize">
                    {studioMode === 'editor' ? activeTab : studioMode} Controls
                  </span>
                </div>

                {/* Centered Grab Bar */}
                <div className="w-10 h-1 bg-neutral-700 rounded-full" />

                {/* Right: One-Hand Reach, Height toggle & Collapse button */}
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => setOneHandedReach((v) => !v)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                      oneHandedReach ? 'bg-indigo-600 text-white' : 'bg-neutral-800 text-neutral-400 hover:text-white'
                    }`}
                    title="One-Handed Bottom Reach Layout"
                  >
                    1-Hand
                  </button>
                  <button
                    onClick={() => setMobileDrawerHeight((h) => (h === 'tall' ? 'half' : 'tall'))}
                    className="p-1 rounded text-neutral-400 hover:text-white"
                    title={mobileDrawerHeight === 'tall' ? 'Reduce Height' : 'Expand Height'}
                  >
                    <ChevronsUpDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setMobileDrawerExpanded(false)}
                    className="p-1 rounded text-neutral-400 hover:text-white"
                    title="Minimize Drawer"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Panel Content */}
              <div
                className={`flex-1 overflow-y-auto p-3.5 custom-scrollbar transition-all ${
                  preferences.leftHandedThumbDock
                    ? 'w-[86%] mr-auto border-r border-neutral-800/60'
                    : oneHandedReach
                    ? 'w-[86%] ml-auto border-l border-neutral-800/60'
                    : 'w-full'
                }`}
              >
                {renderToolContent()}
              </div>
            </div>
          )}

          {/* Sticky Mobile Tool Dock Bar (All 13 features 1-tap thumb accessible) */}
          <div className="h-14 sm:h-16 flex items-center overflow-x-auto no-scrollbar px-2 gap-1 touch-pan-x pb-safe bg-neutral-950/90">
            {ALL_MOBILE_TOOLS.map((tool) => {
              const isModeActive = tool.isMode && studioMode === tool.isMode;
              const isTabActive = tool.tab && studioMode === 'editor' && activeTab === tool.tab;
              const isSelected = isModeActive || isTabActive;
              const Icon = tool.icon;

              return (
                <button
                  key={tool.id}
                  onClick={() => {
                    if (tool.isMode) {
                      setStudioMode(tool.isMode);
                    } else if (tool.tab) {
                      setStudioMode('editor');
                      setActiveTab(tool.tab);
                    }
                    if (isSelected && mobileDrawerExpanded) {
                      setMobileDrawerExpanded(false);
                    } else {
                      setMobileDrawerExpanded(true);
                    }
                  }}
                  className={`min-w-[54px] sm:min-w-[62px] h-11 sm:h-12 flex flex-col items-center justify-center rounded-xl px-1 transition-all shrink-0 ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/40 font-bold scale-[1.02]'
                      : 'text-neutral-400 hover:text-white hover:bg-neutral-900/80 font-medium'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-0.5" />
                  <span className="text-[10px] leading-tight truncate">{tool.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* SYSTEM CONFIGURATION & DIAGNOSTICS MODAL */}
      <SystemSpecsModal
        isOpen={isSystemModalOpen}
        onClose={() => setIsSystemModalOpen(false)}
        specs={systemSpecs}
        onUpdateSpecs={setSystemSpecs}
        userOverride={userSystemOverride}
        onUpdateOverride={setUserSystemOverride}
      />

      {/* UNIVERSAL TASK PROGRESS & TIMER MODAL */}
      <ActivityProgressModal
        progress={activeTask}
        onClose={() => setActiveTask(null)}
        onCancel={() => {
          isCancelledRef.current = true;
          setActiveTask(null);
        }}
      />

      {/* EXPORT MODAL */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        config={exportConfig}
        onChangeConfig={setExportConfig}
        onStartExport={handleStartExport}
        onCancelExport={() => {
          isCancelledRef.current = true;
          setExportProgress((p) => ({ ...p, isExporting: false }));
        }}
        progress={exportProgress}
        onCaptureSnapshot={handleCaptureSnapshot}
        clipDuration={Math.max(1, (settings.trimEnd > settings.trimStart ? settings.trimEnd : duration) - settings.trimStart)}
        markers={markers}
        aspectRatio={crop.aspectRatio}
        subtitles={subtitles}
        projectName={videoMeta?.name || 'Studio Master'}
        activeZoneCount={zones.filter((z) => z.isActive).length}
        volumeGain={audio.volume}
        audioMuted={audio.isMuted}
        wakeLockActive={wakeLockActive}
      />

      {/* PREFERENCES, THEMES & OFFLINE STORAGE MODAL */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        themeId={currentTheme}
        onChangeTheme={handleChangeTheme}
        preferences={preferences}
        onChangePreferences={handleChangePreferences}
        onExportProject={handleExportCurrentProject}
        onImportProjectFile={handleImportProjectFromFile}
        pwaInstall={pwaInstall}
      />

      {/* KEYBOARD SHORTCUTS MODAL */}
      <KeyboardShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />

      {/* QUICK COMMAND PALETTE (Ctrl+K / ⌘K) */}
      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        actions={commandActions}
      />

      {/* CONFIRM DELETE / CLEAR CURRENT VIDEO MODAL */}
      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteCurrentVideo}
        title="Remove Current Video?"
        message="This will unload the current video, remove all active watermark covers and layers, and reset the project so you can start fresh."
        confirmLabel="Remove Video"
        isDestructive={true}
      />

      {/* RIGHT-CLICK CONTEXT MENU ON VIDEO CANVAS */}
      <ContextMenu
        position={contextMenuPos}
        onClose={() => setContextMenuPos(null)}
        isPlaying={isPlaying}
        onTogglePlay={togglePlay}
        onSeekRelative={(sec) => handleSeek(Math.max(0, Math.min(duration, currentTime + sec)))}
        onSetTrimStart={() => {
          setSettings((prev) => ({ ...prev, trimStart: currentTime }));
          showShortcutFeedback(`Trim In: ${formatTimecode(currentTime)}`);
        }}
        onSetTrimEnd={() => {
          setSettings((prev) => ({ ...prev, trimEnd: currentTime }));
          showShortcutFeedback(`Trim Out: ${formatTimecode(currentTime)}`);
        }}
        onSplitAtPlayhead={() => {
          setStudioMode('split');
          setMobileDrawerExpanded(true);
          showShortcutFeedback('Split Video');
        }}
        onAddZoneAtPos={handleAddZoneAtPos}
        onCleanEdgeCrop={handleCleanEdgeCrop}
        showSplitCompare={showSplitCompare}
        onToggleSplitCompare={() => setShowSplitCompare(!showSplitCompare)}
        onCaptureSnapshot={handleCaptureSnapshot}
        onCopyTimecode={() => {
          navigator.clipboard?.writeText(formatTimecode(currentTime));
          showShortcutFeedback(`Timecode ${formatTimecode(currentTime)} Copied`);
        }}
        onOpenUpload={() => fileInputRef.current?.click()}
        onDeleteVideo={() => setIsDeleteModalOpen(true)}
        onOpenShortcuts={() => setIsShortcutsModalOpen(true)}
        onOpenMacros={() => {
          setActiveTab('macros');
          setMobileDrawerExpanded(true);
        }}
        currentTimeFormatted={formatTimecode(currentTime)}
      />

      {/* DRAG AND DROP FULL SCREEN OVERLAY */}
      {isDragOver && (
        <div className="fixed inset-0 z-50 bg-indigo-950/85 backdrop-blur-md border-4 border-dashed border-indigo-400 flex flex-col items-center justify-center pointer-events-none animate-in fade-in duration-100 text-white font-['Plus_Jakarta_Sans',sans-serif]">
          <div className="w-20 h-20 rounded-3xl bg-indigo-600/30 border border-indigo-400 flex items-center justify-center text-indigo-300 mb-4 animate-bounce">
            <Upload className="w-10 h-10" />
          </div>
          <h3 className="text-2xl font-extrabold mb-1">Drop Video to Load Instantly</h3>
          <p className="text-sm text-indigo-200">Supports MP4, WebM, MOV, and MKV files for offline editing</p>
        </div>
      )}
    </div>
  );
}


