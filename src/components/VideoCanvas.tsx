import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  CanvasBackground,
  CanvasGridType,
  CropRegion,
  SafeZonePlatform,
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
import { renderFrameToCanvas } from '../utils/videoEngine';
import { videoLayerPool } from '../utils/videoLayerEngine';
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
  ZoomIn,
  ZoomOut,
  Shield,
  ClipboardCopy,
  Check,
  Lock,
  Unlock,
  Compass,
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
  selectedTextId?: string | null;
  onSelectText?: (id: string | null) => void;
  onUpdateText?: (id: string, updates: Partial<TextOverlayItem>) => void;
  onDeleteText?: (id: string) => void;
  subtitles?: SubtitleCue[];
  subtitleStyle?: SubtitleStyle;
  stickers?: StickerOverlayItem[];
  selectedStickerId?: string | null;
  onSelectSticker?: (id: string | null) => void;
  onUpdateSticker?: (id: string, updates: Partial<StickerOverlayItem>) => void;
  onDeleteSticker?: (id: string) => void;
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
  onSeek?: (time: number) => void;
  gridType?: CanvasGridType;
  onChangeGridType?: (grid: CanvasGridType) => void;
  safeZone?: SafeZonePlatform;
  onChangeSafeZone?: (sz: SafeZonePlatform) => void;
  previewProxyScale?: 1 | 0.5;
  videoWidth?: number;
  videoHeight?: number;
  videoDuration?: number;
  videoSizeBytes?: number;
  isPlaying?: boolean;
  hideMasksOnPlay?: boolean;
  gestureCoachSeen?: boolean;
  onDismissGestureCoach?: () => void;
}

type DragAction =
  | {
      type: 'move';
      targetKind: 'zone' | 'pip' | 'text' | 'sticker';
      itemId: string;
      startMouseX: number;
      startMouseY: number;
      startX: number;
      startY: number;
    }
  | {
      type: 'resize';
      targetKind: 'zone' | 'pip' | 'text' | 'sticker';
      itemId: string;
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
  filters,
  settings,
  effects,
  background,
  texts = [],
  selectedTextId,
  onSelectText,
  onUpdateText,
  onDeleteText,
  subtitles = [],
  subtitleStyle,
  stickers = [],
  selectedStickerId,
  onSelectSticker,
  onUpdateSticker,
  onDeleteSticker,
  videoLayers = [],
  selectedVideoLayerId,
  onSelectVideoLayer,
  onUpdateVideoLayer,
  onDeleteVideoLayer,
  currentTime,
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
  onSeek,
  gridType = 'none',
  onChangeGridType,
  safeZone = 'none',
  onChangeSafeZone,
  previewProxyScale = 1,
  videoWidth = 1280,
  videoHeight = 720,
  videoDuration = 10,
  videoSizeBytes,
  isPlaying = false,
  hideMasksOnPlay = false,
  gestureCoachSeen = true,
  onDismissGestureCoach,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const dragActionRef = useRef<DragAction>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' } | null>(null);
  const pinchRef = useRef<{ dist: number; angle: number; baseZoom: number; baseRot: number } | null>(null);
  const lastSnapRef = useRef<boolean>(false);

  const [containerSize, setContainerSize] = useState({ width: 640, height: 360 });
  const [canvasZoom, setCanvasZoom] = useState(1);
  const [snapGuides, setSnapGuides] = useState<{ v: boolean; h: boolean }>({ v: false, h: false });
  const [seekFeedback, setSeekFeedback] = useState<string | null>(null);
  const [copiedFrame, setCopiedFrame] = useState(false);
  const [showThumbScrub, setShowThumbScrub] = useState(false);

  const loadedImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());

  useEffect(() => {
    let animId: number;

    const loop = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && video.readyState >= 2) {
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
          loadedVideos: videoLayerPool.getElementsMap(),
          previewScale: previewProxyScale,
        });

        if (showSplitCompare && originalCanvasRef.current) {
          const origCanvas = originalCanvasRef.current;
          renderFrameToCanvas({
            video,
            canvas: origCanvas,
            zones: [],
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
            previewScale: previewProxyScale,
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
    videoLayers,
    showSplitCompare,
    previewProxyScale,
    videoRef,
  ]);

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

  const video = videoRef.current;
  const isRotated90 = (settings.rotation % 180) !== 0;
  let videoAspect = 16 / 9;
  if (video && video.videoWidth && video.videoHeight) {
    const vw = crop.enabled ? (crop.width / 100) * video.videoWidth : video.videoWidth;
    const vh = crop.enabled ? (crop.height / 100) * video.videoHeight : video.videoHeight;
    videoAspect = isRotated90 ? vh / vw : vw / vh;
  }

  const cWidth = containerSize.width;
  const cHeight = containerSize.height;
  let renderedW = cWidth;
  let renderedH = cWidth / videoAspect;

  if (renderedH > cHeight) {
    renderedH = cHeight;
    renderedW = cHeight * videoAspect;
  }

  const zoomedW = renderedW * canvasZoom;
  const zoomedH = renderedH * canvasZoom;
  const offsetX = (cWidth - zoomedW) / 2;
  const offsetY = (cHeight - zoomedH) / 2;

  const handleStartDrag = (
    clientX: number,
    clientY: number,
    targetKind: 'zone' | 'pip' | 'text' | 'sticker',
    itemId: string,
    actionType: 'move' | 'resize',
    startX: number,
    startY: number,
    startW: number = 10,
    startH: number = 10,
    handle: string = ''
  ) => {
    if (targetKind === 'zone') {
      onSelectZone(itemId);
      if (zones.find((z) => z.id === itemId)?.isLocked) return;
    }
    if (targetKind === 'pip' && onSelectVideoLayer) onSelectVideoLayer(itemId);
    if (targetKind === 'text' && onSelectText) onSelectText(itemId);
    if (targetKind === 'sticker' && onSelectSticker) onSelectSticker(itemId);

    dragActionRef.current =
      actionType === 'move'
        ? {
            type: 'move',
            targetKind,
            itemId,
            startMouseX: clientX,
            startMouseY: clientY,
            startX,
            startY,
          }
        : {
            type: 'resize',
            targetKind,
            itemId,
            handle,
            startMouseX: clientX,
            startMouseY: clientY,
            startX,
            startY,
            startW,
            startH,
          };
  };

  const applyMoveUpdate = useCallback(
    (kind: 'zone' | 'pip' | 'text' | 'sticker', id: string, nextX: number, nextY: number, wPct = 0, hPct = 0) => {
      // Smart center snap check
      const centerX = kind === 'text' ? nextX : nextX + wPct / 2;
      const centerY = kind === 'text' ? nextY : nextY + hPct / 2;
      let finalX = nextX;
      let finalY = nextY;
      let snapV = false;
      let snapH = false;

      if (Math.abs(centerX - 50) < 1.8) {
        finalX = kind === 'text' ? 50 : 50 - wPct / 2;
        snapV = true;
      }
      if (Math.abs(centerY - 50) < 1.8) {
        finalY = kind === 'text' ? 50 : 50 - hPct / 2;
        snapH = true;
      }
      setSnapGuides({ v: snapV, h: snapH });
      const nowSnapped = snapV || snapH;
      if (nowSnapped && !lastSnapRef.current) {
        try {
          navigator.vibrate?.(10);
        } catch {}
      }
      lastSnapRef.current = nowSnapped;

      const x = Math.round(finalX * 10) / 10;
      const y = Math.round(finalY * 10) / 10;

      if (kind === 'zone') onUpdateZone(id, { x, y });
      else if (kind === 'pip' && onUpdateVideoLayer) onUpdateVideoLayer(id, { x, y });
      else if (kind === 'text' && onUpdateText) onUpdateText(id, { x, y });
      else if (kind === 'sticker' && onUpdateSticker) onUpdateSticker(id, { x, y });
    },
    [onUpdateZone, onUpdateVideoLayer, onUpdateText, onUpdateSticker]
  );

  const handlePointerMove = useCallback(
    (clientX: number, clientY: number) => {
      const action = dragActionRef.current;
      if (!action || !zoomedW || !zoomedH) return;

      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }

      if (action.type === 'split') {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const clientRelX = clientX - rect.left - offsetX;
        const newPos = Math.max(5, Math.min(95, (clientRelX / zoomedW) * 100));
        onSplitChange(Math.round(newPos));
        return;
      }

      const dxPct = ((clientX - action.startMouseX) / zoomedW) * 100;
      const dyPct = ((clientY - action.startMouseY) / zoomedH) * 100;

      if (action.type === 'move') {
        const nextX = Math.max(0, Math.min(96, action.startX + dxPct));
        const nextY = Math.max(0, Math.min(96, action.startY + dyPct));
        let itemW = 0;
        let itemH = 0;
        if (action.targetKind === 'zone') {
          const z = zones.find((i) => i.id === action.itemId);
          itemW = z?.width || 0;
          itemH = z?.height || 0;
        } else if (action.targetKind === 'pip') {
          const p = videoLayers.find((i) => i.id === action.itemId);
          itemW = p?.width || 0;
          itemH = p?.height || 0;
        } else if (action.targetKind === 'sticker') {
          const s = stickers.find((i) => i.id === action.itemId);
          itemW = s?.width || 0;
          itemH = s?.height || 0;
        }
        applyMoveUpdate(action.targetKind, action.itemId, nextX, nextY, itemW, itemH);
      } else if (action.type === 'resize') {
        const { startX, startY, startW, startH, handle } = action;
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

        const payload = {
          x: Math.round(Math.max(0, newX) * 10) / 10,
          y: Math.round(Math.max(0, newY) * 10) / 10,
          width: Math.round(Math.max(4, Math.min(100 - newX, newW)) * 10) / 10,
          height: Math.round(Math.max(4, Math.min(100 - newY, newH)) * 10) / 10,
        };

        if (action.targetKind === 'zone') onUpdateZone(action.itemId, payload);
        else if (action.targetKind === 'pip' && onUpdateVideoLayer) onUpdateVideoLayer(action.itemId, payload);
        else if (action.targetKind === 'sticker' && onUpdateSticker) onUpdateSticker(action.itemId, payload);
      }
    },
    [zoomedW, zoomedH, offsetX, zones, videoLayers, stickers, applyMoveUpdate, onUpdateZone, onUpdateVideoLayer, onUpdateSticker, onSplitChange]
  );

  const handlePointerEnd = useCallback(() => {
    dragActionRef.current = null;
    pinchRef.current = null;
    lastSnapRef.current = false;
    setSnapGuides({ v: false, h: false });
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => handlePointerMove(e.clientX, e.clientY);
    const onMouseUp = () => handlePointerEnd();

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        const angle = (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) / Math.PI;
        const scale = dist / Math.max(20, pinchRef.current.dist);
        setCanvasZoom(Number(Math.max(1, Math.min(2.5, pinchRef.current.baseZoom * scale)).toFixed(2)));

        const dAngle = Math.round(angle - pinchRef.current.angle);
        if (Math.abs(dAngle) > 3) {
          if (selectedStickerId && onUpdateSticker) {
            onUpdateSticker(selectedStickerId, {
              rotation: Math.max(-180, Math.min(180, pinchRef.current.baseRot + dAngle)),
            });
          } else if (selectedVideoLayerId && onUpdateVideoLayer) {
            onUpdateVideoLayer(selectedVideoLayerId, {
              rotation: Math.max(-180, Math.min(180, pinchRef.current.baseRot + dAngle)),
            });
          }
        }
        return;
      }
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
  }, [
    handlePointerMove,
    handlePointerEnd,
    selectedStickerId,
    selectedVideoLayerId,
    onUpdateSticker,
    onUpdateVideoLayer,
  ]);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!containerRef.current || !zoomedW || !zoomedH) return;
    const rect = containerRef.current.getBoundingClientRect();
    const relX = e.clientX - rect.left - offsetX;
    const relY = e.clientY - rect.top - offsetY;

    const videoPctX = Math.max(0, Math.min(100, (relX / zoomedW) * 100));
    const videoPctY = Math.max(0, Math.min(100, (relY / zoomedH) * 100));

    if (onOpenContextMenu) {
      onOpenContextMenu({
        x: e.clientX,
        y: e.clientY,
        videoPctX,
        videoPctY,
      });
    }
  };

  const handleCanvasTouchStart = (e: React.TouchEvent) => {
    if (!containerRef.current || !e.touches[0]) return;
    if (e.touches.length === 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const angle = (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) / Math.PI;
      const activeRot =
        (selectedStickerId && stickers.find((s) => s.id === selectedStickerId)?.rotation) ||
        (selectedVideoLayerId && videoLayers.find((v) => v.id === selectedVideoLayerId)?.rotation) ||
        0;
      pinchRef.current = { dist, angle, baseZoom: canvasZoom, baseRot: activeRot };
      return;
    }
    const touch = e.touches[0];
    const rect = containerRef.current.getBoundingClientRect();
    const relX = touch.clientX - rect.left;
    const side: 'left' | 'right' = relX < rect.width / 2 ? 'left' : 'right';

    // Double-tap left/right to seek -5s / +5s
    const now = Date.now();
    if (lastTapRef.current && now - lastTapRef.current.time < 280 && lastTapRef.current.side === side) {
      if (onSeek) {
        const delta = side === 'left' ? -5 : 5;
        onSeek(Math.max(0, Math.min(videoDuration, currentTime + delta)));
        setSeekFeedback(delta < 0 ? '-5s' : '+5s');
        setTimeout(() => setSeekFeedback(null), 650);
      }
      lastTapRef.current = null;
      return;
    }
    lastTapRef.current = { time: now, side };

    // Long-press triggers Context Menu on mobile
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    const clientX = touch.clientX;
    const clientY = touch.clientY;
    longPressTimerRef.current = window.setTimeout(() => {
      if (onOpenContextMenu && zoomedW && zoomedH) {
        const videoPctX = Math.max(0, Math.min(100, ((clientX - rect.left - offsetX) / zoomedW) * 100));
        const videoPctY = Math.max(0, Math.min(100, ((clientY - rect.top - offsetY) / zoomedH) * 100));
        onOpenContextMenu({ x: clientX, y: clientY, videoPctX, videoPctY });
      }
    }, 550);
  };

  const handleCopyFrameToClipboard = async () => {
    if (!canvasRef.current) return;
    try {
      const blob = await new Promise<Blob | null>((res) => canvasRef.current?.toBlob(res, 'image/png'));
      if (blob && 'ClipboardItem' in window) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedFrame(true);
        setTimeout(() => setCopiedFrame(false), 1800);
      }
    } catch {}
  };

  const cycleGrid = () => {
    if (!onChangeGridType) return;
    const order: CanvasGridType[] = ['none', 'thirds', 'golden', 'crosshair'];
    const idx = order.indexOf(gridType);
    onChangeGridType(order[(idx + 1) % order.length]);
  };

  const cycleSafeZone = () => {
    if (!onChangeSafeZone) return;
    const order: SafeZonePlatform[] = ['none', 'tiktok', 'reels', 'shorts', 'broadcast'];
    const idx = order.indexOf(safeZone);
    onChangeSafeZone(order[(idx + 1) % order.length]);
  };

  const deselectAll = () => {
    onSelectZone(null);
    if (onSelectVideoLayer) onSelectVideoLayer(null);
    if (onSelectText) onSelectText(null);
    if (onSelectSticker) onSelectSticker(null);
  };

  return (
    <div
      ref={containerRef}
      onClick={deselectAll}
      onContextMenu={handleContextMenu}
      onTouchStart={handleCanvasTouchStart}
      className="relative w-full h-full bg-neutral-950 flex items-center justify-center overflow-hidden select-none"
    >
      {/* Floating Canvas Top Quick Bar */}
      <div className="absolute top-2.5 inset-x-2.5 z-30 flex items-center justify-between pointer-events-none gap-1.5">
        <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSplitChange(splitPosition === 50 && !showSplitCompare ? 50 : splitPosition);
            }}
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
              onClick={(e) => {
                e.stopPropagation();
                onOpenMacros();
              }}
              className="py-1 px-2.5 rounded-xl text-xs font-bold backdrop-blur-md flex items-center gap-1.5 border border-amber-500/40 bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 shadow-lg transition-all"
              title="Open 1-Click Video Recipes & Macros"
            >
              <Zap className="w-3.5 h-3.5 fill-amber-400" />
              <span>Macros</span>
            </button>
          )}

          {onOpenCommandPalette && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenCommandPalette();
              }}
              className="py-1 px-2.5 rounded-xl text-xs font-bold backdrop-blur-md flex items-center gap-1.5 border border-indigo-500/40 bg-indigo-950/40 hover:bg-indigo-900/50 text-indigo-300 shadow-lg transition-all"
              title="Open Commands Palette (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Commands</span>
              <kbd className="hidden md:inline px-1 py-0.2 text-[9px] font-mono bg-neutral-900 border border-neutral-700 rounded text-neutral-400">
                ⌘K
              </kbd>
            </button>
          )}

          {onChangeGridType && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                cycleGrid();
              }}
              className={`py-1 px-2 rounded-xl text-[11px] font-bold backdrop-blur-md flex items-center gap-1 border shadow-lg transition-all ${
                gridType !== 'none'
                  ? 'bg-cyan-600/80 text-white border-cyan-400'
                  : 'bg-neutral-900/80 hover:bg-neutral-800 text-neutral-300 border-neutral-700/80'
              }`}
              title={`Composition Grid: ${gridType}`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span className="hidden lg:inline uppercase">{gridType === 'none' ? 'Grid' : gridType}</span>
            </button>
          )}

          {onChangeSafeZone && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                cycleSafeZone();
              }}
              className={`py-1 px-2 rounded-xl text-[11px] font-bold backdrop-blur-md flex items-center gap-1 border shadow-lg transition-all ${
                safeZone !== 'none'
                  ? 'bg-pink-600/80 text-white border-pink-400'
                  : 'bg-neutral-900/80 hover:bg-neutral-800 text-neutral-300 border-neutral-700/80'
              }`}
              title={`Social Safe Zone: ${safeZone}`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="hidden lg:inline uppercase">{safeZone === 'none' ? 'Safe' : safeZone}</span>
            </button>
          )}
        </div>

        {/* Right: Quick Tools */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto flex items-center gap-1 bg-neutral-900/80 backdrop-blur-md border border-neutral-700/80 p-1 rounded-xl shadow-lg"
        >
          {onSeek && (
            <button
              onClick={() => setShowThumbScrub((v) => !v)}
              className={`p-1.5 rounded-lg transition-colors ${
                showThumbScrub
                  ? 'bg-indigo-600 text-white'
                  : 'text-neutral-300 hover:text-white hover:bg-neutral-800'
              }`}
              title="Toggle Floating Thumb Scrubbing Wheel"
            >
              <Compass className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={() => setCanvasZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            disabled={canvasZoom <= 1}
            className="p-1.5 text-neutral-300 hover:text-white disabled:opacity-30 hover:bg-neutral-800 rounded-lg transition-colors hidden sm:inline-flex"
            title="Zoom Out Canvas"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          {canvasZoom > 1 && (
            <button
              onClick={() => setCanvasZoom(1)}
              className="px-1.5 text-[10px] font-mono font-bold text-cyan-300 hover:text-white"
              title="Reset Canvas Zoom"
            >
              {Math.round(canvasZoom * 100)}%
            </button>
          )}
          <button
            onClick={() => setCanvasZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
            className="p-1.5 text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors hidden sm:inline-flex"
            title="Zoom In Canvas"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleCopyFrameToClipboard}
            className="p-1.5 text-neutral-300 hover:text-cyan-400 hover:bg-neutral-800 rounded-lg transition-colors"
            title="Copy Current Frame to Clipboard"
          >
            {copiedFrame ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
          </button>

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

      {/* Double-tap seek HUD */}
      {seekFeedback && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-40">
          <div className="px-4 py-2 rounded-xl bg-neutral-900/90 border border-indigo-500/60 text-white font-mono text-sm font-bold shadow-2xl">
            {seekFeedback}
          </div>
        </div>
      )}

      {/* Video Canvas Container */}
      <div
        onContextMenu={handleContextMenu}
        className="relative shadow-2xl transition-all"
        style={{
          width: `${zoomedW}px`,
          height: `${zoomedH}px`,
        }}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain block rounded-lg"
        />

        {/* Composition Grids */}
        {gridType === 'thirds' && (
          <div className="absolute inset-0 pointer-events-none z-15">
            <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/30" />
            <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/30" />
            <div className="absolute top-1/3 left-0 right-0 h-px bg-white/30" />
            <div className="absolute top-2/3 left-0 right-0 h-px bg-white/30" />
          </div>
        )}
        {gridType === 'golden' && (
          <div className="absolute inset-0 pointer-events-none z-15">
            <div className="absolute left-[38.2%] top-0 bottom-0 w-px bg-amber-400/40" />
            <div className="absolute left-[61.8%] top-0 bottom-0 w-px bg-amber-400/40" />
            <div className="absolute top-[38.2%] left-0 right-0 h-px bg-amber-400/40" />
            <div className="absolute top-[61.8%] left-0 right-0 h-px bg-amber-400/40" />
          </div>
        )}
        {gridType === 'crosshair' && (
          <div className="absolute inset-0 pointer-events-none z-15">
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-cyan-400/40" />
            <div className="absolute top-1/2 left-0 right-0 h-px bg-cyan-400/40" />
          </div>
        )}

        {/* Smart Alignment Snap Guides */}
        {snapGuides.v && (
          <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-cyan-400 pointer-events-none z-35 shadow" />
        )}
        {snapGuides.h && (
          <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-cyan-400 pointer-events-none z-35 shadow" />
        )}

        {/* Social Platform Safe Zone Overlays */}
        {safeZone !== 'none' && (
          <div className="absolute inset-0 pointer-events-none z-25">
            {safeZone === 'broadcast' ? (
              <div className="absolute inset-[7%] border border-dashed border-amber-400/60 rounded">
                <span className="text-[9px] font-bold text-amber-300 bg-black/60 px-1 rounded">Title Safe 90%</span>
              </div>
            ) : (
              <>
                <div className="absolute top-[11%] left-[6%] right-[16%] bottom-[22%] border border-dashed border-emerald-400/60 rounded-lg" />
                <div className="absolute right-2 bottom-[22%] w-10 h-32 border border-rose-400/50 bg-rose-500/10 rounded-lg flex items-center justify-center">
                  <span className="text-[8px] font-bold text-rose-300 -rotate-90 whitespace-nowrap uppercase">{safeZone} UI</span>
                </div>
                <div className="absolute left-2 right-14 bottom-2 h-[18%] border border-rose-400/50 bg-rose-500/10 rounded-lg flex items-center px-2">
                  <span className="text-[9px] font-bold text-rose-300 uppercase">{safeZone} Caption Zone</span>
                </div>
              </>
            )}
          </div>
        )}

        {/* Before / After Split Slider Overlay */}
        {showSplitCompare && (
          <>
            <div
              className="absolute inset-0 overflow-hidden pointer-events-none rounded-lg border-r border-indigo-400/80"
              style={{ width: `${splitPosition}%` }}
            >
              <canvas
                ref={originalCanvasRef}
                style={{ width: `${zoomedW}px`, height: `${zoomedH}px` }}
                className="max-w-none block"
              />
              <div className="absolute top-3 left-3 bg-neutral-950/80 border border-neutral-700/80 text-rose-300 text-[11px] font-semibold px-2 py-0.5 rounded shadow">
                Original (Unedited)
              </div>
            </div>

            <div className="absolute top-3 right-3 bg-neutral-950/80 border border-neutral-700/80 text-emerald-300 text-[11px] font-semibold px-2 py-0.5 rounded shadow pointer-events-none">
              Edited Master
            </div>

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

        {/* Interactive Handles for PiP Video Layers */}
        {!showSplitCompare &&
          videoLayers.map((vLayer) => {
            if (!vLayer.isActive || currentTime < vLayer.startTime || currentTime > vLayer.endTime) return null;
            const isSelected = vLayer.id === selectedVideoLayerId;
            return (
              <div
                key={`pip_${vLayer.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  deselectAll();
                  if (onSelectVideoLayer) onSelectVideoLayer(vLayer.id);
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  handleStartDrag(e.clientX, e.clientY, 'pip', vLayer.id, 'move', vLayer.x, vLayer.y, vLayer.width, vLayer.height);
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, 'pip', vLayer.id, 'move', vLayer.x, vLayer.y, vLayer.width, vLayer.height);
                }}
                style={{
                  left: `${(vLayer.x / 100) * zoomedW}px`,
                  top: `${(vLayer.y / 100) * zoomedH}px`,
                  width: `${(vLayer.width / 100) * zoomedW}px`,
                  height: `${(vLayer.height / 100) * zoomedH}px`,
                }}
                className={`absolute cursor-move touch-none ${
                  isSelected ? 'ring-2 ring-purple-400 z-25' : 'hover:ring-1 hover:ring-purple-400/60 z-12'
                }`}
              >
                {isSelected && (
                  <>
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      className="absolute -top-8 left-0 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-neutral-900/95 border border-purple-500/60 text-[10px] font-bold text-white shadow-xl"
                    >
                      <span className="truncate max-w-[100px] text-purple-300">PiP: {vLayer.name}</span>
                      {onDeleteVideoLayer && (
                        <button
                          onClick={() => onDeleteVideoLayer(vLayer.id)}
                          className="text-neutral-400 hover:text-rose-400"
                          title="Delete PiP Layer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartDrag(e.clientX, e.clientY, 'pip', vLayer.id, 'resize', vLayer.x, vLayer.y, vLayer.width, vLayer.height, 'se');
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, 'pip', vLayer.id, 'resize', vLayer.x, vLayer.y, vLayer.width, vLayer.height, 'se');
                      }}
                      className="absolute -bottom-3 -right-3 w-7 h-7 flex items-center justify-center cursor-nwse-resize z-30"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-purple-500 rounded-full shadow" />
                    </div>
                  </>
                )}
              </div>
            );
          })}

        {/* Interactive Drag Handles for Text Overlays */}
        {!showSplitCompare &&
          texts.map((item) => {
            if (!item.isActive || currentTime < item.startTime || currentTime > item.endTime) return null;
            const isSelected = item.id === selectedTextId;
            return (
              <div
                key={`txt_${item.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  deselectAll();
                  if (onSelectText) onSelectText(item.id);
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  handleStartDrag(e.clientX, e.clientY, 'text', item.id, 'move', item.x, item.y);
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, 'text', item.id, 'move', item.x, item.y);
                }}
                style={{
                  left: `${(item.x / 100) * zoomedW}px`,
                  top: `${(item.y / 100) * zoomedH}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute min-w-[60px] min-h-[26px] cursor-move touch-none rounded ${
                  isSelected ? 'ring-2 ring-amber-400 bg-amber-400/10 z-25' : 'hover:ring-1 hover:ring-amber-400/50 z-14'
                }`}
              >
                {isSelected && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    className="absolute -top-8 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-0.5 rounded bg-neutral-900/95 border border-amber-500/60 text-[10px] font-bold text-amber-300 shadow-lg whitespace-nowrap"
                  >
                    <span>Text</span>
                    {onDeleteText && (
                      <button onClick={() => onDeleteText(item.id)} className="text-neutral-400 hover:text-rose-400">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

        {/* Interactive Drag & Resize Handles for Stickers */}
        {!showSplitCompare &&
          stickers.map((stk) => {
            if (!stk.isActive || currentTime < stk.startTime || currentTime > stk.endTime) return null;
            const isSelected = stk.id === selectedStickerId;
            return (
              <div
                key={`stk_${stk.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  deselectAll();
                  if (onSelectSticker) onSelectSticker(stk.id);
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  handleStartDrag(e.clientX, e.clientY, 'sticker', stk.id, 'move', stk.x, stk.y, stk.width, stk.height);
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, 'sticker', stk.id, 'move', stk.x, stk.y, stk.width, stk.height);
                }}
                style={{
                  left: `${(stk.x / 100) * zoomedW}px`,
                  top: `${(stk.y / 100) * zoomedH}px`,
                  width: `${(stk.width / 100) * zoomedW}px`,
                  height: `${(stk.height / 100) * zoomedH}px`,
                }}
                className={`absolute cursor-move touch-none ${
                  isSelected ? 'ring-2 ring-pink-400 z-25' : 'hover:ring-1 hover:ring-pink-400/50 z-14'
                }`}
              >
                {isSelected && (
                  <>
                    <div
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      className="absolute -top-7 left-0 flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-900/95 border border-pink-500/60 text-[10px] font-bold text-pink-300 shadow"
                    >
                      <span>{stk.name}</span>
                      {onDeleteSticker && (
                        <button onClick={() => onDeleteSticker(stk.id)} className="text-neutral-400 hover:text-rose-400">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartDrag(e.clientX, e.clientY, 'sticker', stk.id, 'resize', stk.x, stk.y, stk.width, stk.height, 'se');
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, 'sticker', stk.id, 'resize', stk.x, stk.y, stk.width, stk.height, 'se');
                      }}
                      className="absolute -bottom-3 -right-3 w-7 h-7 flex items-center justify-center cursor-nwse-resize z-30"
                    >
                      <div className="w-3 h-3 bg-white border-2 border-pink-500 rounded-full shadow" />
                    </div>
                  </>
                )}
              </div>
            );
          })}

        {/* Watermark Overlay Boxes & Resize Handles */}
        {!showSplitCompare &&
          zones.map((zone) => {
            if (!zone.isActive) return null;
            const isSelected = zone.id === selectedZoneId;
            const isVisibleNow =
              currentTime >= zone.startTime && currentTime <= zone.endTime;

            const boxLeft = (zone.x / 100) * zoomedW;
            const boxTop = (zone.y / 100) * zoomedH;
            const boxW = (zone.width / 100) * zoomedW;
            const boxH = (zone.height / 100) * zoomedH;
            const isNearTop = zone.y < 12;

            return (
              <div
                key={zone.id}
                onClick={(e) => {
                  e.stopPropagation();
                  deselectAll();
                  onSelectZone(zone.id);
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  handleStartDrag(e.clientX, e.clientY, 'zone', zone.id, 'move', zone.x, zone.y, zone.width, zone.height);
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  if (e.touches[0]) {
                    handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, 'zone', zone.id, 'move', zone.x, zone.y, zone.width, zone.height);
                  }
                }}
                style={{
                  left: `${boxLeft}px`,
                  top: `${boxTop}px`,
                  width: `${boxW}px`,
                  height: `${boxH}px`,
                }}
                className={`absolute group ${
                  zone.isLocked ? 'cursor-not-allowed' : 'cursor-move'
                } transition-opacity touch-none ${
                  isPlaying && hideMasksOnPlay
                    ? 'opacity-0 pointer-events-none'
                    : isSelected
                    ? 'ring-2 ring-indigo-500 shadow-xl shadow-indigo-950/50 z-20 opacity-100'
                    : 'ring-1 ring-white/40 hover:ring-white/80 z-10'
                } ${!isVisibleNow && !(isPlaying && hideMasksOnPlay) ? 'opacity-40' : ''}`}
              >
                {isSelected ? (
                  <div
                    className={`absolute ${
                      isNearTop ? 'top-full mt-2' : '-top-9'
                    } left-0 flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-semibold bg-neutral-900/95 border border-neutral-700/90 text-white shadow-xl backdrop-blur-md pointer-events-auto z-40`}
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1 text-[10px] text-neutral-300 font-bold px-1 border-r border-neutral-700/80 mr-0.5">
                      <Move className="w-3 h-3 text-indigo-400" />
                      <span className="truncate max-w-[80px]">{zone.name}</span>
                    </div>

                    <button
                      onClick={() => onUpdateZone(zone.id, { type: 'blur' })}
                      className={`p-1 rounded transition-colors ${
                        zone.type === 'blur' ? 'bg-indigo-600 text-white' : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                      }`}
                      title="Gaussian Blur"
                    >
                      <Droplet className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => onUpdateZone(zone.id, { type: 'inpaint' })}
                      className={`p-1 rounded transition-colors ${
                        zone.type === 'inpaint' ? 'bg-indigo-600 text-white' : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                      }`}
                      title="Content-Aware Inpaint"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => onUpdateZone(zone.id, { type: 'mosaic' })}
                      className={`p-1 rounded transition-colors ${
                        zone.type === 'mosaic' ? 'bg-indigo-600 text-white' : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                      }`}
                      title="Pixelate / Mosaic"
                    >
                      <Grid3X3 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => onUpdateZone(zone.id, { type: 'solid' })}
                      className={`p-1 rounded transition-colors ${
                        zone.type === 'solid' ? 'bg-indigo-600 text-white' : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                      }`}
                      title="Solid Box Cover"
                    >
                      <Square className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => onUpdateZone(zone.id, { isLocked: !zone.isLocked })}
                      className={`p-1 rounded transition-colors ${
                        zone.isLocked ? 'bg-amber-600 text-white' : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                      }`}
                      title={zone.isLocked ? 'Unlock Position' : 'Lock Position'}
                    >
                      {zone.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>

                    {onDuplicateZone && (
                      <button
                        onClick={() => onDuplicateZone(zone.id)}
                        className="p-1 text-neutral-400 hover:text-cyan-300 hover:bg-neutral-800 rounded transition-colors ml-0.5 border-l border-neutral-700/80 pl-1.5"
                        title="Duplicate Box"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => onDeleteZone(zone.id)}
                      className="p-1 text-neutral-400 hover:text-rose-400 hover:bg-rose-950/60 rounded transition-colors"
                      title="Delete Box"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="absolute -top-6 left-0 flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-neutral-900/90 text-neutral-300 border border-neutral-700/80 shadow pointer-events-none">
                    {zone.isLocked && <Lock className="w-2.5 h-2.5 text-amber-400" />}
                    <span>{zone.name || zone.type.toUpperCase()}</span>
                  </div>
                )}

                {isSelected && !zone.isLocked && (
                  <>
                    {(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const).map((h) => {
                      const posClasses: Record<string, string> = {
                        nw: '-top-4 -left-4 cursor-nwse-resize',
                        n: '-top-4 left-1/2 -ml-4 cursor-ns-resize',
                        ne: '-top-4 -right-4 cursor-nesw-resize',
                        e: 'top-1/2 -right-4 -mt-4 cursor-ew-resize',
                        se: '-bottom-4 -right-4 cursor-nwse-resize',
                        s: '-bottom-4 left-1/2 -ml-4 cursor-ns-resize',
                        sw: '-bottom-4 -left-4 cursor-nesw-resize',
                        w: 'top-1/2 -left-4 -mt-4 cursor-ew-resize',
                      };
                      return (
                        <div
                          key={h}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            handleStartDrag(e.clientX, e.clientY, 'zone', zone.id, 'resize', zone.x, zone.y, zone.width, zone.height, h);
                          }}
                          onTouchStart={(e) => {
                            e.stopPropagation();
                            if (e.touches[0]) handleStartDrag(e.touches[0].clientX, e.touches[0].clientY, 'zone', zone.id, 'resize', zone.x, zone.y, zone.width, zone.height, h);
                          }}
                          className={`absolute ${posClasses[h]} w-8 h-8 flex items-center justify-center z-30 touch-none`}
                        >
                          <div className="w-3.5 h-3.5 bg-white border-2 border-indigo-600 rounded-full shadow" />
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            );
          })}
      </div>

      {/* Floating Thumb Scrubbing Wheel (when toggled) */}
      {showThumbScrub && onSeek && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-3 bottom-10 z-35 bg-neutral-900/90 backdrop-blur-md border border-indigo-500/40 rounded-2xl p-2.5 flex items-center gap-2.5 shadow-2xl"
        >
          <span className="text-[10px] font-mono tabular-nums text-indigo-300 font-bold">
            {formatDurationSecs(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(0.5, videoDuration)}
            step={0.05}
            value={currentTime}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="w-36 accent-indigo-500 cursor-pointer min-h-[28px]"
            aria-label="Thumb Scrub Wheel"
          />
        </div>
      )}

      {/* Dismissible First-Run Gesture Coaching Hint */}
      {!gestureCoachSeen && onDismissGestureCoach && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            onDismissGestureCoach();
          }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 bg-neutral-900/90 border border-neutral-700 rounded-lg px-3 py-1 text-[11px] text-neutral-300 flex items-center gap-2 cursor-pointer"
        >
          <span>Tip: Double-tap sides to seek · Pinch to resize boxes · Long-press canvas for menu</span>
          <span className="text-indigo-400 font-semibold">Got it</span>
        </div>
      )}

      {/* Bottom Tech Ticker (Zero-Pill Discipline) */}
      <div className="absolute bottom-2 inset-x-0 flex items-center justify-center pointer-events-none z-20">
        <div className="text-[11px] font-mono tabular-nums tracking-tight text-neutral-400 select-none flex items-center gap-2 drop-shadow-sm">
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
