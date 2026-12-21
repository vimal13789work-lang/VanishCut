import React, { useRef } from 'react';
import { VideoClipItem } from '../types/system';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Layers,
  Sparkles,
  Film,
  Scissors,
  Check,
} from 'lucide-react';

interface MergeVideosPanelProps {
  clips: VideoClipItem[];
  onAddClips: (newClips: VideoClipItem[]) => void;
  onUpdateClip: (id: string, updates: Partial<VideoClipItem>) => void;
  onRemoveClip: (id: string) => void;
  onReorderClips: (fromIndex: number, toIndex: number) => void;
  onStartMerge: () => void;
}

export const MergeVideosPanel: React.FC<MergeVideosPanelProps> = ({
  clips,
  onAddClips,
  onUpdateClip,
  onRemoveClip,
  onReorderClips,
  onStartMerge,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleMultipleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newClips: VideoClipItem[] = [];

    Array.from(files).forEach((file, idx) => {
      const url = URL.createObjectURL(file);
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.src = url;

      v.onloadedmetadata = () => {
        newClips.push({
          id: `clip_${Date.now()}_${idx}`,
          name: file.name,
          url,
          duration: v.duration || 10,
          width: v.videoWidth || 1920,
          height: v.videoHeight || 1080,
          sizeBytes: file.size,
          trimStart: 0,
          trimEnd: v.duration || 10,
          transition: idx > 0 ? 'crossfade' : 'none',
          transitionDuration: 1.0,
        });

        if (newClips.length === files.length) {
          onAddClips(newClips);
        }
      };
    });
  };

  const totalMergedDuration = clips.reduce(
    (sum, c) => sum + Math.max(0.5, c.trimEnd - c.trimStart),
    0
  );

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* Header & Add Button */}
      <div className="bg-gradient-to-r from-indigo-950/60 to-violet-950/60 border border-indigo-500/30 p-3 rounded-xl">
        <div className="flex items-center gap-2 mb-1 text-indigo-300 font-semibold text-xs">
          <Layers className="w-3.5 h-3.5" />
          <span>Multi-Video Stitcher & Sequence</span>
        </div>
        <p className="text-xs text-neutral-400 mb-3">
          Combine 2 or more videos sequentially into one seamless movie with transitions.
        </p>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-2 shadow transition-all hover:scale-[1.01]"
        >
          <Plus className="w-4 h-4" />
          Add Videos to Sequence
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          multiple
          onChange={handleMultipleFiles}
          className="hidden"
        />
      </div>

      {/* Sequence List */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-neutral-300 uppercase tracking-wide">
            Sequence Playlist ({clips.length} clips)
          </label>
          {clips.length > 0 && (
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-mono-numbers text-indigo-400 font-semibold">
                Total: {totalMergedDuration.toFixed(1)}s
              </span>
              <button
                onClick={() => clips.forEach((c) => onRemoveClip(c.id))}
                className="text-[11px] text-rose-400 hover:text-rose-300 transition-colors flex items-center gap-1 font-medium"
                title="Remove all clips from sequence"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear All</span>
              </button>
            </div>
          )}
        </div>

        {clips.length === 0 ? (
          <div className="text-xs text-neutral-500 text-center py-6 border border-dashed border-neutral-800 rounded-xl">
            No clips in merge sequence yet. Click &quot;Add Videos&quot; above to select multiple files.
          </div>
        ) : (
          <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
            {clips.map((clip, idx) => (
              <div
                key={clip.id}
                className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-neutral-800 flex items-center justify-center text-xs font-mono-numbers text-neutral-400 shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-medium text-white truncate max-w-[180px]">
                      {clip.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => onReorderClips(idx, idx - 1)}
                      disabled={idx === 0}
                      className="p-1 text-neutral-400 hover:text-white disabled:opacity-20"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onReorderClips(idx, idx + 1)}
                      disabled={idx === clips.length - 1}
                      className="p-1 text-neutral-400 hover:text-white disabled:opacity-20"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onRemoveClip(clip.id)}
                      className="p-1 text-neutral-400 hover:text-rose-400"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Clip Trim & Transition Settings */}
                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-neutral-800/80">
                  <div>
                    <span className="text-neutral-500 block mb-0.5">Trim: {clip.trimStart.toFixed(1)}s - {clip.trimEnd.toFixed(1)}s</span>
                    <input
                      type="range"
                      min="0"
                      max={clip.duration}
                      step="0.5"
                      value={clip.trimEnd}
                      onChange={(e) =>
                        onUpdateClip(clip.id, { trimEnd: Number(e.target.value) })
                      }
                      className="w-full accent-indigo-500"
                    />
                  </div>

                  <div>
                    <span className="text-neutral-500 block mb-0.5">Transition</span>
                    <select
                      value={clip.transition}
                      onChange={(e) =>
                        onUpdateClip(clip.id, {
                          transition: e.target.value as VideoClipItem['transition'],
                        })
                      }
                      className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-white text-xs"
                    >
                      <option value="none">Direct Cut</option>
                      <option value="crossfade">Crossfade (Blend)</option>
                      <option value="fade_black">Dip to Black</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Start Merge CTA */}
      <button
        onClick={onStartMerge}
        disabled={clips.length < 2}
        className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-950/50 transition-all hover:scale-[1.01]"
      >
        <Sparkles className="w-4 h-4" />
        Merge {clips.length} Videos Into One
      </button>
    </div>
  );
};
