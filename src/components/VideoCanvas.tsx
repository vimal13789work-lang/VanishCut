import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  CanvasBackground,
  CropRegion,
  StickerOverlayItem,
  SubtitleCue,
  SubtitleStyle,
  TextOverlayItem,
  VideoFilters,
  VideoSettings,
  VisualEffects,
  WatermarkType,
  WatermarkZone,
  VideoLayerItem,
} from '../types/editor';
import { renderFrameToCanvas } from '../utils/videoEngine';
import {
  Trash2,
  Move,
  SplitSquareVertical,
  Camera,
  Upload,
  Keyboard,
  Zap,
  Copy,
  Droplet,
  Sparkles,
  Grid3X3,
  Square,
  Search,
} from 'lucide-react';

interface VideoCanvasProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  zones: WatermarkZone[];
  selectedZoneId: string | null;
  onSelectZone: (id: string | null) => void;
  onUpdateZone: (id: string, updates: Partial<WatermarkZone>) => void;
  onDeleteZone: (id: string) => void;
  crop: CropRegion;
  onChangeCrop: (crop: CropRegion) => void;
  filters: VideoFilters;
  settings: VideoSettings;
  effects?: VisualEffects;
  background?: CanvasBackground;
  texts?: TextOverlayItem[];
  subtitles?: SubtitleCue[];
  subtitleStyle?: SubtitleStyle;
  stickers?: StickerOverlayItem[];
  videoLayers?: VideoLayerItem[];
  selectedVideoLayerId?: string | null;
  onSelectVideoLayer?: (id: string | null) => void;
  onUpdateVideoLayer?: (id: string, updates: Partial<VideoLayerItem>) => void;
  onDeleteVideoLayer?: (id: string) => void;
  currentTime: number;
  activeTab: string;
  showSplitCompare: boolean;
  splitPosition: number;
  onSplitChange: (pos: number) => void;
  onOpenContextMenu?: (pos: { x: number; y: number; videoPctX: number; videoPctY: number }) => void;
  onOpenUpload?: () => void;
  onDeleteVideo?: () => void;
  onOpenShortcuts?: () => void;
  onCaptureSnapshot?: () => void;
  onOpenMacros?: () => void;
  onOpenCommandPalette?: () => void;
  onDuplicateZone?: (id: string) => void;
  videoWidth?: number;
  videoHeight?: number;
  videoDuration?: number;
  videoSizeBytes?: number;
}

type DragAction =
  | { type: 'move'; zoneId: string; startMouseX: number; startMouseY: number; startX: number; startY: number }
  | {
      type: 'resize';
      zoneId: string;
      handle: string;
      startMouseX: number;
      startMouseY: number;
      startX: number;
      startY: number;
      startW: number;
      startH: number;
    }
  | { type: 'split'; startMouseX: number }
  | null;

function formatDurationSecs(secs: number): string {
  if (isNaN(secs) || secs < 0) return '00:00.00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  const ms = Math.floor((secs % 1) * 100);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms
    .toString()
    .padStart(2, '0')}`;
}

export const VideoCanvas: React.FC<VideoCanvasProps> = ({
  videoRef,
  zones,
  selectedZoneId,
  onSelectZone,
  onUpdateZone,
  onDeleteZone,
  crop,
  onChangeCrop,
  filters,
  settings,
  effects,
  background,
  texts = [],
  subtitles = [],
  subtitleStyle,
  stickers = [],
  videoLayers = [],
  selectedVideoLayerId,
  onSelectVideoLayer,
  onUpdateVideoLayer,
  onDeleteVideoLayer,
  currentTime,
  activeTab,
  showSplitCompare,
  splitPosition,
  onSplitChange,
  onOpenContextMenu,
  onOpenUpload,
  onDeleteVideo,
  onOpenShortcuts,
  onCaptureSnapshot,
  onOpenMacros,
  onOpenCommandPalette,
  onDuplicateZone,
  videoWidth = 1280,
  videoHeight = 720,
  videoDuration = 10,
  videoSizeBytes,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const dragActionRef = useRef<DragAction>(null);

  const [containerSize, setContainerSize] = useState({ width: 640, height: 360 });

  // Keep loaded images cached for canvas rendering
  const loadedImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());

  // Render loop using requestAnimationFrame
  useEffect(() => {
    let animId: number;

    const loop = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState >= 2) {
        // Draw edited frame
        renderFrameToCanvas({
          video,
          canvas,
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
          loadedImages: loadedImagesRef.current,
        });

        // If split compare is active, draw the unedited original onto originalCanvas
        if (showSplitCompare && originalCanvasRef.current) {
          const origCanvas = originalCanvasRef.current;
          renderFrameToCanvas({
            video,
            canvas: origCanvas,
            zones: [], // No watermark covers
            crop: { enabled: false, aspectRatio: 'original', x: 0, y: 0, width: 100, height: 100 },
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
            },
            settings: { ...settings, rotation: 0, flipHorizontal: false, flipVertical: false },
            currentTime: video.currentTime,
          });
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [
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
    showSplitCompare,
    videoRef,
  ]);

  // Monitor container resize to scale overlays correctly
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setContainerSize({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Compute displayed video aspect ratio for overlay matching
  const video = videoRef.current;
  const isRotated90 = settings.rotation === 90 || settings.rotation === 270;
  let videoAspect = 16 / 9;
  if (video && video.videoWidth && video.videoHeight) {
    let vw = crop.enabled ? (crop.width / 100) * video.videoWidth : video.videoWidth;
    let vh = crop.enabled ? (crop.height / 100) * video.videoHeight : video.videoHeight;
    videoAspect = isRotated90 ? vh / vw : vw / vh;
  }

  // Calculate actual rendered inner box within container
  const cWidth = containerSize.width;
  const cHeight = containerSize.height;
  let renderedW = cWidth;
  let renderedH = cWidth / videoAspect;

  if (renderedH > cHeight) {
    renderedH = cHeight;
    renderedW = cHeight * videoAspect;
  }

  const offsetX = (cWidth - renderedW) / 2;
  const offsetY = (cHeight - renderedH) / 2;

  // Unified drag start handler for mouse and touch
  const handleStartDrag = (
    clientX: number,
    clientY: number,
    zoneId: string,
    actionType: 'move' | 'resize',
    handle: string = ''
  ) => {
    onSelectZone(zoneId);
    const zone = zones.find((z) => z.id === zoneId);
    if (!zone) return;

    dragActionRef.current =
      actionType === 'move'
        ? {
            type: 'move',
            zoneId,
            startMouseX: clientX,
            startMouseY: clientY,
            startX: zone.x,
            startY: zone.y,
          }
        : {
            type: 'resize',
            zoneId,
            handle,
            startMouseX: clientX,
            startMouseY: clientY,
            startX: zone.x,
            startY: zone.y,
            startW: zone.width,
            startH: zone.height,
          };
  };

  const handlePointerMove = useCallback(
    (clientX: number, clientY: number) => {
      const action = dragActionRef.current;
      if (!action || !renderedW || !renderedH) return;

      if (action.type === 'split') {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const clientRelX = clientX - rect.left - offsetX;
        const newPos = Math.max(5, Math.min(95, (clientRelX / renderedW) * 100));
        onSplitChange(Math.round(newPos));
        return;
      }

      const dxPct = ((clientX - action.startMouseX) / renderedW) * 100;
      const dyPct = ((clientY - action.startMouseY) / renderedH) * 100;

      if (action.type === 'move') {
        const nextX = Math.max(0, Math.min(100 - 5, action.startX + dxPct));
        const nextY = Math.max(0, Math.min(100 - 5, action.startY + dyPct));
        onUpdateZone(action.zoneId, {
          x: Math.round(nextX * 10) / 10,
          y: Math.round(nextY * 10) / 10,
        });
      } else if (action.type === 'resize') {
        let { startX, startY, startW, startH, handle } = action;
        let newX = startX;
        let newY = startY;
        let newW = startW;
        let newH = startH;

        if (handle.includes('e')) newW = Math.max(4, startW + dxPct);
        if (handle.includes('s')) newH = Math.max(4, startH + dyPct);
        if (handle.includes('w')) {
          const clampedDx = Math.min(dxPct, startW - 4);
          newX = startX + clampedDx;
          newW = startW - clampedDx;
        }
        if (handle.includes('n')) {
          const clampedDy = Math.min(dyPct, startH - 4);
          newY = startY + clampedDy;
          newH = startH - clampedDy;
        }

        onUpdateZone(action.zoneId, {
          x: Math.round(Math.max(0, newX) * 10) / 10,
          y: Math.round(Math.max(0, newY) * 10) / 10,
          width: Math.round(Math.max(4, Math.min(100 - newX, newW)) * 10) / 10,
          height: Math.round(Math.max(4, Math.min(100 - newY, newH)) * 10) / 10,
        });
      }
    },
    [renderedW, renderedH, offsetX, onUpdateZone, onSplitChange]
  );

  const handlePointerEnd = useCallback(() => {
    dragActionRef.current = null;
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => handlePointerMove(e.clientX, e.clientY);
    const onMouseUp = () => handlePointerEnd();

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0 && dragActionRef.current) {
        e.preventDefault();
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchEnd = () => handlePointerEnd();

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [handlePointerMove, handlePointerEnd]);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!containerRef.current || !renderedW || !renderedH) return;
    const rect = containerRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left - offsetX;
    const relY = e.clientY - rect.top - offsetY;

    const videoPctX = Math.max(0, Math.min(100, (relX / renderedW) * 100));
    const videoPctY = Math.max(0, Math.min(100, (relY / renderedH) * 100));

    if (onOpenContextMenu) {
      onOpenContextMenu({
        x: e.clientX,
        y: e.clientY,
        videoPctX,
        videoPctY,
      });
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={() => onSelectZone(null)}
      onContextMenu={handleContextMenu}
      className="relative w-full h-full bg-neutral-950 flex items-center justify-center overflow-hidden select-none"
    >
      {/* Floating Canvas Top Quick Bar */}
      <div className="absolute top-2.5 inset-x-2.5 z-30 flex items-center justify-between pointer-events-none">
        {/* Left: Compare mode toggle & Quick Macros button */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            onClick={() => onSplitChange(splitPosition === 50 && !showSplitCompare ? 50 : splitPosition)}
            className={`py-1 px-2.5 rounded-xl text-xs font-bold backdrop-blur-md flex items-center gap-1.5 border shadow-lg transition-all ${
              showSplitCompare
                ? 'bg-indigo-600 text-white border-indigo-400 shadow-indigo-950/50'
                : 'bg-neutral-900/80 hover:bg-neutral-800 text-neutral-300 border-neutral-700/80 hover:text-white'
            }`}
            title="Toggle Split Compare (C)"
          >
            <SplitSquareVertical className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Compare</span>
          </button>

          {onOpenMacros && (
            <button
              onClick={onOpenMacros}
              className="py-1 px-2.5 rounded-xl text-xs font-bold backdrop-blur-md flex items-center gap-1.5 border border-amber-500/40 bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 shadow-lg transition-all"
              title="Open 1-Click Video Recipes & Macros"
            >
              <Zap className="w-3.5 h-3.5 fill-amber-400" />
              <span>⚡ Macros</span>
            </button>
          )}

          {onOpenCommandPalette && (
            <button
              onClick={onOpenCommandPalette}
              className="py-1 px-2.5 rounded-xl text-xs font-bold backdrop-blur-md flex items-center gap-1.5 border border-indigo-500/40 bg-indigo-950/40 hover:bg-indigo-900/50 text-indigo-300 shadow-lg transition-all"
              title="Open 80+ Commands Palette (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Commands</span>
              <kbd className="hidden md:inline px-1 py-0.2 text-[9px] font-mono bg-neutral-900 border border-neutral-700 rounded text-neutral-400">
                ⌘K
              </kbd>
            </button>
          )}
        </div>

        {/* Right: Quick Tools (Snapshot, Change Video, Delete Video, Keyboard Shortcuts) */}
        <div className="pointer-events-auto flex items-center gap-1 bg-neutral-900/80 backdrop-blur-md border border-neutral-700/80 p-1 rounded-xl shadow-lg">
          {onCaptureSnapshot && (
            <button
              onClick={onCaptureSnapshot}
              className="p-1.5 text-neutral-300 hover:text-emerald-400 hover:bg-neutral-800 rounded-lg transition-colors"
              title="Save Clean Frame Snapshot (P)"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          )}

          {onOpenUpload && (
            <button
              onClick={onOpenUpload}
              className="p-1.5 text-neutral-300 hover:text-cyan-400 hover:bg-neutral-800 rounded-lg transition-colors"
              title="Add / Replace Video (U)"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          )}

          {onDeleteVideo && (
            <button
              onClick={onDeleteVideo}
              className="p-1.5 text-neutral-300 hover:text-rose-400 hover:bg-rose-950/60 rounded-lg transition-colors"
              title="Delete / Unload Current Video (Del)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {onOpenShortcuts && (
            <button
              onClick={onOpenShortcuts}
              className="p-1.5 text-neutral-300 hover:text-indigo-400 hover:bg-neutral-800 rounded-lg transition-colors"
              title="Keyboard Shortcuts (?)"
            >
              <Keyboard className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Video Canvas Container (Main Output) */}
      <div
        onContextMenu={handleContextMenu}
        className="relative shadow-2xl transition-all"
        style={{
          width: `${renderedW}px`,
          height: `${renderedH}px`,
        }}
      >
        {/* Render Canvas (Edited Video) */}
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain block rounded-lg"
        />

        {/* Before / After Split Slider Overlay */}
        {showSplitCompare && (
          <>
            <div
              className="absolute inset-0 overflow-hidden pointer-events-none rounded-lg border-r border-indigo-400/80"
              style={{ width: `${splitPosition}%` }}
            >
              <canvas
                ref={originalCanvasRef}
                style={{ width: `${renderedW}px`, height: `${renderedH}px` }}
                className="max-w-none block"
              />
              <div className="absolute top-3 left-3 bg-neutral-950/80 border border-neutral-700/80 text-rose-300 text-[11px] font-semibold px-2 py-0.5 rounded shadow">
                Original (With Watermark)
              </div>
            </div>

            <div className="absolute top-3 right-3 bg-neutral-950/80 border border-neutral-700/80 text-emerald-300 text-[11px] font-semibold px-2 py-0.5 rounded shadow pointer-events-none">
              Edited (Watermark Removed)
            </div>

            {/* Split Drag Divider Line (Mouse + Touch) */}
            <div
              onMouseDown={(e) => {
                e.stopPropagation();
                dragActionRef.current = { type: 'split', startMouseX: e.clientX };
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                if (e.touches[0]) {
                  dragActionRef.current = { type: 'split', startMouseX: e.touches[0].clientX };
                }
              }}
              style={{ left: `${splitPosition}%` }}
              className="absolute top-0 bottom-0 w-12 -ml-6 flex items-center justify-center cursor-ew-resize z-30 group touch-none"
            >
              <div className="w-1 h-full bg-white shadow-xl group-hover:w-1.5 group-hover:bg-indigo-400 transition-all flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-neutral-900 border-2 border-indigo-400 shadow-2xl flex items-center justify-center text-white text-xs">
                  <SplitSquareVertical className="w-4 h-4 text-indigo-400" />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Watermark Overlay Boxes & Resize Handles */}
        {!showSplitCompare &&
          zones.map((zone) => {
            if (!zone.isActive) return null;
            const isSelected = zone.id === selectedZoneId;
            const isVisibleNow =
              currentTime >= zone.startTime && currentTime <= zone.endTime;

            const boxLeft = (zone.x / 100) * renderedW;
            const boxTop = (zone.y / 100) * renderedH;
            const boxW = (zone.width / 100) * renderedW;
            const boxH = (zone.height / 100) * renderedH;

            // Determine if floating micro-toolbar should appear above or below the box
            const isNearTop = zone.y < 12;

            return (
              <div
                key={zone.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectZone(zone.id);
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  handleStartDrag(e.clientX, e.clientY, zone.id, 'move');
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  if (e.touches[0]) {
                    handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, zone.id, 'move');
                  }
                }}
                style={{
                  left: `${boxLeft}px`,
                  top: `${boxTop}px`,
                  width: `${boxW}px`,
                  height: `${boxH}px`,
                }}
                className={`absolute group cursor-move transition-shadow touch-none ${
                  isSelected
                    ? 'ring-2 ring-indigo-500 shadow-xl shadow-indigo-950/50 z-20'
                    : 'ring-1 ring-white/40 hover:ring-white/80 z-10'
                } ${!isVisibleNow ? 'opacity-40' : 'opacity-100'}`}
              >
                {/* Floating Micro-Toolbar for Selected Zone */}
                {isSelected ? (
                  <div
                    className={`absolute ${
                      isNearTop ? 'top-full mt-2' : '-top-9'
                    } left-0 flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-semibold bg-neutral-900/95 border border-neutral-700/90 text-white shadow-xl backdrop-blur-md pointer-events-auto z-40`}
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                  >
                    {/* Zone Name */}
                    <div className="flex items-center gap-1 text-[10px] text-neutral-300 font-bold px-1 border-r border-neutral-700/80 mr-0.5">
                      <Move className="w-3 h-3 text-indigo-400" />
                      <span className="truncate max-w-[80px]">{zone.name}</span>
                    </div>

                    {/* Mode Switch Buttons */}
                    <button
                      onClick={() => onUpdateZone(zone.id, { type: 'blur' })}
                      className={`p-1 rounded transition-colors ${
                        zone.type === 'blur'
                          ? 'bg-indigo-600 text-white'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                      }`}
                      title="Gaussian Blur"
                    >
                      <Droplet className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => onUpdateZone(zone.id, { type: 'inpaint' })}
                      className={`p-1 rounded transition-colors ${
                        zone.type === 'inpaint'
                          ? 'bg-indigo-600 text-white'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                      }`}
                      title="Content-Aware Inpaint"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => onUpdateZone(zone.id, { type: 'mosaic' })}
                      className={`p-1 rounded transition-colors ${
                        zone.type === 'mosaic'
                          ? 'bg-indigo-600 text-white'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                      }`}
                      title="Pixelate / Mosaic"
                    >
                      <Grid3X3 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => onUpdateZone(zone.id, { type: 'solid' })}
                      className={`p-1 rounded transition-colors ${
                        zone.type === 'solid'
                          ? 'bg-indigo-600 text-white'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                      }`}
                      title="Solid Box Cover"
                    >
                      <Square className="w-3.5 h-3.5" />
                    </button>

                    {/* Duplicate */}
                    {onDuplicateZone && (
                      <button
                        onClick={() => onDuplicateZone(zone.id)}
                        className="p-1 text-neutral-400 hover:text-cyan-300 hover:bg-neutral-800 rounded transition-colors ml-0.5 border-l border-neutral-700/80 pl-1.5"
                        title="Duplicate Box"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* Delete */}
                    <button
                      onClick={() => onDeleteZone(zone.id)}
                      className="p-1 text-neutral-400 hover:text-rose-400 hover:bg-rose-950/60 rounded transition-colors"
                      title="Delete Box"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  /* Passive Tag when not selected */
                  <div
                    className="absolute -top-6 left-0 flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-neutral-900/90 text-neutral-300 border border-neutral-700/80 shadow pointer-events-none"
                  >
                    <span>{zone.name || zone.type.toUpperCase()}</span>
                  </div>
                )}

                {/* 8 Touch-Friendly Resize Handles with 32px invisible hitboxes */}
                {isSelected && (
                  <>
                    {/* NW */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartDrag(e.clientX, e.clientY, zone.id, 'resize', 'nw');
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, zone.id, 'resize', 'nw');
                      }}
                      className="absolute -top-4 -left-4 w-8 h-8 flex items-center justify-center cursor-nwse-resize z-30 touch-none"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-indigo-600 rounded-full shadow" />
                    </div>

                    {/* N */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartDrag(e.clientX, e.clientY, zone.id, 'resize', 'n');
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, zone.id, 'resize', 'n');
                      }}
                      className="absolute -top-4 left-1/2 -ml-4 w-8 h-8 flex items-center justify-center cursor-ns-resize z-30 touch-none"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-indigo-600 rounded-full shadow" />
                    </div>

                    {/* NE */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartDrag(e.clientX, e.clientY, zone.id, 'resize', 'ne');
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, zone.id, 'resize', 'ne');
                      }}
                      className="absolute -top-4 -right-4 w-8 h-8 flex items-center justify-center cursor-nesw-resize z-30 touch-none"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-indigo-600 rounded-full shadow" />
                    </div>

                    {/* E */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartDrag(e.clientX, e.clientY, zone.id, 'resize', 'e');
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, zone.id, 'resize', 'e');
                      }}
                      className="absolute top-1/2 -right-4 -mt-4 w-8 h-8 flex items-center justify-center cursor-ew-resize z-30 touch-none"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-indigo-600 rounded-full shadow" />
                    </div>

                    {/* SE */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartDrag(e.clientX, e.clientY, zone.id, 'resize', 'se');
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, zone.id, 'resize', 'se');
                      }}
                      className="absolute -bottom-4 -right-4 w-8 h-8 flex items-center justify-center cursor-nwse-resize z-30 touch-none"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-indigo-600 rounded-full shadow" />
                    </div>

                    {/* S */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartDrag(e.clientX, e.clientY, zone.id, 'resize', 's');
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, zone.id, 'resize', 's');
                      }}
                      className="absolute -bottom-4 left-1/2 -ml-4 w-8 h-8 flex items-center justify-center cursor-ns-resize z-30 touch-none"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-indigo-600 rounded-full shadow" />
                    </div>

                    {/* SW */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartDrag(e.clientX, e.clientY, zone.id, 'resize', 'sw');
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, zone.id, 'resize', 'sw');
                      }}
                      className="absolute -bottom-4 -left-4 w-8 h-8 flex items-center justify-center cursor-nesw-resize z-30 touch-none"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-indigo-600 rounded-full shadow" />
                    </div>

                    {/* W */}
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartDrag(e.clientX, e.clientY, zone.id, 'resize', 'w');
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, zone.id, 'resize', 'w');
                      }}
                      className="absolute top-1/2 -left-4 -mt-4 w-8 h-8 flex items-center justify-center cursor-ew-resize z-30 touch-none"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-indigo-600 rounded-full shadow" />
                    </div>
                  </>
                )}
              </div>
            );
          })}
      </div>

      {/* Unboxed Video Tech Specs Ticker at Bottom Center (Zero-Pill Discipline) */}
      <div className="absolute bottom-2 inset-x-0 flex items-center justify-center pointer-events-none z-20">
        <div className="text-[11px] font-mono tracking-tight text-neutral-400 select-none flex items-center gap-2 drop-shadow-sm">
          <span>{videoWidth}×{videoHeight}</span>
          <span className="text-neutral-600">·</span>
          <span>30 FPS</span>
          <span className="text-neutral-600">·</span>
          <span>{formatDurationSecs(currentTime)} / {formatDurationSecs(videoDuration)}</span>
          {videoSizeBytes && (
            <>
              <span className="text-neutral-600">·</span>
              <span>{(videoSizeBytes / 1048576).toFixed(1)} MB</span>
            </>
          )}
          <span className="text-neutral-600">·</span>
          <span className="text-amber-400/90 font-sans font-semibold">
            {zones.length} {zones.length === 1 ? 'Zone' : 'Zones'}
          </span>
        </div>
      </div>
    </div>
  );
};
