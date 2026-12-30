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
  Volume2,
  VolumeX,
  Gauge,
  Magnet,
  Flag,
} from 'lucide-react';
import {
  AudioSettings,
  StickerOverlayItem,
  SubtitleCue,
  TextOverlayItem,
  TimelineMarker,
  VideoSettings,
  WatermarkZone,
  VideoLayerItem,
  AudioLayerItem,
} from '../types/editor';
import { buildBezierSpeedRampCurve, extractFilmstripTimestamps } from '../utils/advancedVideoAlgorithms';
import { closeTimelineRippleGaps } from '../utils/autoUxEngine';
import { multiTrackAudio } from '../utils/audioLayerEngine';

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
  onUpdateZone?: (id: string, updates: Partial<WatermarkZone>) => void;
  texts?: TextOverlayItem[];
  selectedTextId?: string | null;
  onSelectText?: (id: string | null) => void;
  onUpdateText?: (id: string, updates: Partial<TextOverlayItem>) => void;
  subtitles?: SubtitleCue[];
  stickers?: StickerOverlayItem[];
  selectedStickerId?: string | null;
  onSelectSticker?: (id: string | null) => void;
  onUpdateSticker?: (id: string, updates: Partial<StickerOverlayItem>) => void;
  videoLayers?: VideoLayerItem[];
  selectedVideoLayerId?: string | null;
  onSelectVideoLayer?: (id: string | null) => void;
  onUpdateVideoLayer?: (id: string, updates: Partial<VideoLayerItem>) => void;
  audioLayers?: AudioLayerItem[];
  selectedAudioLayerId?: string | null;
  onSelectAudioLayer?: (id: string | null) => void;
  onUpdateAudioLayer?: (id: string, updates: Partial<AudioLayerItem>) => void;
  markers?: TimelineMarker[];
  onAddMarker?: () => void;
  onDeleteMarker?: (id: string) => void;
  loopTrim?: boolean;
  onToggleLoopTrim?: () => void;
  onRippleTrimLeft?: () => void;
  onRippleTrimRight?: () => void;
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

type LaneDragState = {
  kind: 'zone' | 'text' | 'sticker' | 'video' | 'audio';
  id: string;
  mode: 'move' | 'start' | 'end';
  originClientX: number;
  origStart: number;
  origEnd: number;
} | null;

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
  onUpdateZone,
  texts = [],
  selectedTextId,
  onSelectText,
  onUpdateText,
  stickers = [],
  selectedStickerId,
  onSelectSticker,
  onUpdateSticker,
  videoLayers = [],
  selectedVideoLayerId,
  onSelectVideoLayer,
  onUpdateVideoLayer,
  audioLayers = [],
  selectedAudioLayerId,
  onSelectAudioLayer,
  onUpdateAudioLayer,
  markers = [],
  onAddMarker,
  onDeleteMarker,
  loopTrim = false,
  onToggleLoopTrim,
  onRippleTrimLeft,
  onRippleTrimRight,
  onSplitAtPlayhead,
  audio,
  onChangeAudio,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const isDraggingScrubberRef = useRef(false);
  const dragTrimTypeRef = useRef<'start' | 'end' | null>(null);
  const laneDragRef = useRef<LaneDragState>(null);

  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [timelineZoom, setTimelineZoom] = useState(1);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [tracksCollapsed, setTracksCollapsed] = useState(false);
  const [showFilmstrip, setShowFilmstrip] = useState(true);
  const [scrubAudioEnabled, setScrubAudioEnabled] = useState(false);
  const lastBlipTimeRef = useRef<number>(0);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [editingTime, setEditingTime] = useState(false);
  const [timeInputVal, setTimeInputVal] = useState('');

  const safeDuration = Math.max(0.1, duration || 1);
  const trimStart = settings.trimStart || 0;
  const trimEnd = settings.trimEnd > trimStart ? settings.trimEnd : safeDuration;
  const filmstripStamps = useMemo(() => extractFilmstripTimestamps(safeDuration, 8), [safeDuration]);

  const waveformBars = useMemo(() => {
    const BAR_COUNT = Math.min(180, Math.round(96 * timelineZoom));
    const bars: number[] = [];
    const baseEnergy = audio ? Math.min(1.5, audio.volume) : 1;

    for (let i = 0; i < BAR_COUNT; i++) {
      const t = i / BAR_COUNT;
      const sin1 = Math.sin(t * 18 * Math.PI);
      const sin2 = Math.sin(t * 42 * Math.PI + 1.2);
      const sin3 = Math.cos(t * 9 * Math.PI);
      const pseudoHash = Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;

      let heightPct =
        (Math.abs(sin1 * 0.45 + sin2 * 0.35 + sin3 * 0.2) * 0.75 + pseudoHash * 0.35) *
        baseEnergy *
        100;
      heightPct = Math.max(8, Math.min(95, heightPct));
      bars.push(heightPct);
    }
    return bars;
  }, [audio?.volume, timelineZoom]);

  const snapTimeIfClose = useCallback(
    (t: number): number => {
      if (!snapEnabled) return t;
      const targets = [currentTime, trimStart, trimEnd, ...markers.map((m) => m.time)];
      for (const anchor of targets) {
        if (Math.abs(t - anchor) < 0.22) return anchor;
      }
      return t;
    },
    [snapEnabled, currentTime, trimStart, trimEnd, markers]
  );

  const handleSeekFromClientX = (clientX: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    const nextSec = pct * safeDuration;
    onSeek(nextSec);
    if (scrubAudioEnabled && performance.now() - lastBlipTimeRef.current > 65) {
      lastBlipTimeRef.current = performance.now();
      multiTrackAudio.triggerScrubBlip(280 + pct * 360);
    }
  };

  const handleStartTrackScrub = (clientX: number) => {
    isDraggingScrubberRef.current = true;
    handleSeekFromClientX(clientX);
  };

  const handleStartTrim = (type: 'start' | 'end') => {
    dragTrimTypeRef.current = type;
  };

  const commitLaneUpdate = useCallback(
    (kind: 'zone' | 'text' | 'sticker' | 'video' | 'audio', id: string, startTime: number, endTime: number) => {
      const payload = {
        startTime: Number(Math.max(0, startTime).toFixed(2)),
        endTime: Number(Math.min(safeDuration, endTime).toFixed(2)),
      };
      if (kind === 'zone' && onUpdateZone) onUpdateZone(id, payload);
      if (kind === 'text' && onUpdateText) onUpdateText(id, payload);
      if (kind === 'sticker' && onUpdateSticker) onUpdateSticker(id, payload);
      if (kind === 'video' && onUpdateVideoLayer) onUpdateVideoLayer(id, payload);
      if (kind === 'audio' && onUpdateAudioLayer) onUpdateAudioLayer(id, payload);
    },
    [safeDuration, onUpdateZone, onUpdateText, onUpdateSticker, onUpdateVideoLayer, onUpdateAudioLayer]
  );

  const handlePointerMove = useCallback(
    (clientX: number) => {
      if (isDraggingScrubberRef.current) {
        handleSeekFromClientX(clientX);
      } else if (dragTrimTypeRef.current && trackRef.current) {
        const rect = trackRef.current.getBoundingClientRect();
        const clickX = clientX - rect.left;
        const pct = Math.max(0, Math.min(1, clickX / rect.width));
        const newTime = snapTimeIfClose(pct * safeDuration);

        if (dragTrimTypeRef.current === 'start') {
          const clamped = Math.min(newTime, trimEnd - 0.5);
          onChangeSettings({ ...settings, trimStart: Math.max(0, clamped) });
        } else if (dragTrimTypeRef.current === 'end') {
          const clamped = Math.max(newTime, trimStart + 0.5);
          onChangeSettings({ ...settings, trimEnd: Math.min(safeDuration, clamped) });
        }
      } else if (laneDragRef.current && trackRef.current) {
        const drag = laneDragRef.current;
        const rect = trackRef.current.getBoundingClientRect();
        const deltaSec = ((clientX - drag.originClientX) / Math.max(1, rect.width)) * safeDuration;
        const span = drag.origEnd - drag.origStart;

        if (drag.mode === 'move') {
          let nextStart = Math.max(0, Math.min(safeDuration - span, drag.origStart + deltaSec));
          nextStart = snapTimeIfClose(nextStart);
          commitLaneUpdate(drag.kind, drag.id, nextStart, Math.min(safeDuration, nextStart + span));
        } else if (drag.mode === 'start') {
          const nextStart = snapTimeIfClose(Math.max(0, Math.min(drag.origEnd - 0.3, drag.origStart + deltaSec)));
          commitLaneUpdate(drag.kind, drag.id, nextStart, drag.origEnd);
        } else if (drag.mode === 'end') {
          const nextEnd = snapTimeIfClose(Math.min(safeDuration, Math.max(drag.origStart + 0.3, drag.origEnd + deltaSec)));
          commitLaneUpdate(drag.kind, drag.id, drag.origStart, nextEnd);
        }
      }
    },
    [safeDuration, trimStart, trimEnd, settings, onChangeSettings, snapTimeIfClose, commitLaneUpdate]
  );

  const handlePointerEnd = useCallback(() => {
    isDraggingScrubberRef.current = false;
    dragTrimTypeRef.current = null;
    laneDragRef.current = null;
  }, []);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => handlePointerMove(e.clientX);
    const onMouseUp = () => handlePointerEnd();

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0 && (isDraggingScrubberRef.current || dragTrimTypeRef.current || laneDragRef.current)) {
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

  const startLaneDrag = (
    e: React.MouseEvent | React.TouchEvent,
    kind: 'zone' | 'text' | 'sticker' | 'video' | 'audio',
    id: string,
    mode: 'move' | 'start' | 'end',
    origStart: number,
    origEnd: number
  ) => {
    e.stopPropagation();
    const clientX = 'touches' in e ? e.touches[0]?.clientX || 0 : e.clientX;
    laneDragRef.current = { kind, id, mode, originClientX: clientX, origStart, origEnd };
  };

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
    <div className="bg-neutral-900/90 border-t border-neutral-800 p-2.5 sm:p-3 flex flex-col gap-2 select-none shrink-0">
      {/* Top Controls Row */}
      <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex items-center gap-1 sm:gap-1.5">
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
            title="Step Back (←)"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            onClick={onTogglePlay}
            className="p-2.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-xl shadow-md shadow-indigo-950/50 transition-all flex items-center justify-center"
            title="Play / Pause (Spacebar)"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>

          <button
            onClick={() => onSeek(Math.min(safeDuration, currentTime + 0.1))}
            className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
            title="Step Forward (→)"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          {onSplitAtPlayhead && (
            <button
              onClick={onSplitAtPlayhead}
              className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
              title="Split Cut at Playhead (S)"
            >
              <Split className="w-4 h-4" />
            </button>
          )}

          {onRippleTrimLeft && (
            <button
              onClick={onRippleTrimLeft}
              className="hidden sm:inline-flex px-1.5 py-1 text-[10px] font-mono font-bold text-neutral-400 hover:text-amber-300 bg-neutral-950 border border-neutral-800 rounded-lg"
              title="Set Trim Start to Playhead (Q)"
            >
              [Q
            </button>
          )}
          {onRippleTrimRight && (
            <button
              onClick={onRippleTrimRight}
              className="hidden sm:inline-flex px-1.5 py-1 text-[10px] font-mono font-bold text-neutral-400 hover:text-amber-300 bg-neutral-950 border border-neutral-800 rounded-lg"
              title="Set Trim End to Playhead (W)"
            >
              W]
            </button>
          )}

          {onToggleLoopTrim && (
            <button
              onClick={onToggleLoopTrim}
              className={`p-1.5 rounded-lg transition-colors ${
                loopTrim ? 'text-cyan-300 bg-cyan-950/60 border border-cyan-500/40' : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
              }`}
              title="Loop Trimmed Region"
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
          )}

          {onAddMarker && (
            <button
              onClick={onAddMarker}
              className="p-1.5 text-neutral-400 hover:text-amber-400 rounded-lg hover:bg-neutral-800 transition-colors"
              title="Drop Timeline Marker (M)"
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Quick Speed */}
          <div className="relative ml-0.5 hidden sm:block">
            <button
              onClick={() => setShowSpeedMenu(!showSpeedMenu)}
              className="px-2 py-1 bg-neutral-950 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
              title="Playback Rate"
            >
              <Gauge className="w-3.5 h-3.5 text-amber-400" />
              <span>{currentRate}x</span>
            </button>

            {showSpeedMenu && (
              <div className="absolute bottom-full left-0 mb-2 p-2 bg-neutral-900 border border-neutral-700 rounded-xl shadow-xl z-40 flex flex-col gap-1.5 backdrop-blur-md min-w-[210px]">
                <div className="flex items-center gap-1">
                  {SPEED_OPTIONS.map((rate) => (
                    <button
                      key={rate}
                      onClick={() => {
                        onChangeSettings({ ...settings, playbackRate: rate, speedRampCurve: undefined });
                        setShowSpeedMenu(false);
                      }}
                      className={`px-2 py-1 text-xs font-bold rounded-lg transition-colors ${
                        currentRate === rate && !settings.speedRampCurve?.length
                          ? 'bg-amber-500 text-neutral-950'
                          : 'text-neutral-300 hover:bg-neutral-800'
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>
                <div className="border-t border-neutral-800 pt-1.5 flex items-center gap-1 text-[10px]">
                  {(['hero_dip', 'ramp_up', 'bullet_time'] as const).map((ramp) => (
                    <button
                      key={ramp}
                      onClick={() => {
                        onChangeSettings({
                          ...settings,
                          speedRampCurve: buildBezierSpeedRampCurve(safeDuration, ramp),
                        });
                        setShowSpeedMenu(false);
                      }}
                      className="flex-1 py-1 px-1.5 rounded bg-neutral-950 hover:bg-indigo-600 border border-neutral-800 text-neutral-200 font-semibold capitalize"
                    >
                      {ramp.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="relative hidden md:flex items-center gap-1">
            <button
              onClick={toggleMute}
              className={`p-1.5 rounded-lg transition-colors ${
                isMuted ? 'text-rose-400 bg-rose-950/40' : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
              }`}
              title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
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

        {/* Center: Click-to-Seek Editable Timecode */}
        <div className="flex items-center gap-2">
          {editingTime ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseFloat(timeInputVal);
                if (!isNaN(parsed)) onSeek(Math.max(0, Math.min(safeDuration, parsed)));
                setEditingTime(false);
              }}
            >
              <input
                autoFocus
                type="number"
                step="0.1"
                value={timeInputVal}
                onChange={(e) => setTimeInputVal(e.target.value)}
                onBlur={() => setEditingTime(false)}
                className="w-20 bg-neutral-950 border border-indigo-500 rounded px-2 py-1 text-xs font-mono text-white focus:outline-none"
                placeholder="sec"
              />
            </form>
          ) : (
            <button
              onClick={() => {
                setTimeInputVal(currentTime.toFixed(2));
                setEditingTime(true);
              }}
              className="flex items-center gap-1.5 bg-neutral-950 px-2.5 py-1 rounded-lg border border-neutral-800 hover:border-indigo-500/60"
              title="Click to jump to exact second"
            >
              <Clock className="w-3.5 h-3.5 text-indigo-400" />
              <span className="font-mono-numbers text-xs font-semibold text-white tracking-wider">
                {formatTimecode(currentTime)}
              </span>
              <span className="text-neutral-600 text-xs font-mono-numbers">/</span>
              <span className="font-mono-numbers text-xs text-neutral-400">
                {formatTimecode(safeDuration)}
              </span>
            </button>
          )}

          {(trimStart > 0 || trimEnd < safeDuration) && (
            <div className="hidden sm:flex items-center gap-1 text-[11px] text-amber-400 bg-amber-950/30 border border-amber-900/50 px-2 py-1 rounded">
              <Scissors className="w-3 h-3" />
              <span>{(trimEnd - trimStart).toFixed(1)}s</span>
            </div>
          )}
        </div>

        {/* Right: Filmstrip, Cross-Dissolve, Scrub SFX, Track Collapse, Snap & Zoom */}
        <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-neutral-400">
          <button
            onClick={() => onChangeSettings({ ...settings, crossDissolveSec: settings.crossDissolveSec ? 0 : 0.4 })}
            className={`px-2 py-1 rounded-lg border text-[11px] font-semibold ${
              settings.crossDissolveSec ? 'bg-cyan-950/60 border-cyan-500/60 text-cyan-200' : 'bg-neutral-950 border-neutral-800 text-neutral-400'
            }`}
            title="Toggle 0.4s Cross-Dissolve transition"
          >
            Dissolve
          </button>
          <button
            onClick={() => setScrubAudioEnabled(!scrubAudioEnabled)}
            className={`px-2 py-1 rounded-lg border text-[11px] font-semibold ${
              scrubAudioEnabled ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200' : 'bg-neutral-950 border-neutral-800 text-neutral-400'
            }`}
            title="Play audio pitch blips while scrubbing"
          >
            Scrub SFX
          </button>
          <button
            onClick={() => setShowFilmstrip(!showFilmstrip)}
            className={`px-2 py-1 rounded-lg border text-[11px] font-semibold ${
              showFilmstrip ? 'bg-neutral-800 border-neutral-700 text-neutral-200' : 'bg-neutral-950 border-neutral-800 text-neutral-500'
            }`}
            title="Toggle ruler filmstrip ticks"
          >
            Strip
          </button>
          <button
            onClick={() => {
              if (texts.length > 0 && onUpdateText) {
                closeTimelineRippleGaps(texts).forEach((t) => onUpdateText(t.id, { startTime: t.startTime, endTime: t.endTime }));
              }
              if (videoLayers.length > 0 && onUpdateVideoLayer) {
                closeTimelineRippleGaps(videoLayers).forEach((v) => onUpdateVideoLayer(v.id, { startTime: v.startTime, endTime: v.endTime }));
              }
            }}
            className="px-2 py-1 rounded-lg border bg-neutral-950 border-neutral-800 text-neutral-300 hover:text-white text-[11px] font-semibold"
            title="Ripple close timeline gaps on overlay & PiP tracks"
          >
            Close Gaps
          </button>
          <button
            onClick={() => setTimelineZoom(1)}
            className="px-2 py-1 rounded-lg border bg-neutral-950 border-neutral-800 text-neutral-300 hover:text-white text-[11px] font-semibold"
            title="Fit full clip width inside timeline viewport"
          >
            Fit
          </button>
          <button
            onClick={() => setTracksCollapsed(!tracksCollapsed)}
            className="px-2 py-1 rounded-lg border bg-neutral-950 border-neutral-800 text-neutral-300 hover:text-white text-[11px] font-semibold"
            title="Collapse/Expand track lanes"
          >
            {tracksCollapsed ? 'Expand' : 'Compact'}
          </button>
          <button
            onClick={() => setSnapEnabled(!snapEnabled)}
            className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
              snapEnabled ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300' : 'bg-neutral-950 border-neutral-800 text-neutral-500'
            }`}
            title="Magnetic Playhead/Marker Snapping"
          >
            <Magnet className="w-3 h-3" />
            <span>Snap</span>
          </button>
          <div className="flex items-center gap-1 bg-neutral-950 border border-neutral-800 px-2 py-1 rounded-lg">
            <ZoomIn className="w-3 h-3 text-neutral-400" />
            <input
              type="range"
              min="1"
              max="5"
              step="0.5"
              value={timelineZoom}
              onChange={(e) => setTimelineZoom(parseFloat(e.target.value))}
              className="w-16 accent-indigo-500 h-1 cursor-pointer"
              title={`Timeline Zoom: ${timelineZoom}x`}
            />
            <span className="text-[10px] font-mono text-neutral-300 w-5">{timelineZoom}x</span>
          </div>
        </div>
      </div>

      {/* Scrollable Interactive Multi-Lane Timeline */}
      <div className="relative pt-1 pb-1 overflow-x-auto custom-scrollbar">
        <div
          ref={trackRef}
          onMouseDown={(e) => handleStartTrackScrub(e.clientX)}
          onTouchStart={(e) => {
            if (e.touches[0]) handleStartTrackScrub(e.touches[0].clientX);
          }}
          onMouseMove={(e) => {
            if (!trackRef.current) return;
            const rect = trackRef.current.getBoundingClientRect();
            const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            setHoverTime(pct * safeDuration);
          }}
          onMouseLeave={() => setHoverTime(null)}
          style={{ width: `${timelineZoom * 100}%`, minWidth: '100%' }}
          className={`relative ${tracksCollapsed ? 'h-16' : 'h-28'} bg-neutral-950 rounded-xl border border-neutral-800 cursor-pointer overflow-hidden group shadow-inner flex flex-col justify-between py-1.5 px-1 touch-none transition-all`}
        >
          {/* Filmstrip Timestamp Ruler */}
          {showFilmstrip && (
            <div className="flex justify-between px-2 text-[9px] font-mono-numbers text-neutral-500 pointer-events-none z-5">
              {filmstripStamps.map((st, idx) => (
                <span key={idx}>{st.toFixed(1)}s</span>
              ))}
            </div>
          )}

          {/* Hover Scrub Preview */}
          {hoverTime !== null && (
            <div
              style={{ left: `${(hoverTime / safeDuration) * 100}%` }}
              className="absolute top-0.5 -translate-x-1/2 px-1.5 py-0.5 rounded bg-neutral-900/90 border border-neutral-700 text-[9px] font-mono text-cyan-300 pointer-events-none z-35"
            >
              {hoverTime.toFixed(2)}s
            </div>
          )}

          {/* Waveform Bars */}
          <div className="absolute inset-0 flex items-center justify-between px-1 pointer-events-none opacity-25 group-hover:opacity-40 transition-opacity">
            {waveformBars.map((heightPct, idx) => {
              const barPosPct = (idx / waveformBars.length) * 100;
              const isPast = barPosPct <= playheadPct;
              return (
                <div
                  key={idx}
                  style={{ height: `${heightPct}%` }}
                  className={`w-0.5 rounded-full transition-colors ${isPast ? 'bg-cyan-400' : 'bg-neutral-600'}`}
                />
              );
            })}
          </div>

          {/* Time Ticks */}
          <div className="absolute inset-0 flex justify-between pointer-events-none opacity-15 px-2">
            {Array.from({ length: Math.round(18 * timelineZoom) }).map((_, i) => (
              <div key={i} className="w-px h-full bg-neutral-300" />
            ))}
          </div>

          {/* Timeline Markers Flags */}
          {markers.map((marker) => {
            const mPct = (marker.time / safeDuration) * 100;
            return (
              <div
                key={marker.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSeek(marker.time);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (onDeleteMarker) onDeleteMarker(marker.id);
                }}
                style={{ left: `${mPct}%` }}
                className="absolute top-0 bottom-0 w-px bg-amber-400/70 z-25 cursor-pointer"
                title={`${marker.label} (${marker.time.toFixed(1)}s) — Right-click to remove`}
              >
                <div
                  className="w-2.5 h-2.5 -ml-1 rotate-45 rounded-xs shadow"
                  style={{ backgroundColor: marker.color || '#f59e0b' }}
                />
              </div>
            );
          })}

          {/* Trim Masks */}
          {trimStartPct > 0 && (
            <div
              style={{ width: `${trimStartPct}%` }}
              className="absolute left-0 top-0 bottom-0 bg-neutral-950/85 pointer-events-none border-r border-amber-500/50 z-10"
            />
          )}
          {trimEndPct < 100 && (
            <div
              style={{ left: `${trimEndPct}%`, right: 0 }}
              className="absolute top-0 bottom-0 bg-neutral-950/85 pointer-events-none border-l border-amber-500/50 z-10"
            />
          )}

          {/* Lane 1: PiP Video Layers (Draggable + Edge Trimmable) */}
          {videoLayers.length > 0 && (
            <div className="relative h-3 w-full z-15">
              {videoLayers.map((vLayer) => {
                if (!vLayer.isActive) return null;
                const vStartPct = (vLayer.startTime / safeDuration) * 100;
                const vEndPct = (Math.min(safeDuration, vLayer.endTime) / safeDuration) * 100;
                const vWidthPct = Math.max(2, vEndPct - vStartPct);
                const isSelected = vLayer.id === selectedVideoLayerId;

                return (
                  <div
                    key={vLayer.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onSelectVideoLayer) onSelectVideoLayer(vLayer.id);
                    }}
                    onMouseDown={(e) => startLaneDrag(e, 'video', vLayer.id, 'move', vLayer.startTime, vLayer.endTime)}
                    onTouchStart={(e) => startLaneDrag(e, 'video', vLayer.id, 'move', vLayer.startTime, vLayer.endTime)}
                    style={{ left: `${vStartPct}%`, width: `${vWidthPct}%` }}
                    className={`absolute h-3 rounded-full flex items-center justify-between px-1 text-[8px] font-bold cursor-grab active:cursor-grabbing ${
                      isSelected ? 'bg-purple-500 text-white ring-1 ring-white shadow' : 'bg-purple-600/75 text-purple-100 hover:bg-purple-500'
                    }`}
                    title={`Video PiP: ${vLayer.name}`}
                  >
                    <div
                      onMouseDown={(e) => startLaneDrag(e, 'video', vLayer.id, 'start', vLayer.startTime, vLayer.endTime)}
                      className="w-1.5 h-full cursor-ew-resize bg-white/30 rounded-l-full shrink-0"
                    />
                    <span className="truncate px-1">{vLayer.name}</span>
                    <div
                      onMouseDown={(e) => startLaneDrag(e, 'video', vLayer.id, 'end', vLayer.startTime, vLayer.endTime)}
                      className="w-1.5 h-full cursor-ew-resize bg-white/30 rounded-r-full shrink-0"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Lane 2: Watermarks (Draggable + Trimmable) */}
          <div className="relative h-3 w-full z-15">
            {zones.map((zone) => {
              if (!zone.isActive) return null;
              const zStartPct = (zone.startTime / safeDuration) * 100;
              const zEndPct = (Math.min(safeDuration, zone.endTime) / safeDuration) * 100;
              const zWidthPct = Math.max(2, zEndPct - zStartPct);
              const isSelected = zone.id === selectedZoneId;

              return (
                <div
                  key={zone.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectZone(zone.id);
                  }}
                  onMouseDown={(e) => startLaneDrag(e, 'zone', zone.id, 'move', zone.startTime, zone.endTime)}
                  onTouchStart={(e) => startLaneDrag(e, 'zone', zone.id, 'move', zone.startTime, zone.endTime)}
                  style={{ left: `${zStartPct}%`, width: `${zWidthPct}%` }}
                  className={`absolute h-3 rounded-full flex items-center justify-between px-1 text-[8px] font-bold cursor-grab active:cursor-grabbing ${
                    isSelected ? 'bg-indigo-500 text-white ring-1 ring-white shadow' : 'bg-indigo-600/75 text-indigo-100 hover:bg-indigo-500'
                  }`}
                  title={`Watermark: ${zone.name}`}
                >
                  <div
                    onMouseDown={(e) => startLaneDrag(e, 'zone', zone.id, 'start', zone.startTime, zone.endTime)}
                    className="w-1.5 h-full cursor-ew-resize bg-white/30 rounded-l-full shrink-0"
                  />
                  <span className="truncate px-1">{zone.name}</span>
                  <div
                    onMouseDown={(e) => startLaneDrag(e, 'zone', zone.id, 'end', zone.startTime, zone.endTime)}
                    className="w-1.5 h-full cursor-ew-resize bg-white/30 rounded-r-full shrink-0"
                  />
                </div>
              );
            })}
          </div>

          {/* Lane 3: Texts */}
          <div className="relative h-3 w-full z-15">
            {texts.map((item) => {
              if (!item.isActive) return null;
              const tStartPct = (item.startTime / safeDuration) * 100;
              const tEndPct = (Math.min(safeDuration, item.endTime) / safeDuration) * 100;
              const tWidthPct = Math.max(2, tEndPct - tStartPct);
              const isSelected = item.id === selectedTextId;

              return (
                <div
                  key={item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onSelectText) onSelectText(item.id);
                  }}
                  onMouseDown={(e) => startLaneDrag(e, 'text', item.id, 'move', item.startTime, item.endTime)}
                  onTouchStart={(e) => startLaneDrag(e, 'text', item.id, 'move', item.startTime, item.endTime)}
                  style={{ left: `${tStartPct}%`, width: `${tWidthPct}%` }}
                  className={`absolute h-3 rounded-full flex items-center justify-between px-1 text-[8px] font-bold cursor-grab active:cursor-grabbing ${
                    isSelected ? 'bg-amber-400 text-neutral-950 ring-1 ring-white shadow' : 'bg-amber-500/75 text-amber-950 hover:bg-amber-400'
                  }`}
                  title={`Text: ${item.text}`}
                >
                  <div
                    onMouseDown={(e) => startLaneDrag(e, 'text', item.id, 'start', item.startTime, item.endTime)}
                    className="w-1.5 h-full cursor-ew-resize bg-black/25 rounded-l-full shrink-0"
                  />
                  <span className="truncate px-1">{item.text}</span>
                  <div
                    onMouseDown={(e) => startLaneDrag(e, 'text', item.id, 'end', item.startTime, item.endTime)}
                    className="w-1.5 h-full cursor-ew-resize bg-black/25 rounded-r-full shrink-0"
                  />
                </div>
              );
            })}
          </div>

          {/* Lane 4: Stickers */}
          <div className="relative h-3 w-full z-15">
            {stickers.map((stk) => {
              if (!stk.isActive) return null;
              const sStartPct = (stk.startTime / safeDuration) * 100;
              const sEndPct = (Math.min(safeDuration, stk.endTime) / safeDuration) * 100;
              const sWidthPct = Math.max(2, sEndPct - sStartPct);
              const isSelected = stk.id === selectedStickerId;

              return (
                <div
                  key={stk.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onSelectSticker) onSelectSticker(stk.id);
                  }}
                  onMouseDown={(e) => startLaneDrag(e, 'sticker', stk.id, 'move', stk.startTime, stk.endTime)}
                  onTouchStart={(e) => startLaneDrag(e, 'sticker', stk.id, 'move', stk.startTime, stk.endTime)}
                  style={{ left: `${sStartPct}%`, width: `${sWidthPct}%` }}
                  className={`absolute h-3 rounded-full flex items-center justify-between px-1 text-[8px] font-bold cursor-grab active:cursor-grabbing ${
                    isSelected ? 'bg-pink-500 text-white ring-1 ring-white shadow' : 'bg-pink-600/75 text-pink-100 hover:bg-pink-500'
                  }`}
                  title={`Sticker: ${stk.name}`}
                >
                  <div
                    onMouseDown={(e) => startLaneDrag(e, 'sticker', stk.id, 'start', stk.startTime, stk.endTime)}
                    className="w-1.5 h-full cursor-ew-resize bg-white/30 rounded-l-full shrink-0"
                  />
                  <span className="truncate px-1">{stk.name}</span>
                  <div
                    onMouseDown={(e) => startLaneDrag(e, 'sticker', stk.id, 'end', stk.startTime, stk.endTime)}
                    className="w-1.5 h-full cursor-ew-resize bg-white/30 rounded-r-full shrink-0"
                  />
                </div>
              );
            })}
          </div>

          {/* Lane 5: Overlapping Audio BGM/SFX/VO Tracks */}
          {audioLayers.length > 0 && (
            <div className="relative h-3 w-full z-15">
              {audioLayers.map((aLayer) => {
                if (!aLayer.isActive) return null;
                const aStartPct = (aLayer.startTime / safeDuration) * 100;
                const aEndPct = (Math.min(safeDuration, aLayer.endTime) / safeDuration) * 100;
                const aWidthPct = Math.max(2, aEndPct - aStartPct);
                const isSelected = aLayer.id === selectedAudioLayerId;

                return (
                  <div
                    key={aLayer.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onSelectAudioLayer) onSelectAudioLayer(aLayer.id);
                    }}
                    onMouseDown={(e) => startLaneDrag(e, 'audio', aLayer.id, 'move', aLayer.startTime, aLayer.endTime)}
                    onTouchStart={(e) => startLaneDrag(e, 'audio', aLayer.id, 'move', aLayer.startTime, aLayer.endTime)}
                    style={{ left: `${aStartPct}%`, width: `${aWidthPct}%` }}
                    className={`absolute h-3 rounded-full flex items-center justify-between px-1 text-[8px] font-bold cursor-grab active:cursor-grabbing ${
                      isSelected ? 'bg-emerald-500 text-neutral-950 ring-1 ring-white shadow' : 'bg-emerald-600/75 text-emerald-100 hover:bg-emerald-500'
                    }`}
                    title={`Audio: ${aLayer.name}`}
                  >
                    <div
                      onMouseDown={(e) => startLaneDrag(e, 'audio', aLayer.id, 'start', aLayer.startTime, aLayer.endTime)}
                      className="w-1.5 h-full cursor-ew-resize bg-black/25 rounded-l-full shrink-0"
                    />
                    <span className="truncate px-1">{aLayer.name}</span>
                    <div
                      onMouseDown={(e) => startLaneDrag(e, 'audio', aLayer.id, 'end', aLayer.startTime, aLayer.endTime)}
                      className="w-1.5 h-full cursor-ew-resize bg-black/25 rounded-r-full shrink-0"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Left Trim Handle */}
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

          {/* Right Trim Handle */}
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
