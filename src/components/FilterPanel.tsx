import React, { useRef, useState } from 'react';
import { FilterPreset, VideoFilters } from '../types/editor';
import { parseCubeLUTSummary } from '../utils/projectPersistence';
import { Sliders, RotateCcw, Palette, Upload, Copy, ClipboardPaste, Eye } from 'lucide-react';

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
  { id: 'y2k', label: 'Y2K Pop', desc: 'High contrast pastel retro', previewBg: 'from-pink-400 to-cyan-400' },
  { id: 'anime', label: 'Anime Bloom', desc: 'Bright crisp colors', previewBg: 'from-sky-400 to-rose-400' },
  { id: 'glitch', label: 'Hue Shift', desc: 'Psychedelic neon invert hue', previewBg: 'from-lime-500 to-purple-600' },
  { id: 'cold_steel', label: 'Cold Steel', desc: 'Crisp desaturated Nordic blue', previewBg: 'from-slate-600 to-blue-900' },
];

export const FilterPanel: React.FC<FilterPanelProps> = ({ filters, onChangeFilters }) => {
  const lutInputRef = useRef<HTMLInputElement>(null);
  const [copiedGrade, setCopiedGrade] = useState<VideoFilters | null>(null);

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
      exposure: 0,
      fade: 0,
      sharpen: 0,
      lift: 0,
      gamma: 0,
      gain: 0,
      splitToneShadowHue: 0,
      splitToneHighlightHue: 0,
      hslTargetHue: 0,
      hslSatShift: 0,
      curveMidBoost: 0,
      hdrRollOff: 0,
      falseColorAssist: false,
      lutName: undefined,
    });
  };

  const handleCubeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const summary = parseCubeLUTSummary(text, file.name);
    onChangeFilters({
      ...filters,
      brightness: summary.brightness,
      contrast: summary.contrast,
      saturation: summary.saturation,
      temperature: summary.temperature,
      tint: summary.tint,
      lutName: summary.name,
    });
  };

  const redWeight = Math.min(100, Math.max(15, Math.round((filters.brightness + Math.max(0, filters.temperature)) * 0.55)));
  const greenWeight = Math.min(100, Math.max(15, Math.round((filters.contrast + (filters.gamma || 0)) * 0.55)));
  const blueWeight = Math.min(100, Math.max(15, Math.round((filters.saturation - filters.temperature * 0.5) * 0.5)));

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-neutral-300 tracking-wide uppercase flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-indigo-400" />
            Color Grading & LUT Presets (12)
          </label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCopiedGrade({ ...filters })}
              className="text-xs text-neutral-400 hover:text-white flex items-center gap-1"
              title="Copy current color grade"
            >
              <Copy className="w-3 h-3" />
              Copy
            </button>
            {copiedGrade && (
              <button
                onClick={() => onChangeFilters({ ...copiedGrade })}
                className="text-xs text-cyan-400 hover:text-cyan-200 flex items-center gap-1"
                title="Paste copied grade"
              >
                <ClipboardPaste className="w-3 h-3" />
                Paste
              </button>
            )}
            <button
              onClick={handleReset}
              className="text-xs text-neutral-500 hover:text-neutral-300 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {PRESETS.map((p) => {
            const isSelected = filters.preset === p.id;
            return (
              <button
                key={p.id}
                onClick={() => handlePresetSelect(p.id)}
                className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-neutral-800 border-indigo-500 text-white shadow-sm ring-1 ring-indigo-500/50'
                    : 'bg-neutral-900/60 border-neutral-800/80 text-neutral-300 hover:bg-neutral-800/60'
                }`}
              >
                <div className={`w-6 h-6 rounded-lg bg-gradient-to-br ${p.previewBg} shrink-0 shadow-inner`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{p.label}</div>
                  <div className="text-[10px] text-neutral-500 truncate">{p.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live RGB Parade Channel Meter */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-2.5">
        <div className="flex items-center justify-between text-[11px] text-neutral-400 mb-1.5">
          <span>RGB Parade Balance</span>
          <span className="font-mono-numbers text-neutral-300">
            R{redWeight} · G{greenWeight} · B{blueWeight}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 h-3">
          <div className="bg-neutral-950 rounded overflow-hidden flex items-center p-0.5">
            <div className="h-full bg-rose-500 rounded-sm transition-all" style={{ width: `${redWeight}%` }} />
          </div>
          <div className="bg-neutral-950 rounded overflow-hidden flex items-center p-0.5">
            <div className="h-full bg-emerald-500 rounded-sm transition-all" style={{ width: `${greenWeight}%` }} />
          </div>
          <div className="bg-neutral-950 rounded overflow-hidden flex items-center p-0.5">
            <div className="h-full bg-sky-500 rounded-sm transition-all" style={{ width: `${blueWeight}%` }} />
          </div>
        </div>
      </div>

      {/* Custom .CUBE LUT Importer */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">
            {filters.lutName ? `Active LUT: ${filters.lutName}` : 'Import Custom .CUBE 3D LUT'}
          </div>
          <div className="text-[10px] text-neutral-500">Applies offline color matrix curve</div>
        </div>
        <button
          onClick={() => lutInputRef.current?.click()}
          className="px-2.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-indigo-300 border border-neutral-700 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0"
        >
          <Upload className="w-3 h-3" />
          .cube
        </button>
        <input ref={lutInputRef} type="file" accept=".cube" onChange={handleCubeUpload} className="hidden" />
      </div>

      {/* 3-Way Color Wheels & Tone Curves */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex flex-col gap-2.5 text-xs">
        <div className="flex items-center justify-between border-b border-neutral-800/80 pb-1.5">
          <span className="font-semibold text-neutral-300">3-Way Color Wheels & HDR</span>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-[11px] text-neutral-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Number(filters.hdrRollOff || 0) > 0}
                onChange={(e) => onChangeFilters({ ...filters, hdrRollOff: e.target.checked ? 50 : 0 })}
                className="w-3.5 h-3.5 accent-amber-500"
              />
              HDR Roll-Off
            </label>
            <label className="flex items-center gap-1 text-[11px] text-neutral-300 cursor-pointer">
              <Eye className="w-3 h-3 text-emerald-400" />
              <input
                type="checkbox"
                checked={Boolean(filters.falseColorAssist)}
                onChange={(e) => onChangeFilters({ ...filters, falseColorAssist: e.target.checked })}
                className="w-3.5 h-3.5 accent-emerald-500"
              />
              False Color
            </label>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="flex justify-between mb-0.5 text-[11px]">
              <span className="text-neutral-400">Lift</span>
              <span className="font-mono-numbers text-neutral-200">{filters.lift || 0}</span>
            </div>
            <input
              type="range"
              min="-30"
              max="30"
              value={filters.lift || 0}
              onChange={(e) => onChangeFilters({ ...filters, lift: Number(e.target.value) })}
              className="w-full accent-sky-500"
            />
          </div>
          <div>
            <div className="flex justify-between mb-0.5 text-[11px]">
              <span className="text-neutral-400">Gamma</span>
              <span className="font-mono-numbers text-neutral-200">{filters.gamma || 0}</span>
            </div>
            <input
              type="range"
              min="-30"
              max="30"
              value={filters.gamma || 0}
              onChange={(e) => onChangeFilters({ ...filters, gamma: Number(e.target.value) })}
              className="w-full accent-amber-400"
            />
          </div>
          <div>
            <div className="flex justify-between mb-0.5 text-[11px]">
              <span className="text-neutral-400">Gain</span>
              <span className="font-mono-numbers text-neutral-200">{filters.gain || 0}</span>
            </div>
            <input
              type="range"
              min="-30"
              max="30"
              value={filters.gain || 0}
              onChange={(e) => onChangeFilters({ ...filters, gain: Number(e.target.value) })}
              className="w-full accent-rose-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between mb-0.5 text-[11px]">
              <span className="text-neutral-400">Shadow Hue</span>
              <span className="font-mono-numbers text-neutral-200">{filters.splitToneShadowHue || 0}°</span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              value={filters.splitToneShadowHue || 0}
              onChange={(e) => onChangeFilters({ ...filters, splitToneShadowHue: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>
          <div>
            <div className="flex justify-between mb-0.5 text-[11px]">
              <span className="text-neutral-400">Highlight Hue</span>
              <span className="font-mono-numbers text-neutral-200">{filters.splitToneHighlightHue || 0}°</span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              value={filters.splitToneHighlightHue || 0}
              onChange={(e) => onChangeFilters({ ...filters, splitToneHighlightHue: Number(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between mb-0.5 text-[11px]">
              <span className="text-neutral-400">RGB Curve Punch</span>
              <span className="font-mono-numbers text-neutral-200">{filters.curveMidBoost || 0}</span>
            </div>
            <input
              type="range"
              min="-30"
              max="30"
              value={filters.curveMidBoost || 0}
              onChange={(e) => onChangeFilters({ ...filters, curveMidBoost: Number(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </div>
          <div>
            <div className="flex justify-between mb-0.5 text-[11px]">
              <span className="text-neutral-400">HSL Sat Shift</span>
              <span className="font-mono-numbers text-neutral-200">{filters.hslSatShift || 0}</span>
            </div>
            <input
              type="range"
              min="-50"
              max="50"
              value={filters.hslSatShift || 0}
              onChange={(e) => onChangeFilters({ ...filters, hslSatShift: Number(e.target.value) })}
              className="w-full accent-pink-500"
            />
          </div>
        </div>
      </div>

      {/* Manual Fine-Tune Sliders */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex flex-col gap-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300 border-b border-neutral-800/80 pb-1.5">
          <Sliders className="w-3.5 h-3.5 text-neutral-400" />
          Pro Color Sliders
        </div>

        <div className="flex flex-col gap-2.5 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Exposure</span>
              <span className="text-neutral-200 font-mono-numbers">{filters.exposure || 0}</span>
            </div>
            <input
              type="range"
              min="-50"
              max="50"
              value={filters.exposure || 0}
              onChange={(e) => onChangeFilters({ ...filters, exposure: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>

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
              onChange={(e) => onChangeFilters({ ...filters, brightness: Number(e.target.value) })}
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
              onChange={(e) => onChangeFilters({ ...filters, contrast: Number(e.target.value) })}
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
              onChange={(e) => onChangeFilters({ ...filters, saturation: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Matte Film Fade</span>
              <span className="text-neutral-200 font-mono-numbers">{filters.fade || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="50"
              value={filters.fade || 0}
              onChange={(e) => onChangeFilters({ ...filters, fade: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Crisp Sharpen</span>
              <span className="text-neutral-200 font-mono-numbers">{filters.sharpen || 0}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={filters.sharpen || 0}
              onChange={(e) => onChangeFilters({ ...filters, sharpen: Number(e.target.value) })}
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
              onChange={(e) => onChangeFilters({ ...filters, sepia: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Hue Rotation</span>
              <span className="text-neutral-200 font-mono-numbers">{filters.hueRotate}°</span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              value={filters.hueRotate}
              onChange={(e) => onChangeFilters({ ...filters, hueRotate: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
