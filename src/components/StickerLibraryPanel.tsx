import React, { useRef } from 'react';
import { StickerOverlayItem } from '../types/editor';
import {
  Smile,
  Plus,
  Trash2,
  CheckCircle,
  Upload,
  RotateCw,
  Eye,
  EyeOff,
  Flame,
  ArrowRight,
} from 'lucide-react';

interface StickerLibraryPanelProps {
  stickers: StickerOverlayItem[];
  onAddSticker: (category: StickerOverlayItem['category'], content: string, name: string) => void;
  onUpdateSticker: (id: string, updates: Partial<StickerOverlayItem>) => void;
  onDeleteSticker: (id: string) => void;
  selectedStickerId: string | null;
  onSelectSticker: (id: string | null) => void;
  currentTime: number;
  duration: number;
}

const BADGES = [
  { name: 'TikTok Verified', category: 'verified' as const, content: 'verified_check', icon: '💎' },
  { name: '100 Score', category: 'reaction' as const, content: '💯', icon: '💯' },
  { name: 'Fire Heat', category: 'reaction' as const, content: '🔥', icon: '🔥' },
  { name: 'Crown VIP', category: 'badge' as const, content: '👑', icon: '👑' },
  { name: 'Skull LOL', category: 'reaction' as const, content: '💀', icon: '💀' },
  { name: 'Mind Blown', category: 'reaction' as const, content: '🤯', icon: '🤯' },
  { name: 'Eyes On This', category: 'reaction' as const, content: '👀', icon: '👀' },
  { name: 'Cool Shades', category: 'reaction' as const, content: '🕶️', icon: '🕶️' },
  { name: 'Rocket Launch', category: 'badge' as const, content: '🚀', icon: '🚀' },
  { name: 'Red Arrow Callout', category: 'arrow' as const, content: '➡️', icon: '➡️' },
  { name: 'Target Focus', category: 'badge' as const, content: '🎯', icon: '🎯' },
  { name: 'Warning Alert', category: 'badge' as const, content: '⚠️', icon: '⚠️' },
];

export const StickerLibraryPanel: React.FC<StickerLibraryPanelProps> = ({
  stickers,
  onAddSticker,
  onUpdateSticker,
  onDeleteSticker,
  selectedStickerId,
  onSelectSticker,
  currentTime,
  duration,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedSticker = stickers.find((s) => s.id === selectedStickerId);

  const handleCustomUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          onAddSticker('social', event.target.result as string, file.name);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* Upload Custom Sticker / Logo */}
      <button
        onClick={() => fileInputRef.current?.click()}
        className="w-full py-2.5 px-3 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 hover:border-pink-500/50 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-all group"
      >
        <Upload className="w-4 h-4 text-pink-400 group-hover:-translate-y-0.5 transition-transform" />
        Upload Custom PNG Logo / Sticker
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleCustomUpload}
        className="hidden"
      />

      {/* Preset Stickers Grid */}
      <div>
        <label className="text-xs font-semibold text-neutral-300 block mb-2 uppercase tracking-wide">
          Stickers & Badges Catalog
        </label>
        <div className="grid grid-cols-4 gap-2">
          {BADGES.map((b) => (
            <button
              key={b.name}
              onClick={() => onAddSticker(b.category, b.content, b.name)}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-neutral-900/60 hover:bg-neutral-800 border border-neutral-800/80 hover:border-pink-500/40 transition-all text-center group"
              title={b.name}
            >
              <span className="text-2xl group-hover:scale-110 transition-transform mb-1">
                {b.icon}
              </span>
              <span className="text-[10px] text-neutral-400 truncate w-full">
                {b.name}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Active Stickers Layers */}
      <div>
        <label className="text-xs font-semibold text-neutral-300 block mb-2 uppercase tracking-wide">
          Active Stickers ({stickers.length})
        </label>
        {stickers.length === 0 ? (
          <div className="text-xs text-neutral-500 text-center py-4 border border-dashed border-neutral-800 rounded-xl">
            Click any badge above or upload a PNG to drop stickers onto the video.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-1">
            {stickers.map((stk) => {
              const isSelected = stk.id === selectedStickerId;
              return (
                <div
                  key={stk.id}
                  onClick={() => onSelectSticker(stk.id)}
                  className={`flex items-center justify-between p-2 rounded-lg cursor-pointer border transition-colors ${
                    isSelected
                      ? 'bg-pink-950/50 border-pink-500 text-white'
                      : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="text-base">{stk.content.length <= 4 ? stk.content : '🖼️'}</span>
                    <span className="text-xs font-medium truncate">{stk.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onUpdateSticker(stk.id, { isActive: !stk.isActive })}
                      className="p-1 text-neutral-400 hover:text-white"
                    >
                      {stk.isActive ? (
                        <Eye className="w-3.5 h-3.5 text-pink-400" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-neutral-500" />
                      )}
                    </button>
                    <button
                      onClick={() => onDeleteSticker(stk.id)}
                      className="p-1 text-neutral-400 hover:text-rose-400"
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

      {/* Selected Sticker Adjuster */}
      {selectedSticker && (
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-pink-400">Sticker Adjustments</span>
            <span className="font-mono-numbers text-neutral-400">
              {Math.round(selectedSticker.width)}% scale
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-neutral-400">Rotation</span>
                <span className="text-white font-mono-numbers">{selectedSticker.rotation || 0}°</span>
              </div>
              <input
                type="range"
                min="0"
                max="360"
                value={selectedSticker.rotation || 0}
                onChange={(e) =>
                  onUpdateSticker(selectedSticker.id, { rotation: Number(e.target.value) })
                }
                className="w-full accent-pink-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-neutral-400">Opacity</span>
                <span className="text-white font-mono-numbers">
                  {Math.round((selectedSticker.opacity ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={selectedSticker.opacity ?? 1}
                onChange={(e) =>
                  onUpdateSticker(selectedSticker.id, { opacity: Number(e.target.value) })
                }
                className="w-full accent-pink-500"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
