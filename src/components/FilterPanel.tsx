import React from 'react';
import { FilterPreset, VideoFilters } from '../types/editor';
import { Sliders, RotateCcw, Palette } from 'lucide-react';

interface FilterPanelProps {
  filters: VideoFilters;
  onChangeFilters: (filters: VideoFilters) => void;
}

const PRESETS: Array<{ id: FilterPreset; label: string; desc: string; previewBg: string }> = [
  { id: 'normal', label: 'Original', desc: 'No color filter', previewBg: 'from-neutral-700 to-neutral-800' },
  { id: 'cyberpunk', label: 'Cyberpunk', desc: 'Violet & electric cyan pop', previewBg: 'from-fuchsia-600 to-cyan-500' },
  { id: 'vintage', label: '90s Vintage', desc: 'Warm nostalgic sepia grain', previewBg: 'from-amber-700 to-yellow-900' },
  { id: 'warm', label: 'Golden Hour', desc: 'Soft sunlit radiance', previewBg: 'from-orange-500 to-amber-600' },
  { id: 'noir', label: 'Monochrome', desc: 'Moody black & white contrast', previewBg: 'from-neutral-900 to-neutral-400' },
  { id: 'vivid', label: 'Vivid Energy', desc: 'Rich saturation boost', previewBg: 'from-rose-500 to-indigo-500' },
  { id: 'teal_orange', label: 'Cinematic Teal', desc: 'Hollywood cinematic tone', previewBg: 'from-teal-600 to-orange-500' },
  { id: 'sunset', label: 'Sunset Chill', desc: 'Deep peach & evening glow', previewBg: 'from-pink-600 to-purple-800' },
];

export const FilterPanel: React.FC<FilterPanelProps> = ({ filters, onChangeFilters }) => {
  const handlePresetSelect = (preset: FilterPreset) => {
    onChangeFilters({
      ...filters,
      preset,
    });
  };

  const handleReset = () => {
    onChangeFilters({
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
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* Preset Cards */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-neutral-300 tracking-wide uppercase flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-indigo-400" />
            Gen-Z Color Aesthetics
          </label>
          <button
            onClick={handleReset}
            className="text-xs text-neutral-500 hover:text-neutral-300 flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((p) => {
            const isSelected = filters.preset === p.id;
            return (
              <button
                key={p.id}
                onClick={() => handlePresetSelect(p.id)}
                className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-neutral-800 border-indigo-500 text-white shadow-sm ring-1 ring-indigo-500/50'
                    : 'bg-neutral-900/60 border-neutral-800/80 text-neutral-300 hover:bg-neutral-800/60'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg bg-gradient-to-br ${p.previewBg} shrink-0 shadow-inner`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{p.label}</div>
                  <div className="text-[10px] text-neutral-500 truncate">{p.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Manual Fine-Tune Sliders */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex flex-col gap-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300 border-b border-neutral-800/80 pb-1.5">
          <Sliders className="w-3.5 h-3.5 text-neutral-400" />
          Fine-Tune Sliders
        </div>

        <div className="flex flex-col gap-2.5 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Brightness</span>
              <span className="text-neutral-200 font-mono-numbers">{filters.brightness}%</span>
            </div>
            <input
              type="range"
              min="50"
              max="150"
              value={filters.brightness}
              onChange={(e) =>
                onChangeFilters({ ...filters, brightness: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Contrast</span>
              <span className="text-neutral-200 font-mono-numbers">{filters.contrast}%</span>
            </div>
            <input
              type="range"
              min="50"
              max="150"
              value={filters.contrast}
              onChange={(e) =>
                onChangeFilters({ ...filters, contrast: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Saturation</span>
              <span className="text-neutral-200 font-mono-numbers">{filters.saturation}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="200"
              value={filters.saturation}
              onChange={(e) =>
                onChangeFilters({ ...filters, saturation: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Warm Sepia</span>
              <span className="text-neutral-200 font-mono-numbers">{filters.sepia}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={filters.sepia}
              onChange={(e) =>
                onChangeFilters({ ...filters, sepia: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Hue Color Rotation</span>
              <span className="text-neutral-200 font-mono-numbers">{filters.hueRotate}°</span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              value={filters.hueRotate}
              onChange={(e) =>
                onChangeFilters({ ...filters, hueRotate: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
