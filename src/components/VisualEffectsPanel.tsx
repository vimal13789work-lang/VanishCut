import React from 'react';
import { VideoFilters, VisualEffects } from '../types/editor';
import { Wand2, RotateCcw, Tv, Film, SunMedium } from 'lucide-react';

interface VisualEffectsPanelProps {
  effects: VisualEffects;
  onChangeEffects: (effects: VisualEffects) => void;
  filters: VideoFilters;
  onChangeFilters: (filters: VideoFilters) => void;
}

export const VisualEffectsPanel: React.FC<VisualEffectsPanelProps> = ({
  effects,
  onChangeEffects,
  filters,
  onChangeFilters,
}) => {
  const handleResetAll = () => {
    onChangeEffects({
      vignette: 0,
      filmGrain: 0,
      chromaticAberration: 0,
      scanlines: false,
      bloom: 0,
      invert: false,
    });
    onChangeFilters({
      ...filters,
      temperature: 0,
      tint: 0,
      vibrance: 0,
    });
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-neutral-300 tracking-wide uppercase flex items-center gap-1.5">
          <Wand2 className="w-3.5 h-3.5 text-indigo-400" />
          Pro Visual Effects & Lens FX
        </label>
        <button
          onClick={handleResetAll}
          className="text-xs text-neutral-500 hover:text-neutral-300 flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" />
          Reset FX
        </button>
      </div>

      {/* Cinematic Overlays (Vignette & Film Grain) */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <span className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
          <Film className="w-3.5 h-3.5 text-amber-400" />
          Cinematic Atmosphere
        </span>

        <div className="flex flex-col gap-2.5 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Vignette Edge Falloff</span>
              <span className="text-neutral-200 font-mono-numbers">{effects.vignette}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={effects.vignette}
              onChange={(e) =>
                onChangeEffects({ ...effects, vignette: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Film Grain Simulation</span>
              <span className="text-neutral-200 font-mono-numbers">{effects.filmGrain}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={effects.filmGrain}
              onChange={(e) =>
                onChangeEffects({ ...effects, filmGrain: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-neutral-300 flex items-center gap-1.5">
              <Tv className="w-3.5 h-3.5 text-cyan-400" />
              CRT Retro Scanlines
            </span>
            <input
              type="checkbox"
              checked={effects.scanlines}
              onChange={(e) =>
                onChangeEffects({ ...effects, scanlines: e.target.checked })
              }
              className="w-4 h-4 accent-cyan-500 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Color Temperature & White Balance */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <span className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
          <SunMedium className="w-3.5 h-3.5 text-orange-400" />
          White Balance & Tone
        </span>

        <div className="flex flex-col gap-2.5 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Color Temperature (Cool ↔ Warm)</span>
              <span className="text-neutral-200 font-mono-numbers">
                {filters.temperature > 0 ? `+${filters.temperature}` : filters.temperature}
              </span>
            </div>
            <input
              type="range"
              min="-50"
              max="50"
              value={filters.temperature || 0}
              onChange={(e) =>
                onChangeFilters({ ...filters, temperature: Number(e.target.value) })
              }
              className="w-full accent-orange-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Skin Vibrance Boost</span>
              <span className="text-neutral-200 font-mono-numbers">
                {filters.vibrance > 0 ? `+${filters.vibrance}` : filters.vibrance || 0}
              </span>
            </div>
            <input
              type="range"
              min="-50"
              max="50"
              value={filters.vibrance || 0}
              onChange={(e) =>
                onChangeFilters({ ...filters, vibrance: Number(e.target.value) })
              }
              className="w-full accent-rose-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
