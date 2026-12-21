import React, { useRef, useCallback, useEffect, useState, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Repeat,
  Scissors,
  Clock,
  Split,
  ZoomIn,
  ZoomOut,
  Droplet,
  Type,
  Smile,
  Volume2,
  VolumeX,
  Gauge,
  Zap,
  Video,
  Music,
  Layers,
} from 'lucide-react';
import {
  AudioSettings,
  StickerOverlayItem,
  SubtitleCue,
  TextOverlayItem,
  VideoSettings,
  WatermarkZone,
  VideoLayerItem,
  AudioLayerItem,
} from '../types/editor';

interface TimelinePanelProps {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  settings: VideoSettings;
  onChangeSettings: (settings: VideoSettings) => void;
  zones: WatermarkZone[];
  selectedZoneId: string | null;
  onSelectZone: (id: string | null) => void;
  texts?: TextOverlayItem[];
  selectedTextId?: string | null;
  onSelectText?: (id: string | null) => void;
  subtitles?: SubtitleCue[];
  stickers?: StickerOverlayItem[];
  selectedStickerId?: string | null;
  onSelectSticker?: (id: string | null) => void;
  videoLayers?: VideoLayerItem[];
  selectedVideoLayerId?: string | null;
  onSelectVideoLayer?: (id: string | null) => void;
  audioLayers?: AudioLayerItem[];
  selectedAudioLayerId?: string | null;
  onSelectAudioLayer?: (id: string | null) => void;
  onOpenLayersTab?: () => void;
  onSplitAtPlayhead?: () => void;
  audio?: AudioSettings;
  onChangeAudio?: (audio: AudioSettings) => void;
}

function formatTimecode(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00.00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${mins.toString().padStart(2, '0')}:${secs
    .toString()
    .padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
}

const SPEED_OPTIONS = [0.5, 1.0, 1.25, 1.5, 2.0];

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  currentTime,
  duration,
  isPlaying,
  onTogglePlay,
  onSeek,
  settings,
  onChangeSettings,
  zones,
  selectedZoneId,
  onSelectZone,
  texts = [],
  selectedTextId,
  onSelectText,
  subtitles = [],
  stickers = [],
  selectedStickerId,
  onSelectSticker,
  videoLayers = [],
  selectedVideoLayerId,
  onSelectVideoLayer,
  audioLayers = [],
  selectedAudioLayerId,
  onSelectAudioLayer,
  onOpenLayersTab,
  onSplitAtPlayhead,
  audio,
  onChangeAudio,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const isDraggingScrubberRef = useRef(false);
  const dragTrimTypeRef = useRef<'start' | 'end' | null>(null);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);

  const safeDuration = Math.max(0.1, duration || 1);
  const trimStart = settings.trimStart || 0;
  const trimEnd = settings.trimEnd > trimStart ? settings.trimEnd : safeDuration;

  // Generate simulated procedural audio waveform bars based on duration and audio volume
  const waveformBars = useMemo(() => {
    const BAR_COUNT = 96;
    const bars: number[] = [];
    const baseEnergy = audio ? Math.min(1.5, audio.volume) : 1;

    for (let i = 0; i < BAR_COUNT; i++) {
      // Harmonic wave formula with pseudo-random noise peaks
      const t = i / BAR_COUNT;
      const sin1 = Math.sin(t * 18 * Math.PI);
      const sin2 = Math.sin(t * 42 * Math.PI + 1.2);
      const sin3 = Math.cos(t * 9 * Math.PI);
      const pseudoHash = Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;

      let heightPct =
        (Math.abs(sin1 * 0.45 + sin2 * 0.35 + sin3 * 0.2) * 0.75 + pseudoHash * 0.35) *
        baseEnergy *
        100;
      // Clamp between 8% minimum bar height and 95%
      heightPct = Math.max(8, Math.min(95, heightPct));
      bars.push(heightPct);
    }
    return bars;
  }, [audio?.volume, safeDuration]);

  const handleSeekFromClientX = (clientX: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    onSeek(pct * safeDuration);
  };

  const handleStartTrackScrub = (clientX: number) => {
    isDraggingScrubberRef.current = true;
    handleSeekFromClientX(clientX);
  };

  const handleStartTrim = (type: 'start' | 'end') => {
    dragTrimTypeRef.current = type;
  };

  const handlePointerMove = useCallback(
    (clientX: number) => {
      if (isDraggingScrubberRef.current) {
        handleSeekFromClientX(clientX);
      } else if (dragTrimTypeRef.current && trackRef.current) {
        const rect = trackRef.current.getBoundingClientRect();
        const clickX = clientX - rect.left;
        const pct = Math.max(0, Math.min(1, clickX / rect.width));
        const newTime = pct * safeDuration;

        if (dragTrimTypeRef.current === 'start') {
          const clamped = Math.min(newTime, trimEnd - 0.5);
          onChangeSettings({ ...settings, trimStart: Math.max(0, clamped) });
        } else if (dragTrimTypeRef.current === 'end') {
          const clamped = Math.max(newTime, trimStart + 0.5);
          onChangeSettings({ ...settings, trimEnd: Math.min(safeDuration, clamped) });
        }
      }
    },
    [safeDuration, trimStart, trimEnd, settings, onChangeSettings]
  );

  const handlePointerEnd = useCallback(() => {
    isDraggingScrubberRef.current = false;
    dragTrimTypeRef.current = null;
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => handlePointerMove(e.clientX);
    const onMouseUp = () => handlePointerEnd();

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0 && (isDraggingScrubberRef.current || dragTrimTypeRef.current)) {
        e.preventDefault();
        handlePointerMove(e.touches[0].clientX);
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

  // Spacebar and Arrow hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        onSeek(Math.max(0, currentTime - (e.shiftKey ? 1 : 0.05)));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        onSeek(Math.min(safeDuration, currentTime + (e.shiftKey ? 1 : 0.05)));
      } else if (e.code === 'KeyS' && onSplitAtPlayhead) {
        e.preventDefault();
        onSplitAtPlayhead();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onTogglePlay, onSeek, currentTime, safeDuration, onSplitAtPlayhead]);

  const playheadPct = Math.min(100, (currentTime / safeDuration) * 100);
  const trimStartPct = (trimStart / safeDuration) * 100;
  const trimEndPct = (trimEnd / safeDuration) * 100;

  const currentRate = settings.playbackRate || 1.0;
  const isMuted = audio ? audio.isMuted : settings.isMuted;
  const currentVolume = audio ? audio.volume : settings.volume;

  const toggleMute = () => {
    if (audio && onChangeAudio) {
      onChangeAudio({ ...audio, isMuted: !audio.isMuted });
    } else {
      onChangeSettings({ ...settings, isMuted: !settings.isMuted });
    }
  };

  return (
    <div className="bg-neutral-900/90 border-t border-neutral-800 p-3 flex flex-col gap-2 select-none shrink-0">
      {/* Top Controls Row */}
      <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
        {/* Playback & Frame Stepping */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onSeek(trimStart)}
            className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
            title="Reset to Trim Start"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => onSeek(Math.max(0, currentTime - 0.1))}
            className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
            title="Step Back 1 frame (←)"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            onClick={onTogglePlay}
            className="p-2.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-xl shadow-md shadow-indigo-950/50 transition-all flex items-center justify-center"
            title="Play / Pause (Spacebar)"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={() => onSeek(Math.min(safeDuration, currentTime + 0.1))}
            className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
            title="Step Forward 1 frame (→)"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          {onSplitAtPlayhead && (
            <button
              onClick={onSplitAtPlayhead}
              className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors ml-0.5"
              title="Split Cut at Playhead (S)"
            >
              <Split className="w-4 h-4" />
            </button>
          )}

          {/* Quick Playback Speed Selector */}
          <div className="relative ml-1 hidden sm:block">
            <button
              onClick={() => setShowSpeedMenu(!showSpeedMenu)}
              className="px-2 py-1 bg-neutral-950 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
              title="Playback Rate"
            >
              <Gauge className="w-3.5 h-3.5 text-amber-400" />
              <span>{currentRate}x</span>
            </button>

            {showSpeedMenu && (
              <div className="absolute bottom-full left-0 mb-2 p-1.5 bg-neutral-900 border border-neutral-700 rounded-xl shadow-xl z-40 flex items-center gap-1 backdrop-blur-md">
                {SPEED_OPTIONS.map((rate) => (
                  <button
                    key={rate}
                    onClick={() => {
                      onChangeSettings({ ...settings, playbackRate: rate });
                      setShowSpeedMenu(false);
                    }}
                    className={`px-2 py-1 text-xs font-bold rounded-lg transition-colors ${
                      currentRate === rate
                        ? 'bg-amber-500 text-neutral-950'
                        : 'text-neutral-300 hover:bg-neutral-800'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Audio Mute & Mini-Volume Control */}
          <div className="relative hidden md:flex items-center gap-1">
            <button
              onClick={toggleMute}
              className={`p-1.5 rounded-lg transition-colors ${
                isMuted
                  ? 'text-rose-400 bg-rose-950/40 hover:bg-rose-900/50'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
              }`}
              title={isMuted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min="0"
              max="2"
              step="0.05"
              value={isMuted ? 0 : currentVolume}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                if (audio && onChangeAudio) {
                  onChangeAudio({ ...audio, volume: val, isMuted: val === 0 });
                } else {
                  onChangeSettings({ ...settings, volume: val, isMuted: val === 0 });
                }
              }}
              className="w-16 accent-indigo-500 h-1 bg-neutral-800 rounded-lg cursor-pointer"
              title={`Volume: ${Math.round(currentVolume * 100)}%`}
            />
          </div>
        </div>

        {/* Center: Precision Timecode */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-neutral-950 px-3 py-1.5 rounded-lg border border-neutral-800">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-mono-numbers text-xs font-semibold text-white tracking-wider">
              {formatTimecode(currentTime)}
            </span>
            <span className="text-neutral-600 text-xs font-mono-numbers">/</span>
            <span className="font-mono-numbers text-xs text-neutral-400">
              {formatTimecode(safeDuration)}
            </span>
          </div>

          {(trimStart > 0 || trimEnd < safeDuration) && (
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-amber-400 bg-amber-950/30 border border-amber-900/50 px-2 py-1 rounded">
              <Scissors className="w-3 h-3" />
              <span>Trimmed: {((trimEnd - trimStart) || 0).toFixed(1)}s</span>
            </div>
          )}
        </div>

        {/* Right: Multi-track Legend */}
        <div className="hidden lg:flex items-center gap-3 text-[11px] text-neutral-400">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded bg-indigo-500" />
            <span>Watermarks ({zones.length})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded bg-amber-500" />
            <span>Texts ({texts.length})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded bg-pink-500" />
            <span>Stickers ({stickers.length})</span>
          </div>
        </div>
      </div>

      {/* Interactive Multi-Lane Timeline with Waveform Visualizer */}
      <div className="relative pt-1 pb-1">
        <div
          ref={trackRef}
          onMouseDown={(e) => handleStartTrackScrub(e.clientX)}
          onTouchStart={(e) => {
            if (e.touches[0]) handleStartTrackScrub(e.touches[0].clientX);
          }}
          className="relative h-24 sm:h-26 bg-neutral-950 rounded-xl border border-neutral-800 cursor-pointer overflow-hidden group shadow-inner flex flex-col justify-between py-1.5 px-1 touch-none"
        >
          {/* Audio Waveform Procedural Background Track */}
          <div className="absolute inset-0 flex items-center justify-between px-1 pointer-events-none opacity-30 group-hover:opacity-40 transition-opacity">
            {waveformBars.map((heightPct, idx) => {
              const barPosPct = (idx / waveformBars.length) * 100;
              const isPast = barPosPct <= playheadPct;
              return (
                <div
                  key={idx}
                  style={{ height: `${heightPct}%` }}
                  className={`w-0.5 rounded-full transition-colors ${
                    isPast ? 'bg-cyan-400' : 'bg-neutral-600'
                  }`}
                />
              );
            })}
          </div>

          {/* Subtle time tick marks */}
          <div className="absolute inset-0 flex justify-between pointer-events-none opacity-15 px-2">
            {Array.from({ length: 18 }).map((_, i) => (
              <div key={i} className="w-px h-full bg-neutral-300" />
            ))}
          </div>

          {/* Left Trim Exclusion */}
          {trimStartPct > 0 && (
            <div
              style={{ width: `${trimStartPct}%` }}
              className="absolute left-0 top-0 bottom-0 bg-neutral-950/85 pointer-events-none border-r border-amber-500/50 z-10"
            />
          )}

          {/* Right Trim Exclusion */}
          {trimEndPct < 100 && (
            <div
              style={{ left: `${trimEndPct}%`, right: 0 }}
              className="absolute top-0 bottom-0 bg-neutral-950/85 pointer-events-none border-l border-amber-500/50 z-10"
            />
          )}

          {/* Active trimmed playable range stripe */}
          <div
            style={{
              left: `${trimStartPct}%`,
              width: `${Math.max(0, trimEndPct - trimStartPct)}%`,
            }}
            className="absolute top-0 bottom-0 bg-indigo-950/20 border-y border-indigo-500/20 pointer-events-none"
          />

          {/* Lane 1: PiP Video Overlays */}
          {videoLayers.length > 0 && (
            <div className="relative h-2.5 w-full z-15">
              {videoLayers.map((vLayer) => {
                if (!vLayer.isActive) return null;
                const vStartPct = (vLayer.startTime / safeDuration) * 100;
                const vEndPct = (Math.min(safeDuration, vLayer.endTime) / safeDuration) * 100;
                const vWidthPct = Math.max(1.5, vEndPct - vStartPct);
                const isSelected = vLayer.id === selectedVideoLayerId;

                return (
                  <div
                    key={vLayer.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onSelectVideoLayer) onSelectVideoLayer(vLayer.id);
                    }}
                    style={{ left: `${vStartPct}%`, width: `${vWidthPct}%` }}
                    className={`absolute h-2.5 rounded-full transition-all flex items-center px-1 text-[8px] font-bold truncate ${
                      isSelected
                        ? 'bg-purple-500 text-white ring-1 ring-white shadow'
                        : 'bg-purple-600/70 text-purple-100 hover:bg-purple-500'
                    }`}
                    title={`Video PiP: ${vLayer.name}`}
                  >
                    <span className="truncate">📹 {vLayer.name}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Lane 2: Watermarks */}
          <div className="relative h-2.5 w-full z-15">
            {zones.map((zone) => {
              if (!zone.isActive) return null;
              const zStartPct = (zone.startTime / safeDuration) * 100;
              const zEndPct = (Math.min(safeDuration, zone.endTime) / safeDuration) * 100;
              const zWidthPct = Math.max(1.5, zEndPct - zStartPct);
              const isSelected = zone.id === selectedZoneId;

              return (
                <div
                  key={zone.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectZone(zone.id);
                  }}
                  style={{ left: `${zStartPct}%`, width: `${zWidthPct}%` }}
                  className={`absolute h-2.5 rounded-full transition-all flex items-center px-1 text-[8px] font-bold truncate ${
                    isSelected
                      ? 'bg-indigo-500 text-white ring-1 ring-white shadow'
                      : 'bg-indigo-600/70 text-indigo-100 hover:bg-indigo-500'
                  }`}
                  title={`Watermark: ${zone.name}`}
                >
                  <span className="truncate">{zone.name}</span>
                </div>
              );
            })}
          </div>

          {/* Lane 3: Texts & Subtitles */}
          <div className="relative h-2.5 w-full z-15">
            {texts.map((item) => {
              if (!item.isActive) return null;
              const tStartPct = (item.startTime / safeDuration) * 100;
              const tEndPct = (Math.min(safeDuration, item.endTime) / safeDuration) * 100;
              const tWidthPct = Math.max(1.5, tEndPct - tStartPct);
              const isSelected = item.id === selectedTextId;

              return (
                <div
                  key={item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onSelectText) onSelectText(item.id);
                  }}
                  style={{ left: `${tStartPct}%`, width: `${tWidthPct}%` }}
                  className={`absolute h-2.5 rounded-full transition-all flex items-center px-1 text-[8px] font-bold truncate ${
                    isSelected
                      ? 'bg-amber-400 text-neutral-950 ring-1 ring-white shadow'
                      : 'bg-amber-500/70 text-amber-950 hover:bg-amber-400'
                  }`}
                  title={`Text: ${item.text}`}
                >
                  <span className="truncate">{item.text}</span>
                </div>
              );
            })}
          </div>

          {/* Lane 4: Stickers */}
          <div className="relative h-2.5 w-full z-15">
            {stickers.map((stk) => {
              if (!stk.isActive) return null;
              const sStartPct = (stk.startTime / safeDuration) * 100;
              const sEndPct = (Math.min(safeDuration, stk.endTime) / safeDuration) * 100;
              const sWidthPct = Math.max(1.5, sEndPct - sStartPct);
              const isSelected = stk.id === selectedStickerId;

              return (
                <div
                  key={stk.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onSelectSticker) onSelectSticker(stk.id);
                  }}
                  style={{ left: `${sStartPct}%`, width: `${sWidthPct}%` }}
                  className={`absolute h-2.5 rounded-full transition-all flex items-center px-1 text-[8px] font-bold truncate ${
                    isSelected
                      ? 'bg-pink-500 text-white ring-1 ring-white shadow'
                      : 'bg-pink-600/70 text-pink-100 hover:bg-pink-500'
                  }`}
                  title={`Sticker: ${stk.name}`}
                >
                  <span className="truncate">{stk.name}</span>
                </div>
              );
            })}
          </div>

          {/* Lane 5: Overlapping Audio BGM Tracks */}
          {audioLayers.length > 0 && (
            <div className="relative h-2.5 w-full z-15">
              {audioLayers.map((aLayer) => {
                if (!aLayer.isActive) return null;
                const aStartPct = (aLayer.startTime / safeDuration) * 100;
                const aEndPct = (Math.min(safeDuration, aLayer.endTime) / safeDuration) * 100;
                const aWidthPct = Math.max(1.5, aEndPct - aStartPct);
                const isSelected = aLayer.id === selectedAudioLayerId;

                return (
                  <div
                    key={aLayer.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onSelectAudioLayer) onSelectAudioLayer(aLayer.id);
                    }}
                    style={{ left: `${aStartPct}%`, width: `${aWidthPct}%` }}
                    className={`absolute h-2.5 rounded-full transition-all flex items-center px-1 text-[8px] font-bold truncate ${
                      isSelected
                        ? 'bg-emerald-500 text-neutral-950 ring-1 ring-white shadow'
                        : 'bg-emerald-600/70 text-emerald-100 hover:bg-emerald-500'
                    }`}
                    title={`Audio: ${aLayer.name}`}
                  >
                    <span className="truncate">🎵 {aLayer.name}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Left Trim Handle (with 32px touch target) */}
          <div
            onMouseDown={(e) => {
              e.stopPropagation();
              handleStartTrim('start');
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              handleStartTrim('start');
            }}
            style={{ left: `${trimStartPct}%` }}
            className="absolute top-0 bottom-0 w-8 -ml-4 cursor-ew-resize z-20 flex items-center justify-center touch-none group"
            title="Drag to trim start"
          >
            <div className="w-2 h-7 bg-amber-400 group-hover:bg-amber-300 rounded-sm shadow-md flex items-center justify-center">
              <div className="w-0.5 h-3 bg-neutral-950 rounded-full" />
            </div>
          </div>

          {/* Right Trim Handle (with 32px touch target) */}
          <div
            onMouseDown={(e) => {
              e.stopPropagation();
              handleStartTrim('end');
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              handleStartTrim('end');
            }}
            style={{ left: `${trimEndPct}%` }}
            className="absolute top-0 bottom-0 w-8 -ml-4 cursor-ew-resize z-20 flex items-center justify-center touch-none group"
            title="Drag to trim end"
          >
            <div className="w-2 h-7 bg-amber-400 group-hover:bg-amber-300 rounded-sm shadow-md flex items-center justify-center">
              <div className="w-0.5 h-3 bg-neutral-950 rounded-full" />
            </div>
          </div>

          {/* Playhead Needle */}
          <div
            style={{ left: `${playheadPct}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-white pointer-events-none z-30 shadow-lg"
          >
            <div className="absolute -top-1 -left-2 w-4 h-3 bg-white rounded-sm shadow-md" />
          </div>
        </div>
      </div>
    </div>
  );
};
