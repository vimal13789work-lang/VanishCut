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
  Plus,
  Sparkles,
  Type,
  Image as ImageIcon,
  Square,
  Grid3X3,
  Droplet,
  Clock,
  Compass,
  Smile,
  Copy,
} from 'lucide-react';

interface WatermarkPanelProps {
  zones: WatermarkZone[];
  selectedZoneId: string | null;
  onSelectZone: (id: string | null) => void;
  onAddZone: (type: WatermarkType) => void;
  onUpdateZone: (id: string, updates: Partial<WatermarkZone>) => void;
  onDeleteZone: (id: string) => void;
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

  const duplicateZone = (zone: WatermarkZone) => {
    const newZone: WatermarkZone = {
      ...zone,
      id: `wm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: `${zone.name} (Copy)`,
      x: Math.min(80, zone.x + 4),
      y: Math.min(80, zone.y + 4),
    };
    onUpdateZone(newZone.id, newZone);
    onSelectZone(newZone.id);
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

        <div className="grid grid-cols-3 gap-1.5">
          <button
            onClick={() => onAddZone('blur')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-indigo-500/50 rounded-lg text-neutral-200 transition-all group"
            title="Blur watermark area"
          >
            <Droplet className="w-4 h-4 text-indigo-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Blur</span>
          </button>

          <button
            onClick={() => onAddZone('inpaint')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-violet-500/50 rounded-lg text-neutral-200 transition-all group"
            title="Seamlessly fill using neighbor pixels"
          >
            <Sparkles className="w-4 h-4 text-violet-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Inpaint</span>
          </button>

          <button
            onClick={() => onAddZone('mosaic')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-cyan-500/50 rounded-lg text-neutral-200 transition-all group"
            title="Pixelate / censor logo"
          >
            <Grid3X3 className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Pixelate</span>
          </button>

          <button
            onClick={() => onAddZone('solid')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-emerald-500/50 rounded-lg text-neutral-200 transition-all group"
            title="Solid clean color patch"
          >
            <Square className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Solid Box</span>
          </button>

          <button
            onClick={() => onAddZone('text')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-amber-500/50 rounded-lg text-neutral-200 transition-all group"
            title="Replace with your own handle / text"
          >
            <Type className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Text</span>
          </button>

          <button
            onClick={() => onAddZone('sticker')}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-pink-500/50 rounded-lg text-neutral-200 transition-all group"
            title="Cover with sticker or custom logo"
          >
            <Smile className="w-4 h-4 text-pink-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Sticker</span>
          </button>
        </div>
      </div>

      {/* Auto Presets for TikTok, Reels, etc */}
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
            TikTok Corners (Top & Bottom)
          </button>
          <button
            onClick={() => onApplyPreset('reels')}
            className="py-1.5 px-2.5 bg-neutral-800/90 hover:bg-neutral-700/90 text-neutral-200 text-xs font-medium rounded-lg text-left transition-colors truncate"
          >
            Instagram Reels Audio Bar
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
            Bottom Telemetry Date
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
            <p className="text-xs text-neutral-400 mb-2">
              No watermark cover zones added yet.
            </p>
            <p className="text-xs text-neutral-500">
              Click Blur, Inpaint or a Preset above to place a cover box directly on the video.
            </p>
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
                    <span className="text-xs font-mono-numbers text-neutral-500 shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-medium truncate">
                      {zone.name || `${zone.type.toUpperCase()} Box`}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onUpdateZone(zone.id, { isActive: !zone.isActive })}
                      className="p-1 text-neutral-400 hover:text-white rounded hover:bg-neutral-700/50"
                      title={zone.isActive ? 'Hide layer' : 'Show layer'}
                    >
                      {zone.isActive ? (
                        <Eye className="w-3.5 h-3.5 text-indigo-400" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-neutral-500" />
                      )}
                    </button>
                    <button
                      onClick={() => duplicateZone(zone)}
                      className="p-1 text-neutral-400 hover:text-white rounded hover:bg-neutral-700/50"
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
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

      {/* Selected Zone Inspector / Customization */}
      {selectedZone ? (
        <div className="border border-neutral-800 bg-neutral-900/40 rounded-xl p-3.5 flex flex-col gap-3.5 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                Layer Settings
              </span>
              <span className="text-xs text-neutral-500 font-mono-numbers">
                ({selectedZone.type})
              </span>
            </div>
            <button
              onClick={() => onDeleteZone(selectedZone.id)}
              className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          </div>

          {/* Layer Name */}
          <div>
            <label className="text-xs text-neutral-400 block mb-1">Layer Label</label>
            <input
              type="text"
              value={selectedZone.name}
              onChange={(e) => onUpdateZone(selectedZone.id, { name: e.target.value })}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Mode Switcher */}
          <div>
            <label className="text-xs text-neutral-400 block mb-1">Cover Style</label>
            <div className="grid grid-cols-3 gap-1">
              {(['blur', 'inpaint', 'mosaic', 'solid', 'text', 'sticker'] as WatermarkType[]).map(
                (t) => (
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
                )
              )}
            </div>
          </div>

          {/* Mask Shape Selector */}
          <div>
            <label className="text-xs text-neutral-400 block mb-1">Mask Boundary Shape</label>
            <div className="grid grid-cols-3 gap-1">
              {[
                { id: 'rect', label: 'Rectangle' },
                { id: 'circle', label: 'Circle / Oval' },
                { id: 'pill', label: 'Pill Capsule' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() =>
                    onUpdateZone(selectedZone.id, {
                      shape: s.id as 'rect' | 'circle' | 'pill',
                    })
                  }
                  className={`py-1 text-xs rounded transition-colors ${
                    (selectedZone.shape || 'rect') === s.id
                      ? 'bg-neutral-800 border-indigo-500 text-white font-semibold'
                      : 'bg-neutral-950 text-neutral-400 border border-neutral-800'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Specific controls per type */}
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
                onChange={(e) =>
                  onUpdateZone(selectedZone.id, { blurStrength: Number(e.target.value) })
                }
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
                onChange={(e) =>
                  onUpdateZone(selectedZone.id, { mosaicSize: Number(e.target.value) })
                }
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
              <p className="text-xs text-neutral-500 mt-1.5 leading-relaxed">
                Smart inpaint samples clean pixels from the surrounding background and gradients across the watermark.
              </p>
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
                        title={c}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-neutral-400">Opacity</span>
                  <span className="text-neutral-200 font-mono-numbers">
                    {Math.round((selectedZone.solidOpacity ?? 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={selectedZone.solidOpacity ?? 1}
                  onChange={(e) =>
                    onUpdateZone(selectedZone.id, { solidOpacity: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-neutral-400">Corner Radius</span>
                  <span className="text-neutral-200 font-mono-numbers">{selectedZone.solidRadius}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="24"
                  value={selectedZone.solidRadius ?? 8}
                  onChange={(e) =>
                    onUpdateZone(selectedZone.id, { solidRadius: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            </div>
          )}

          {selectedZone.type === 'text' && (
            <div className="flex flex-col gap-2.5">
              <div>
                <label className="text-xs text-neutral-400 block mb-1">Cover Text</label>
                <input
                  type="text"
                  value={selectedZone.text}
                  onChange={(e) => onUpdateZone(selectedZone.id, { text: e.target.value })}
                  placeholder="@yourhandle"
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-neutral-400 block mb-1">Text Color</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={selectedZone.textColor.startsWith('#') ? selectedZone.textColor : '#ffffff'}
                      onChange={(e) => onUpdateZone(selectedZone.id, { textColor: e.target.value })}
                      className="w-7 h-7 rounded border border-neutral-700 bg-transparent cursor-pointer"
                    />
                    <span className="text-xs font-mono-numbers text-neutral-400 truncate">
                      {selectedZone.textColor}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-neutral-400 block mb-1">Backdrop Color</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={selectedZone.textBgColor.startsWith('#') ? selectedZone.textBgColor : '#000000'}
                      onChange={(e) => onUpdateZone(selectedZone.id, { textBgColor: e.target.value })}
                      className="w-7 h-7 rounded border border-neutral-700 bg-transparent cursor-pointer"
                    />
                    <button
                      onClick={() => onUpdateZone(selectedZone.id, { textBgColor: 'transparent' })}
                      className="text-xs text-neutral-400 hover:text-white"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-neutral-400">Font Size</span>
                  <span className="text-neutral-200 font-mono-numbers">{selectedZone.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="48"
                  value={selectedZone.fontSize}
                  onChange={(e) =>
                    onUpdateZone(selectedZone.id, { fontSize: Number(e.target.value) })
                  }
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            </div>
          )}

          {selectedZone.type === 'sticker' && (
            <div className="flex flex-col gap-2.5">
              <label className="text-xs text-neutral-400 block">Pick Sticker or Upload Image</label>
              <div className="grid grid-cols-6 gap-1 bg-neutral-950 p-2 rounded-lg border border-neutral-800">
                {STICKER_PRESETS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => onUpdateZone(selectedZone.id, { stickerEmoji: emoji, type: 'sticker' })}
                    className={`h-8 flex items-center justify-center text-lg rounded hover:bg-neutral-800 transition-colors ${
                      selectedZone.stickerEmoji === emoji ? 'bg-neutral-800 ring-1 ring-pink-500' : ''
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              <div>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 px-3 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-indigo-400" />
                  Upload Custom Image/Logo
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCustomImageUpload}
                  className="hidden"
                />
              </div>
            </div>
          )}

          {/* Time range for watermark (when watermark appears/disappears) */}
          <div className="border-t border-neutral-800 pt-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-neutral-300 flex items-center gap-1">
                <Clock className="w-3 h-3 text-neutral-400" />
                Active Duration
              </span>
              <button
                onClick={() =>
                  onUpdateZone(selectedZone.id, {
                    startTime: Math.max(0, currentTime - 0.5),
                    endTime: Math.min(duration, currentTime + 3.0),
                  })
                }
                className="text-xs text-indigo-400 hover:text-indigo-300"
              >
                Set to Playhead
              </button>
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
                  onChange={(e) =>
                    onUpdateZone(selectedZone.id, { startTime: Number(e.target.value) })
                  }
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
                  onChange={(e) =>
                    onUpdateZone(selectedZone.id, { endTime: Number(e.target.value) })
                  }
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
