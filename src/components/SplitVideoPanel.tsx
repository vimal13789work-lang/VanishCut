import React, { useState } from 'react';
import { TimelineMarker } from '../types/editor';
import { SplitSegment } from '../types/system';
import {
  Scissors,
  Split,
  Smartphone,
  Layers,
  Sparkles,
  Flag,
} from 'lucide-react';

interface SplitVideoPanelProps {
  duration: number;
  currentTime: number;
  onStartSplit: (segments: SplitSegment[]) => void;
  markers?: TimelineMarker[];
}

export const SplitVideoPanel: React.FC<SplitVideoPanelProps> = ({
  duration,
  currentTime,
  onStartSplit,
  markers = [],
}) => {
  const [splitMode, setSplitMode] = useState<'social' | 'equal' | 'playhead' | 'markers'>('social');
  const [chunkSeconds, setChunkSeconds] = useState<number>(15);
  const [equalPartsCount, setEqualPartsCount] = useState<number>(2);

  const safeDuration = Math.max(1, duration || 10);

  const generateSegments = (): SplitSegment[] => {
    const list: SplitSegment[] = [];

    if (splitMode === 'social') {
      const count = Math.ceil(safeDuration / chunkSeconds);
      for (let i = 0; i < count; i++) {
        const start = i * chunkSeconds;
        const end = Math.min(safeDuration, (i + 1) * chunkSeconds);
        list.push({
          id: `seg_${i}`,
          name: `Social Segment ${i + 1} (${chunkSeconds}s)`,
          startTime: start,
          endTime: end,
          duration: end - start,
        });
      }
    } else if (splitMode === 'equal') {
      const partDuration = safeDuration / equalPartsCount;
      for (let i = 0; i < equalPartsCount; i++) {
        const start = i * partDuration;
        const end = Math.min(safeDuration, (i + 1) * partDuration);
        list.push({
          id: `seg_eq_${i}`,
          name: `Part ${i + 1} of ${equalPartsCount}`,
          startTime: start,
          endTime: end,
          duration: end - start,
        });
      }
    } else if (splitMode === 'markers' && markers.length > 0) {
      const points = [0, ...markers.map((m) => m.time).filter((t) => t > 0.2 && t < safeDuration - 0.2).sort((a, b) => a - b), safeDuration];
      for (let i = 0; i < points.length - 1; i++) {
        list.push({
          id: `seg_mk_${i}`,
          name: markers[i - 1]?.label || `Chapter ${i + 1}`,
          startTime: points[i],
          endTime: points[i + 1],
          duration: points[i + 1] - points[i],
        });
      }
    } else {
      const mid = Math.max(0.5, Math.min(safeDuration - 0.5, currentTime));
      list.push({
        id: 'seg_p1',
        name: 'Part 1 (Start to Cut)',
        startTime: 0,
        endTime: mid,
        duration: mid,
      });
      list.push({
        id: 'seg_p2',
        name: 'Part 2 (Cut to End)',
        startTime: mid,
        endTime: safeDuration,
        duration: safeDuration - mid,
      });
    }

    return list;
  };

  const segments = generateSegments();

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="bg-gradient-to-r from-cyan-950/60 to-indigo-950/60 border border-cyan-500/30 p-3 rounded-xl">
        <div className="flex items-center gap-2 mb-1 text-cyan-300 font-semibold text-xs">
          <Split className="w-3.5 h-3.5" />
          <span>Break Video Into Multiple Clips</span>
        </div>
        <p className="text-xs text-neutral-400">
          Split a long video into chapters or social-ready chunks, then download parts individually or as a ZIP bundle.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        <button
          onClick={() => setSplitMode('social')}
          className={`py-2 px-2 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 ${
            splitMode === 'social' ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300 shadow' : 'bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-white'
          }`}
        >
          <Smartphone className="w-4 h-4 text-pink-400" />
          <span>Social Chunks</span>
        </button>

        <button
          onClick={() => setSplitMode('equal')}
          className={`py-2 px-2 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 ${
            splitMode === 'equal' ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300 shadow' : 'bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4 text-indigo-400" />
          <span>Equal Parts</span>
        </button>

        <button
          onClick={() => setSplitMode('playhead')}
          className={`py-2 px-2 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 ${
            splitMode === 'playhead' ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300 shadow' : 'bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-white'
          }`}
        >
          <Scissors className="w-4 h-4 text-amber-400" />
          <span>At Playhead</span>
        </button>

        <button
          onClick={() => setSplitMode('markers')}
          disabled={markers.length === 0}
          className={`py-2 px-2 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 disabled:opacity-40 ${
            splitMode === 'markers' ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300 shadow' : 'bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-white'
          }`}
        >
          <Flag className="w-4 h-4 text-emerald-400" />
          <span>Markers ({markers.length})</span>
        </button>
      </div>

      {splitMode === 'social' && (
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex flex-col gap-2">
          <label className="text-xs text-neutral-400 block">Chunk Duration Preset</label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { sec: 15, label: '15s (Stories)' },
              { sec: 30, label: '30s (Reels)' },
              { sec: 60, label: '60s (Shorts)' },
            ].map((p) => (
              <button
                key={p.sec}
                onClick={() => setChunkSeconds(p.sec)}
                className={`py-2 px-2 rounded-lg text-xs font-mono-numbers ${
                  chunkSeconds === p.sec ? 'bg-cyan-600 text-white font-bold' : 'bg-neutral-950 border border-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {splitMode === 'equal' && (
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex flex-col gap-2">
          <label className="text-xs text-neutral-400 block">Number of Equal Parts</label>
          <div className="grid grid-cols-4 gap-2">
            {[2, 3, 4, 5].map((num) => (
              <button
                key={num}
                onClick={() => setEqualPartsCount(num)}
                className={`py-1.5 rounded-lg text-xs font-mono-numbers ${
                  equalPartsCount === num ? 'bg-cyan-600 text-white font-bold' : 'bg-neutral-950 border border-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                {num} Parts
              </button>
            ))}
          </div>
        </div>
      )}

      {splitMode === 'playhead' && (
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 text-xs text-neutral-300">
          <span>Split position set to playhead: </span>
          <span className="font-mono-numbers text-amber-400 font-bold">{currentTime.toFixed(1)}s</span>
        </div>
      )}

      <div>
        <label className="text-xs font-semibold text-neutral-300 block mb-2 uppercase tracking-wide">
          Output Segments ({segments.length} files)
        </label>
        <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
          {segments.map((seg, idx) => (
            <div key={seg.id} className="bg-neutral-900/60 border border-neutral-800 p-2.5 rounded-xl flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-cyan-950 text-cyan-400 flex items-center justify-center font-mono-numbers font-bold text-[11px]">
                  {idx + 1}
                </span>
                <span className="text-white font-medium">{seg.name}</span>
              </div>
              <span className="text-neutral-400 font-mono-numbers">
                {seg.startTime.toFixed(1)}s - {seg.endTime.toFixed(1)}s ({seg.duration.toFixed(1)}s)
              </span>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={() => onStartSplit(segments)}
        className="w-full py-3 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg"
      >
        <Sparkles className="w-4 h-4" />
        Break & Render {segments.length} Video Clips
      </button>
    </div>
  );
};
