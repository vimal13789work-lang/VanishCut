import React, { useRef } from 'react';
import {
  WatermarkType,
  WatermarkZone,
  InpaintDirection,
} from '../types/editor';
import {
  Layers,
  Eye,
  EyeOff,
  Trash2,
  Sparkles,
  Type,
  Image as ImageIcon,
  Square,
  Grid3X3,
  Droplet,
  Clock,
  Smile,
  Copy,
  Scan,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Lock,
  Unlock,
} from 'lucide-react';

interface WatermarkPanelProps {
  zones: WatermarkZone[];
  selectedZoneId: string | null;
  onSelectZone: (id: string | null) => void;
  onAddZone: (type: WatermarkType) => void;
  onUpdateZone: (id: string, updates: Partial<WatermarkZone>) => void;
  onDeleteZone: (id: string) => void;
  onDuplicateZone?: (id: string) => void;
  onSmartAutoScan?: () => void;
  onMirrorZonesX?: () => void;
  onClampZonesBounds?: () => void;
  onApplyPreset: (presetName: string) => void;
  currentTime: number;
  duration: number;
}

const STICKER_PRESETS = ['⭐', '✨', '🔥', '👑', '⚡', '💯', '🕶️', '🎵', '💥', '💖', '🚀', '📸'];

export const WatermarkPanel: React.FC<WatermarkPanelProps> = ({
  zones,
  selectedZoneId,
  onSelectZone,
  onAddZone,
  onUpdateZone,
  onDeleteZone,
  onDuplicateZone,
  onSmartAutoScan,
  onMirrorZonesX,
  onClampZonesBounds,
  onApplyPreset,
  currentTime,
  duration,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedZone = zones.find((z) => z.id === selectedZoneId);

  const handleCustomImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && selectedZone) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          onUpdateZone(selectedZone.id, {
            imageSrc: event.target.result as string,
            type: 'image',
          });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const snapZoneToCorner = (corner: number) => {
    if (!selectedZone) return;
    const col = corner % 3;
    const row = Math.floor(corner / 3);
    const x = col === 0 ? 3 : col === 1 ? Math.max(0, 50 - selectedZone.width / 2) : Math.max(0, 97 - selectedZone.width);
    const y = row === 0 ? 4 : row === 1 ? Math.max(0, 50 - selectedZone.height / 2) : Math.max(0, 96 - selectedZone.height);
    onUpdateZone(selectedZone.id, { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) });
  };

  return (
    <div className="flex flex-col gap-5 text-sm">
      {/* Quick Add Tool Bar */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-neutral-300 tracking-wide uppercase">
            Add Watermark Cover
          </label>
          <span className="text-xs text-neutral-500 font-mono-numbers">
            {zones.length} active
          </span>
        </div>

        {onSmartAutoScan && (
          <div className="flex gap-1.5 mb-2.5">
            <button
              onClick={onSmartAutoScan}
              className="flex-1 py-2 px-3 bg-gradient-to-r from-indigo-600/30 to-cyan-600/30 hover:from-indigo-600/50 hover:to-cyan-600/50 border border-indigo-500/40 rounded-xl text-xs font-bold text-indigo-200 flex items-center justify-center gap-1.5 transition-all"
            >
              <Scan className="w-3.5 h-3.5 text-cyan-300" />
              Smart Scan Logos
            </button>
            {onMirrorZonesX && zones.length > 0 && (
              <button
                onClick={onMirrorZonesX}
                className="px-2.5 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-xl text-xs font-semibold text-neutral-300"
                title="Mirror all mask positions horizontally across canvas"
              >
                Mirror X
              </button>
            )}
            {onClampZonesBounds && zones.length > 0 && (
              <button
                onClick={onClampZonesBounds}
                className="px-2.5 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-xl text-xs font-semibold text-neutral-300"
                title="Snap stray out-of-frame boxes inside canvas"
              >
                Clamp
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5">
          <button
            onClick={() => onAddZone('blur')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-indigo-500/50 rounded-lg text-neutral-200 transition-all group"
          >
            <Droplet className="w-4 h-4 text-indigo-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Blur</span>
          </button>

          <button
            onClick={() => onAddZone('inpaint')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-violet-500/50 rounded-lg text-neutral-200 transition-all group"
          >
            <Sparkles className="w-4 h-4 text-violet-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Inpaint</span>
          </button>

          <button
            onClick={() => onAddZone('mosaic')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-cyan-500/50 rounded-lg text-neutral-200 transition-all group"
          >
            <Grid3X3 className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Pixelate</span>
          </button>

          <button
            onClick={() => onAddZone('solid')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-emerald-500/50 rounded-lg text-neutral-200 transition-all group"
          >
            <Square className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Solid Box</span>
          </button>

          <button
            onClick={() => onAddZone('text')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-amber-500/50 rounded-lg text-neutral-200 transition-all group"
          >
            <Type className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Text</span>
          </button>

          <button
            onClick={() => onAddZone('sticker')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-pink-500/50 rounded-lg text-neutral-200 transition-all group"
          >
            <Smile className="w-4 h-4 text-pink-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Sticker</span>
          </button>
        </div>
      </div>

      {/* Auto Presets */}
      <div className="bg-neutral-900/50 border border-neutral-800/80 rounded-xl p-3">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          <span className="text-xs font-semibold text-neutral-300">
            1-Click Watermark Presets
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => onApplyPreset('tiktok')}
            className="py-1.5 px-2.5 bg-neutral-800/90 hover:bg-neutral-700/90 text-neutral-200 text-xs font-medium rounded-lg text-left transition-colors truncate"
          >
            TikTok Corners
          </button>
          <button
            onClick={() => onApplyPreset('reels')}
            className="py-1.5 px-2.5 bg-neutral-800/90 hover:bg-neutral-700/90 text-neutral-200 text-xs font-medium rounded-lg text-left transition-colors truncate"
          >
            Reels Audio Bar
          </button>
          <button
            onClick={() => onApplyPreset('corner_logo')}
            className="py-1.5 px-2.5 bg-neutral-800/90 hover:bg-neutral-700/90 text-neutral-200 text-xs font-medium rounded-lg text-left transition-colors truncate"
          >
            Top-Right Brand Logo
          </button>
          <button
            onClick={() => onApplyPreset('bottom_timestamp')}
            className="py-1.5 px-2.5 bg-neutral-800/90 hover:bg-neutral-700/90 text-neutral-200 text-xs font-medium rounded-lg text-left transition-colors truncate"
          >
            Bottom Date Stamp
          </button>
        </div>
      </div>

      {/* Layers List */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-neutral-400" />
            <span className="text-xs font-semibold text-neutral-300 tracking-wide uppercase">
              Cover Layers ({zones.length})
            </span>
          </div>
          {zones.length > 0 && (
            <button
              onClick={() => onSelectZone(null)}
              className="text-xs text-neutral-400 hover:text-neutral-200"
            >
              Deselect
            </button>
          )}
        </div>

        {zones.length === 0 ? (
          <div className="border border-dashed border-neutral-800 rounded-xl p-4 text-center">
            <p className="text-xs text-neutral-400 mb-1">No watermark cover zones added yet.</p>
            <p className="text-xs text-neutral-500">Click Smart Scan, Blur, Inpaint, or a Preset above.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
            {zones.map((zone, idx) => {
              const isSelected = zone.id === selectedZoneId;
              return (
                <div
                  key={zone.id}
                  onClick={() => onSelectZone(zone.id)}
                  className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all border ${
                    isSelected
                      ? 'bg-indigo-950/40 border-indigo-500/80 text-white shadow-sm'
                      : 'bg-neutral-900/60 border-neutral-800/60 text-neutral-300 hover:bg-neutral-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-mono-numbers text-neutral-500 shrink-0">{idx + 1}</span>
                    <span className="text-xs font-medium truncate">{zone.name || `${zone.type.toUpperCase()} Box`}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onUpdateZone(zone.id, { isLocked: !zone.isLocked })}
                      className="p-1 text-neutral-400 hover:text-amber-300 rounded hover:bg-neutral-700/50"
                      title={zone.isLocked ? 'Unlock box geometry' : 'Lock box geometry'}
                    >
                      {zone.isLocked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5 text-neutral-500" />}
                    </button>
                    <button
                      onClick={() => onUpdateZone(zone.id, { soloPreview: !zone.soloPreview })}
                      className={`px-1.5 py-0.5 text-[10px] font-bold rounded border transition-colors ${
                        zone.soloPreview
                          ? 'bg-amber-600/30 border-amber-400 text-amber-200'
                          : 'bg-neutral-900 border-neutral-800 text-neutral-500 hover:text-white'
                      }`}
                      title="Solo preview this cover zone"
                    >
                      S
                    </button>
                    <button
                      onClick={() => onUpdateZone(zone.id, { isActive: !zone.isActive })}
                      className="p-1 text-neutral-400 hover:text-white rounded hover:bg-neutral-700/50"
                      title={zone.isActive ? 'Hide layer' : 'Show layer'}
                    >
                      {zone.isActive ? <Eye className="w-3.5 h-3.5 text-indigo-400" /> : <EyeOff className="w-3.5 h-3.5 text-neutral-500" />}
                    </button>
                    {onDuplicateZone && (
                      <button
                        onClick={() => onDuplicateZone(zone.id)}
                        className="p-1 text-neutral-400 hover:text-white rounded hover:bg-neutral-700/50"
                        title="Duplicate"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => onDeleteZone(zone.id)}
                      className="p-1 text-neutral-400 hover:text-rose-400 rounded hover:bg-neutral-700/50"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Zone Inspector */}
      {selectedZone ? (
        <div className="border border-neutral-800 bg-neutral-900/40 rounded-xl p-3.5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Layer Settings</span>
              <span className="text-xs text-neutral-500 font-mono-numbers">({selectedZone.type})</span>
            </div>
            <button
              onClick={() => onDeleteZone(selectedZone.id)}
              className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          </div>

          <div>
            <label className="text-xs text-neutral-400 block mb-1">Layer Label</label>
            <input
              type="text"
              value={selectedZone.name}
              onChange={(e) => onUpdateZone(selectedZone.id, { name: e.target.value })}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Precision Snap Pad & 1% Nudge */}
          <div className="grid grid-cols-2 gap-2.5 bg-neutral-950/60 p-2.5 rounded-lg border border-neutral-800">
            <div>
              <label className="text-[11px] text-neutral-400 block mb-1.5">9-Point Corner Snap</label>
              <div className="grid grid-cols-3 gap-1 w-20">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => snapZoneToCorner(idx)}
                    className="h-5 rounded bg-neutral-800 hover:bg-indigo-600 transition-colors"
                    title="Snap box to grid anchor"
                  />
                ))}
              </div>
            </div>
            <div>
              <label className="text-[11px] text-neutral-400 block mb-1.5">Precision Nudge (±1%)</label>
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => onUpdateZone(selectedZone.id, { x: Math.max(0, selectedZone.x - 1) })}
                  className="p-1.5 bg-neutral-800 hover:bg-neutral-700 rounded text-neutral-200"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <button
                  onClick={() => onUpdateZone(selectedZone.id, { y: Math.max(0, selectedZone.y - 1) })}
                  className="p-1.5 bg-neutral-800 hover:bg-neutral-700 rounded text-neutral-200"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  onClick={() => onUpdateZone(selectedZone.id, { y: Math.min(95, selectedZone.y + 1) })}
                  className="p-1.5 bg-neutral-800 hover:bg-neutral-700 rounded text-neutral-200"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button
                  onClick={() => onUpdateZone(selectedZone.id, { x: Math.min(95, selectedZone.x + 1) })}
                  className="p-1.5 bg-neutral-800 hover:bg-neutral-700 rounded text-neutral-200"
                >
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Mode Switcher */}
          <div>
            <label className="text-xs text-neutral-400 block mb-1">Cover Style</label>
            <div className="grid grid-cols-3 gap-1">
              {(['blur', 'inpaint', 'mosaic', 'solid', 'text', 'sticker'] as WatermarkType[]).map((t) => (
                <button
                  key={t}
                  onClick={() => onUpdateZone(selectedZone.id, { type: t })}
                  className={`py-1 px-1.5 text-xs rounded font-medium capitalize transition-colors ${
                    selectedZone.type === t
                      ? 'bg-indigo-600 text-white font-semibold'
                      : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800/80'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Mask Shape */}
          <div>
            <label className="text-xs text-neutral-400 block mb-1">Mask Boundary Shape</label>
            <div className="grid grid-cols-3 gap-1">
              {[
                { id: 'rect', label: 'Rectangle' },
                { id: 'circle', label: 'Circle' },
                { id: 'pill', label: 'Pill' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => onUpdateZone(selectedZone.id, { shape: s.id as 'rect' | 'circle' | 'pill' })}
                  className={`py-1 text-xs rounded transition-colors ${
                    (selectedZone.shape || 'rect') === s.id
                      ? 'bg-neutral-800 border border-indigo-500 text-white font-semibold'
                      : 'bg-neutral-950 text-neutral-400 border border-neutral-800'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Edge Feather Slider */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-neutral-400">Edge Feather Blend</span>
              <span className="text-neutral-200 font-mono-numbers">{selectedZone.feather || 0}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="20"
              value={selectedZone.feather || 0}
              onChange={(e) => onUpdateZone(selectedZone.id, { feather: Number(e.target.value) })}
              className="w-full accent-indigo-500 cursor-pointer"
            />
          </div>

          {/* Precision Repair Optics & Protection */}
          <div className="bg-neutral-950/60 border border-neutral-800 rounded-lg p-2.5 flex flex-col gap-2">
            <div className="text-[11px] font-semibold text-neutral-300">Clean-Plate Optics & Safety</div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {(
                [
                  { key: 'defringe', label: 'Halo Defringe' },
                  { key: 'radialFeather', label: 'Radial Feather' },
                  { key: 'alphaInversion', label: 'Alpha Unblend' },
                  { key: 'skinGuard', label: 'Skin-Tone Guard' },
                  { key: 'resolutionAdaptive', label: '4K/SD Scale Blur' },
                  { key: 'temporalRepair', label: 'Temporal Median' },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-center justify-between px-2 py-1.5 rounded bg-neutral-900 border border-neutral-800 cursor-pointer text-neutral-300"
                >
                  <span className="truncate">{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(selectedZone[opt.key])}
                    onChange={(e) => onUpdateZone(selectedZone.id, { [opt.key]: e.target.checked })}
                    className="w-3.5 h-3.5 accent-indigo-500 shrink-0"
                  />
                </label>
              ))}
            </div>
          </div>

          {selectedZone.type === 'blur' && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-neutral-400">Blur Intensity</span>
                <span className="text-neutral-200 font-mono-numbers">{selectedZone.blurStrength}px</span>
              </div>
              <input
                type="range"
                min="4"
                max="40"
                value={selectedZone.blurStrength}
                onChange={(e) => onUpdateZone(selectedZone.id, { blurStrength: Number(e.target.value) })}
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </div>
          )}

          {selectedZone.type === 'mosaic' && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-neutral-400">Pixel Block Size</span>
                <span className="text-neutral-200 font-mono-numbers">{selectedZone.mosaicSize}px</span>
              </div>
              <input
                type="range"
                min="4"
                max="32"
                value={selectedZone.mosaicSize}
                onChange={(e) => onUpdateZone(selectedZone.id, { mosaicSize: Number(e.target.value) })}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>
          )}

          {selectedZone.type === 'inpaint' && (
            <div>
              <label className="text-xs text-neutral-400 block mb-1">Clone Direction</label>
              <div className="grid grid-cols-6 gap-1">
                {(['auto', 'bilateral', 'left', 'right', 'top', 'bottom'] as InpaintDirection[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => onUpdateZone(selectedZone.id, { inpaintDirection: d })}
                    className={`py-1 text-[11px] rounded uppercase font-mono-numbers ${
                      selectedZone.inpaintDirection === d
                        ? 'bg-violet-600 text-white font-bold'
                        : 'bg-neutral-950 text-neutral-400 border border-neutral-800'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedZone.type === 'solid' && (
            <div className="flex flex-col gap-2.5">
              <div>
                <label className="text-xs text-neutral-400 block mb-1">Color & Opacity</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={selectedZone.solidColor.startsWith('#') ? selectedZone.solidColor : '#0f172a'}
                    onChange={(e) => onUpdateZone(selectedZone.id, { solidColor: e.target.value })}
                    className="w-8 h-8 rounded border border-neutral-700 bg-transparent cursor-pointer"
                  />
                  <div className="flex-1 flex gap-1">
                    {['#000000', '#0f172a', '#ffffff', '#ef4444', '#3b82f6'].map((c) => (
                      <button
                        key={c}
                        onClick={() => onUpdateZone(selectedZone.id, { solidColor: c })}
                        className="w-6 h-6 rounded border border-neutral-700"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {selectedZone.type === 'text' && (
            <div className="flex flex-col gap-2.5">
              <input
                type="text"
                value={selectedZone.text}
                onChange={(e) => onUpdateZone(selectedZone.id, { text: e.target.value })}
                placeholder="@yourhandle"
                className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
            </div>
          )}

          {selectedZone.type === 'sticker' && (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-6 gap-1 bg-neutral-950 p-2 rounded-lg border border-neutral-800">
                {STICKER_PRESETS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => onUpdateZone(selectedZone.id, { stickerEmoji: emoji, type: 'sticker' })}
                    className={`h-8 flex items-center justify-center text-lg rounded hover:bg-neutral-800 ${
                      selectedZone.stickerEmoji === emoji ? 'bg-neutral-800 ring-1 ring-pink-500' : ''
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 px-3 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5"
              >
                <ImageIcon className="w-3.5 h-3.5 text-indigo-400" />
                Upload Custom Logo
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleCustomImageUpload} className="hidden" />
            </div>
          )}

          {/* Active Duration + Quick Presets */}
          <div className="border-t border-neutral-800 pt-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-300 flex items-center gap-1">
                <Clock className="w-3 h-3 text-neutral-400" />
                Active Window
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => onUpdateZone(selectedZone.id, { startTime: 0, endTime: Math.min(duration, 3) })}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300 hover:text-white"
                >
                  First 3s
                </button>
                <button
                  onClick={() => onUpdateZone(selectedZone.id, { startTime: Math.max(0, duration - 3), endTime: duration })}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300 hover:text-white"
                >
                  Last 3s
                </button>
                <button
                  onClick={() => onUpdateZone(selectedZone.id, { startTime: 0, endTime: duration })}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 hover:text-white"
                >
                  Full
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-neutral-500 block">Start (sec)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max={duration}
                  value={selectedZone.startTime.toFixed(1)}
                  onChange={(e) => onUpdateZone(selectedZone.id, { startTime: Number(e.target.value) })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-white font-mono-numbers"
                />
              </div>
              <div>
                <label className="text-neutral-500 block">End (sec)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max={duration}
                  value={selectedZone.endTime >= duration ? duration.toFixed(1) : selectedZone.endTime.toFixed(1)}
                  onChange={(e) => onUpdateZone(selectedZone.id, { endTime: Number(e.target.value) })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-white font-mono-numbers"
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
