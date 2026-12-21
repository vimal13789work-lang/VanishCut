import React, { useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  Scissors,
  Droplet,
  Sparkles,
  Grid3X3,
  Type,
  Camera,
  SplitSquareVertical,
  Upload,
  Trash2,
  HelpCircle,
  Crop,
  Copy,
  ChevronRight,
  StepBack,
  StepForward,
  CornerDownRight,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';

export interface ContextMenuPosition {
  x: number;
  y: number;
  videoPctX: number;
  videoPctY: number;
}

export interface ContextMenuProps {
  position: ContextMenuPosition | null;
  onClose: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeekRelative: (seconds: number) => void;
  onSetTrimStart: () => void;
  onSetTrimEnd: () => void;
  onSplitAtPlayhead: () => void;
  onAddZoneAtPos: (type: 'blur' | 'inpaint' | 'mosaic' | 'text', x: number, y: number) => void;
  onCleanEdgeCrop: () => void;
  showSplitCompare: boolean;
  onToggleSplitCompare: () => void;
  onCaptureSnapshot: () => void;
  onCopyTimecode: () => void;
  onOpenUpload: () => void;
  onDeleteVideo: () => void;
  onOpenShortcuts: () => void;
  onOpenMacros?: () => void;
  currentTimeFormatted: string;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  position,
  onClose,
  isPlaying,
  onTogglePlay,
  onSeekRelative,
  onSetTrimStart,
  onSetTrimEnd,
  onSplitAtPlayhead,
  onAddZoneAtPos,
  onCleanEdgeCrop,
  showSplitCompare,
  onToggleSplitCompare,
  onCaptureSnapshot,
  onCopyTimecode,
  onOpenUpload,
  onDeleteVideo,
  onOpenShortcuts,
  onOpenMacros,
  currentTimeFormatted,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside or scrolling
  useEffect(() => {
    if (!position) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleScroll = () => onClose();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [position, onClose]);

  if (!position) return null;

  // Clamp menu to screen bounds
  const menuWidth = 240;
  const menuHeight = 440;
  const left = Math.min(position.x, window.innerWidth - menuWidth - 12);
  const top = Math.min(position.y, window.innerHeight - menuHeight - 12);

  return (
    <div
      ref={menuRef}
      style={{ left: `${Math.max(12, left)}px`, top: `${Math.max(12, top)}px` }}
      className="fixed z-50 w-60 bg-neutral-900/95 backdrop-blur-xl border border-neutral-800 rounded-2xl shadow-2xl p-1.5 text-xs text-neutral-200 select-none animate-in fade-in zoom-in-95 duration-100 font-['Plus_Jakarta_Sans',sans-serif]"
    >
      {/* Timecode badge */}
      <div className="px-2.5 py-1.5 mb-1 flex items-center justify-between border-b border-neutral-800/80 text-[11px] text-neutral-400">
        <span className="font-mono-numbers font-semibold text-neutral-300">
          ⏱ {currentTimeFormatted}
        </span>
        <button
          onClick={() => {
            onCopyTimecode();
            onClose();
          }}
          className="text-[10px] text-indigo-400 hover:text-indigo-300 transition-colors flex items-center gap-1 font-medium"
        >
          <Copy className="w-2.5 h-2.5" />
          <span>Copy</span>
        </button>
      </div>

      {/* Playback Controls */}
      <button
        onClick={() => {
          onTogglePlay();
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
      >
        <div className="flex items-center gap-2">
          {isPlaying ? (
            <Pause className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Play className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span>{isPlaying ? 'Pause Video' : 'Play Video'}</span>
        </div>
        <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-neutral-950 border border-neutral-800 rounded text-neutral-400">
          Space
        </kbd>
      </button>

      <div className="grid grid-cols-2 gap-1 my-0.5">
        <button
          onClick={() => {
            onSeekRelative(-5);
            onClose();
          }}
          className="flex items-center justify-between px-2 py-1 rounded hover:bg-neutral-800 text-[11px] text-neutral-300"
        >
          <div className="flex items-center gap-1">
            <StepBack className="w-3 h-3 text-neutral-400" />
            <span>-5s</span>
          </div>
          <kbd className="text-[9px] font-mono text-neutral-500">⇧←</kbd>
        </button>
        <button
          onClick={() => {
            onSeekRelative(5);
            onClose();
          }}
          className="flex items-center justify-between px-2 py-1 rounded hover:bg-neutral-800 text-[11px] text-neutral-300"
        >
          <div className="flex items-center gap-1">
            <StepForward className="w-3 h-3 text-neutral-400" />
            <span>+5s</span>
          </div>
          <kbd className="text-[9px] font-mono text-neutral-500">⇧→</kbd>
        </button>
      </div>

      <div className="h-px bg-neutral-800/80 my-1" />

      {/* Watermark Erase Quick Adds (At Cursor Position) */}
      <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500">
        Erase at Click Position ({Math.round(position.videoPctX)}%, {Math.round(position.videoPctY)}%)
      </div>

      <button
        onClick={() => {
          onAddZoneAtPos('blur', position.videoPctX, position.videoPctY);
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
      >
        <div className="flex items-center gap-2">
          <Droplet className="w-3.5 h-3.5 text-indigo-400" />
          <span>Add Blur Box Here</span>
        </div>
        <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-neutral-950 border border-neutral-800 rounded text-neutral-400">
          N
        </kbd>
      </button>

      <button
        onClick={() => {
          onAddZoneAtPos('inpaint', position.videoPctX, position.videoPctY);
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          <span>Add Inpaint Patch Here</span>
        </div>
      </button>

      <button
        onClick={() => {
          onAddZoneAtPos('mosaic', position.videoPctX, position.videoPctY);
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
      >
        <div className="flex items-center gap-2">
          <Grid3X3 className="w-3.5 h-3.5 text-cyan-400" />
          <span>Add Pixelate Censor</span>
        </div>
      </button>

      <div className="h-px bg-neutral-800/80 my-1" />

      {/* Editing & Trimming */}
      <button
        onClick={() => {
          onSplitAtPlayhead();
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
      >
        <div className="flex items-center gap-2">
          <Scissors className="w-3.5 h-3.5 text-cyan-400" />
          <span>Split at Playhead</span>
        </div>
        <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-neutral-950 border border-neutral-800 rounded text-neutral-400">
          S
        </kbd>
      </button>

      <div className="grid grid-cols-2 gap-1 my-0.5">
        <button
          onClick={() => {
            onSetTrimStart();
            onClose();
          }}
          className="flex items-center justify-between px-2 py-1 rounded hover:bg-neutral-800 text-[11px] text-neutral-300"
        >
          <span>Set Trim Start</span>
          <kbd className="text-[9px] font-mono text-neutral-400">I</kbd>
        </button>
        <button
          onClick={() => {
            onSetTrimEnd();
            onClose();
          }}
          className="flex items-center justify-between px-2 py-1 rounded hover:bg-neutral-800 text-[11px] text-neutral-300"
        >
          <span>Set Trim End</span>
          <kbd className="text-[9px] font-mono text-neutral-400">O</kbd>
        </button>
      </div>

      <button
        onClick={() => {
          onCleanEdgeCrop();
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
      >
        <div className="flex items-center gap-2">
          <Crop className="w-3.5 h-3.5 text-amber-400" />
          <span>Auto Trim 4% Borders</span>
        </div>
      </button>

      <div className="h-px bg-neutral-800/80 my-1" />

      {/* Compare & Capture */}
      <button
        onClick={() => {
          onToggleSplitCompare();
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
      >
        <div className="flex items-center gap-2">
          <SplitSquareVertical className="w-3.5 h-3.5 text-indigo-400" />
          <span>{showSplitCompare ? 'Hide Split Compare' : 'Before / After Compare'}</span>
        </div>
        <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-neutral-950 border border-neutral-800 rounded text-neutral-400">
          C
        </kbd>
      </button>

      <button
        onClick={() => {
          onCaptureSnapshot();
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
      >
        <div className="flex items-center gap-2">
          <Camera className="w-3.5 h-3.5 text-emerald-400" />
          <span>Save Clean Snapshot</span>
        </div>
        <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-neutral-950 border border-neutral-800 rounded text-neutral-400">
          P
        </kbd>
      </button>

      {onOpenMacros && (
        <button
          onClick={() => {
            onOpenMacros();
            onClose();
          }}
          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors text-amber-300"
        >
          <div className="flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 fill-amber-400" />
            <span>⚡ Run Predefined Macro</span>
          </div>
          <span className="text-[10px] text-amber-400/80 font-bold">1-Click</span>
        </button>
      )}

      <div className="h-px bg-neutral-800/80 my-1" />

      {/* Video & Project Management */}
      <button
        onClick={() => {
          onOpenUpload();
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
      >
        <div className="flex items-center gap-2">
          <Upload className="w-3.5 h-3.5 text-cyan-400" />
          <span>Change / Replace Video</span>
        </div>
        <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-neutral-950 border border-neutral-800 rounded text-neutral-400">
          U
        </kbd>
      </button>

      <button
        onClick={() => {
          onDeleteVideo();
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-rose-950/70 hover:text-rose-300 text-rose-400 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Trash2 className="w-3.5 h-3.5" />
          <span className="font-semibold">Remove / Delete Video</span>
        </div>
      </button>

      <div className="h-px bg-neutral-800/80 my-1" />

      {/* Help & Shortcuts */}
      <button
        onClick={() => {
          onOpenShortcuts();
          onClose();
        }}
        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors text-neutral-400 hover:text-neutral-200"
      >
        <div className="flex items-center gap-2">
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Keyboard Shortcuts</span>
        </div>
        <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-neutral-950 border border-neutral-800 rounded text-neutral-400">
          ?
        </kbd>
      </button>
    </div>
  );
};
