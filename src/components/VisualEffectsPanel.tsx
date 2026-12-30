import React from 'react';
import { VideoFilters, VisualEffects } from '../types/editor';
import { Wand2, RotateCcw, Tv, Film, SunMedium, Sparkles, Camera } from 'lucide-react';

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
      vhsTracking: false,
      halftone: 0,
      sketch: false,
      thermal: false,
      nightVision: false,
      kaleidoscope: 0,
      lightLeak: 0,
      cameraShake: 0,
      kenBurns: 'none',
      letterboxBars: false,
      motionTrails: 0,
      ghostStrobe: false,
      glitchBlocks: 0,
      speedLines: 0,
      raindrops: 0,
      bokehParticles: 0,
      fisheye: 0,
      tiltShift: 0,
      duotone: false,
      posterize12fps: false,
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
          Visual FX, Optics & Motion
        </label>
        <button
          onClick={handleResetAll}
          className="text-xs text-neutral-500 hover:text-neutral-300 flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" />
          Reset FX
        </button>
      </div>

      {/* Lens & Optics FX */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <span className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          Optics & Stylized Shaders
        </span>

        <div className="flex flex-col gap-2.5 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Chromatic Aberration (RGB Split)</span>
              <span className="text-neutral-200 font-mono-numbers">{effects.chromaticAberration}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="20"
              value={effects.chromaticAberration}
              onChange={(e) => onChangeEffects({ ...effects, chromaticAberration: Number(e.target.value) })}
              className="w-full accent-cyan-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Dreamy Highlight Bloom</span>
              <span className="text-neutral-200 font-mono-numbers">{effects.bloom}</span>
            </div>
            <input
              type="range"
              min="0"
              max="20"
              value={effects.bloom}
              onChange={(e) => onChangeEffects({ ...effects, bloom: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Anamorphic Warm Light Leak</span>
              <span className="text-neutral-200 font-mono-numbers">{effects.lightLeak || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={effects.lightLeak || 0}
              onChange={(e) => onChangeEffects({ ...effects, lightLeak: Number(e.target.value) })}
              className="w-full accent-orange-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Comic Halftone Dots</span>
              <span className="text-neutral-200 font-mono-numbers">{effects.halftone || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={effects.halftone || 0}
              onChange={(e) => onChangeEffects({ ...effects, halftone: Number(e.target.value) })}
              className="w-full accent-pink-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Glitch Slice Blocks</span>
              <span className="text-neutral-200 font-mono-numbers">{effects.glitchBlocks || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={effects.glitchBlocks || 0}
              onChange={(e) => onChangeEffects({ ...effects, glitchBlocks: Number(e.target.value) })}
              className="w-full accent-rose-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Motion Trail Smear</span>
              <span className="text-neutral-200 font-mono-numbers">{effects.motionTrails || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={effects.motionTrails || 0}
              onChange={(e) => onChangeEffects({ ...effects, motionTrails: Number(e.target.value) })}
              className="w-full accent-violet-500"
            />
          </div>
        </div>
      </div>

      {/* Motion & Cinema Camera FX */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <span className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5 text-emerald-400" />
          Camera Motion & Framing
        </span>

        <div className="flex flex-col gap-2.5 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Handheld Camera Shake</span>
              <span className="text-neutral-200 font-mono-numbers">{effects.cameraShake || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={effects.cameraShake || 0}
              onChange={(e) => onChangeEffects({ ...effects, cameraShake: Number(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </div>

          <div>
            <label className="text-neutral-400 block mb-1">Ken Burns Auto-Pan</label>
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'none', label: 'Off' },
                  { id: 'zoom_in', label: 'Zoom In' },
                  { id: 'zoom_out', label: 'Zoom Out' },
                  { id: 'pan_right', label: 'Pan' },
                ] as const
              ).map((kb) => (
                <button
                  key={kb.id}
                  onClick={() => onChangeEffects({ ...effects, kenBurns: kb.id })}
                  className={`py-1.5 rounded-lg border text-[11px] font-semibold ${
                    (effects.kenBurns || 'none') === kb.id
                      ? 'bg-emerald-600 text-white border-emerald-400'
                      : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                  }`}
                >
                  {kb.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-neutral-400 block mb-1">Kaleidoscope Mirror</label>
            <div className="grid grid-cols-3 gap-1">
              {[0, 2, 4].map((k) => (
                <button
                  key={k}
                  onClick={() => onChangeEffects({ ...effects, kaleidoscope: k })}
                  className={`py-1.5 rounded-lg border text-[11px] font-semibold ${
                    (effects.kaleidoscope || 0) === k
                      ? 'bg-indigo-600 text-white border-indigo-400'
                      : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                  }`}
                >
                  {k === 0 ? 'Off' : `${k}-Way`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Cinematic Overlays & Toggles */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <span className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
          <Film className="w-3.5 h-3.5 text-amber-400" />
          Atmospheric Overlays
        </span>

        <div className="flex flex-col gap-2 text-xs">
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
              onChange={(e) => onChangeEffects({ ...effects, vignette: Number(e.target.value) })}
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
              onChange={(e) => onChangeEffects({ ...effects, filmGrain: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {(
              [
                { key: 'scanlines', label: 'CRT Scanlines' },
                { key: 'vhsTracking', label: 'VHS Tracking' },
                { key: 'letterboxBars', label: '2.39:1 Bars' },
                { key: 'thermal', label: 'Thermal Cam' },
                { key: 'nightVision', label: 'Night Vision' },
                { key: 'sketch', label: 'Ink Sketch' },
                { key: 'invert', label: 'Color Invert' },
                { key: 'ghostStrobe', label: 'Ghost Strobe' },
                { key: 'speedLines', label: 'Speed Lines' },
                { key: 'raindrops', label: 'Raindrops' },
                { key: 'bokehParticles', label: 'Bokeh Glow' },
                { key: 'fisheye', label: 'Fisheye Lens' },
                { key: 'tiltShift', label: 'Tilt-Shift Blur' },
                { key: 'duotone', label: 'Duotone Wash' },
                { key: 'posterize12fps', label: '12fps Stutter' },
              ] as const
            ).map((t) => (
              <label
                key={t.key}
                className="flex items-center justify-between p-2 rounded-lg bg-neutral-950 border border-neutral-800 cursor-pointer"
              >
                <span className="text-neutral-300 flex items-center gap-1 truncate">
                  <Tv className="w-3 h-3 text-cyan-400 shrink-0" />
                  <span className="truncate">{t.label}</span>
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(effects[t.key])}
                  onChange={(e) => {
                    const isNumericFx =
                      t.key === 'speedLines' ||
                      t.key === 'raindrops' ||
                      t.key === 'bokehParticles' ||
                      t.key === 'fisheye' ||
                      t.key === 'tiltShift';
                    onChangeEffects({
                      ...effects,
                      [t.key]: isNumericFx ? (e.target.checked ? 55 : 0) : e.target.checked,
                    });
                  }}
                  className="w-3.5 h-3.5 accent-cyan-500 cursor-pointer shrink-0"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* White Balance */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <span className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
          <SunMedium className="w-3.5 h-3.5 text-orange-400" />
          White Balance & Tint
        </span>

        <div className="flex flex-col gap-2.5 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Temperature (Cool ↔ Warm)</span>
              <span className="text-neutral-200 font-mono-numbers">
                {filters.temperature > 0 ? `+${filters.temperature}` : filters.temperature}
              </span>
            </div>
            <input
              type="range"
              min="-50"
              max="50"
              value={filters.temperature || 0}
              onChange={(e) => onChangeFilters({ ...filters, temperature: Number(e.target.value) })}
              className="w-full accent-orange-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Tint (Green ↔ Magenta)</span>
              <span className="text-neutral-200 font-mono-numbers">
                {filters.tint > 0 ? `+${filters.tint}` : filters.tint || 0}
              </span>
            </div>
            <input
              type="range"
              min="-50"
              max="50"
              value={filters.tint || 0}
              onChange={(e) => onChangeFilters({ ...filters, tint: Number(e.target.value) })}
              className="w-full accent-pink-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Vibrance Boost</span>
              <span className="text-neutral-200 font-mono-numbers">
                {filters.vibrance > 0 ? `+${filters.vibrance}` : filters.vibrance || 0}
              </span>
            </div>
            <input
              type="range"
              min="-50"
              max="50"
              value={filters.vibrance || 0}
              onChange={(e) => onChangeFilters({ ...filters, vibrance: Number(e.target.value) })}
              className="w-full accent-rose-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
