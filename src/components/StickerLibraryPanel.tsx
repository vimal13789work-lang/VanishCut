import React, { useRef, useState } from 'react';
import { StickerOverlayItem } from '../types/editor';
import {
  Trash2,
  Upload,
  Eye,
  EyeOff,
  QrCode,
  FlipHorizontal,
  FlipVertical,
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
  { name: 'Verified', category: 'verified' as const, content: 'verified_check', icon: '💎' },
  { name: '100 Score', category: 'reaction' as const, content: '💯', icon: '💯' },
  { name: 'Fire Heat', category: 'reaction' as const, content: '🔥', icon: '🔥' },
  { name: 'Crown VIP', category: 'badge' as const, content: '👑', icon: '👑' },
  { name: 'Skull LOL', category: 'reaction' as const, content: '💀', icon: '💀' },
  { name: 'Mind Blown', category: 'reaction' as const, content: '🤯', icon: '🤯' },
  { name: 'Eyes Focus', category: 'reaction' as const, content: '👀', icon: '👀' },
  { name: 'Cool Shades', category: 'reaction' as const, content: '🕶️', icon: '🕶️' },
  { name: 'Rocket', category: 'badge' as const, content: '🚀', icon: '🚀' },
  { name: 'Arrow Right', category: 'arrow' as const, content: '➡️', icon: '➡️' },
  { name: 'Arrow Down', category: 'arrow' as const, content: '⬇️', icon: '⬇️' },
  { name: 'Target', category: 'badge' as const, content: '🎯', icon: '🎯' },
];

function createVectorBadgeDataUrl(text: string, bg: string, fg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="84" viewBox="0 0 260 84"><rect width="260" height="84" rx="18" fill="${bg}"/><text x="130" y="51" font-family="sans-serif" font-weight="800" font-size="28" fill="${fg}" text-anchor="middle">${text}</text></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

function createOfflineQRBadgeDataUrl(label: string): string {
  // Deterministic deterministic matrix pattern SVG QR-style sticker offline
  let seed = 7;
  for (let i = 0; i < label.length; i++) seed = (seed * 31 + label.charCodeAt(i)) & 0xffff;
  let rects = '';
  const size = 9;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isCorner = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
      seed = (seed * 16807) % 2147483647;
      if (isCorner || seed % 2 === 0) {
        rects += `<rect x="${12 + x * 12}" y="${12 + y * 12}" width="10" height="10" fill="#111827"/>`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="132" height="132" viewBox="0 0 132 132"><rect width="132" height="132" rx="14" fill="#ffffff"/>${rects}</svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

export const StickerLibraryPanel: React.FC<StickerLibraryPanelProps> = ({
  stickers,
  onAddSticker,
  onUpdateSticker,
  onDeleteSticker,
  selectedStickerId,
  onSelectSticker,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [qrInput, setQrInput] = useState('https://vanishcut.app');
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
      <button
        onClick={() => fileInputRef.current?.click()}
        className="w-full py-2.5 px-3 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 hover:border-pink-500/50 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-all"
      >
        <Upload className="w-4 h-4 text-pink-400" />
        Upload Custom PNG / SVG Sticker
      </button>
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleCustomUpload} className="hidden" />

      {/* Social Callout Vector Stickers */}
      <div>
        <label className="text-xs font-semibold text-neutral-300 block mb-1.5 uppercase tracking-wide">
          Social Callouts & CTAs
        </label>
        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <button
            onClick={() => onAddSticker('social', createVectorBadgeDataUrl('SUBSCRIBE ▶', '#dc2626', '#ffffff'), 'Subscribe CTA')}
            className="py-1.5 px-2 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-200 font-bold hover:bg-rose-600/40"
          >
            + Subscribe
          </button>
          <button
            onClick={() => onAddSticker('social', createVectorBadgeDataUrl('FOLLOW +', '#4f46e5', '#ffffff'), 'Follow Badge')}
            className="py-1.5 px-2 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 font-bold hover:bg-indigo-600/40"
          >
            + Follow
          </button>
          <button
            onClick={() => onAddSticker('social', createVectorBadgeDataUrl('LINK IN BIO', '#059669', '#ffffff'), 'Link In Bio')}
            className="py-1.5 px-2 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 font-bold hover:bg-emerald-600/40"
          >
            + Link Bio
          </button>
        </div>
      </div>

      {/* Offline QR Stamp Generator */}
      <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-2.5 flex items-center gap-1.5">
        <QrCode className="w-4 h-4 text-cyan-400 shrink-0" />
        <input
          type="text"
          value={qrInput}
          onChange={(e) => setQrInput(e.target.value)}
          placeholder="URL or @handle for QR badge"
          className="flex-1 bg-neutral-950 border border-neutral-800 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
        />
        <button
          onClick={() => onAddSticker('custom', createOfflineQRBadgeDataUrl(qrInput || 'qr'), 'QR Stamp')}
          className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-lg shrink-0"
        >
          + QR
        </button>
      </div>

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
            >
              <span className="text-2xl group-hover:scale-110 transition-transform mb-1">{b.icon}</span>
              <span className="text-[10px] text-neutral-400 truncate w-full">{b.name}</span>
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
            Click any badge above to drop stickers onto the canvas.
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
                    isSelected ? 'bg-pink-950/50 border-pink-500 text-white' : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="text-base">{stk.content.length <= 4 ? stk.content : '🖼️'}</span>
                    <span className="text-xs font-medium truncate">{stk.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => onUpdateSticker(stk.id, { isActive: !stk.isActive })} className="p-1 text-neutral-400 hover:text-white">
                      {stk.isActive ? <Eye className="w-3.5 h-3.5 text-pink-400" /> : <EyeOff className="w-3.5 h-3.5 text-neutral-500" />}
                    </button>
                    <button onClick={() => onDeleteSticker(stk.id)} className="p-1 text-neutral-400 hover:text-rose-400">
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
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex flex-col gap-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-pink-400">Sticker Adjustments</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onUpdateSticker(selectedSticker.id, { flipHorizontal: !selectedSticker.flipHorizontal })}
                className={`p-1 rounded border ${
                  selectedSticker.flipHorizontal ? 'bg-pink-600 text-white border-pink-400' : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                }`}
                title="Flip Horizontal"
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onUpdateSticker(selectedSticker.id, { flipVertical: !selectedSticker.flipVertical })}
                className={`p-1 rounded border ${
                  selectedSticker.flipVertical ? 'bg-pink-600 text-white border-pink-400' : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                }`}
                title="Flip Vertical"
              >
                <FlipVertical className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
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
                onChange={(e) => onUpdateSticker(selectedSticker.id, { rotation: Number(e.target.value) })}
                className="w-full accent-pink-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-neutral-400">Opacity</span>
                <span className="text-white font-mono-numbers">{Math.round((selectedSticker.opacity ?? 1) * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={selectedSticker.opacity ?? 1}
                onChange={(e) => onUpdateSticker(selectedSticker.id, { opacity: Number(e.target.value) })}
                className="w-full accent-pink-500"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
