import React from 'react';
import { AspectRatioOption, CanvasBackground, CropRegion } from '../types/editor';
import {
  Maximize,
  Sparkles,
  Smartphone,
  Monitor,
  Square,
  ZoomIn,
  Move,
} from 'lucide-react';

interface CanvasBackgroundPanelProps {
  crop: CropRegion;
  onChangeCrop: (crop: CropRegion) => void;
  background: CanvasBackground;
  onChangeBackground: (background: CanvasBackground) => void;
}

export const CanvasBackgroundPanel: React.FC<CanvasBackgroundPanelProps> = ({
  crop,
  onChangeCrop,
  background,
  onChangeBackground,
}) => {
  const handleRatioSelect = (ratio: AspectRatioOption) => {
    onChangeCrop({
      ...crop,
      enabled: true,
      aspectRatio: ratio,
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    });
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* Aspect Ratio Formatting */}
      <div>
        <label className="text-xs font-semibold text-neutral-300 block mb-2 uppercase tracking-wide">
          Canvas Framing Ratio
        </label>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: '9:16', label: '9:16 (TikTok / Reels)', icon: Smartphone },
            { id: '16:9', label: '16:9 (YouTube)', icon: Monitor },
            { id: '1:1', label: '1:1 (Square Post)', icon: Square },
            { id: '21:9', label: '21:9 (Ultrawide Cinema)', icon: Maximize },
          ].map((r) => {
            const Icon = r.icon;
            const isSelected = crop.aspectRatio === r.id;
            return (
              <button
                key={r.id}
                onClick={() => handleRatioSelect(r.id as AspectRatioOption)}
                className={`py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors ${
                  isSelected
                    ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold'
                    : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-indigo-400" />
                <span className="truncate">{r.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Background Fill Style for Re-framed Videos */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <label className="text-xs font-semibold text-neutral-300 uppercase tracking-wide flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
          Background Backdrop Fill
        </label>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            onClick={() => onChangeBackground({ ...background, type: 'blur_video' })}
            className={`py-2 px-1 text-center rounded-xl border text-xs transition-colors ${
              background.type === 'blur_video'
                ? 'bg-indigo-600 border-indigo-500 text-white font-bold'
                : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
            }`}
          >
            Blurred Video
          </button>

          <button
            onClick={() => onChangeBackground({ ...background, type: 'solid' })}
            className={`py-2 px-1 text-center rounded-xl border text-xs transition-colors ${
              background.type === 'solid'
                ? 'bg-indigo-600 border-indigo-500 text-white font-bold'
                : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
            }`}
          >
            Solid Color
          </button>

          <button
            onClick={() => onChangeBackground({ ...background, type: 'gradient' })}
            className={`py-2 px-1 text-center rounded-xl border text-xs transition-colors ${
              background.type === 'gradient'
                ? 'bg-indigo-600 border-indigo-500 text-white font-bold'
                : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
            }`}
          >
            Studio Dark
          </button>
        </div>

        {background.type === 'blur_video' && (
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-neutral-400">Background Blur Depth</span>
              <span className="text-white font-mono-numbers">{background.blurAmount}px</span>
            </div>
            <input
              type="range"
              min="5"
              max="60"
              value={background.blurAmount}
              onChange={(e) =>
                onChangeBackground({ ...background, blurAmount: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </div>
        )}

        {background.type === 'solid' && (
          <div>
            <label className="text-xs text-neutral-400 block mb-1">Backdrop Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={background.color}
                onChange={(e) => onChangeBackground({ ...background, color: e.target.value })}
                className="w-8 h-8 rounded border border-neutral-700 bg-transparent cursor-pointer"
              />
              <div className="flex-1 flex gap-1">
                {['#000000', '#0f172a', '#1e1b4b', '#18181b', '#ffffff'].map((c) => (
                  <button
                    key={c}
                    onClick={() => onChangeBackground({ ...background, color: c })}
                    className="w-6 h-6 rounded border border-neutral-700"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Zoom & Pan (Cut off edge watermarks cleanly) */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-2.5">
        <label className="text-xs font-semibold text-neutral-300 uppercase tracking-wide flex items-center gap-1.5">
          <ZoomIn className="w-3.5 h-3.5 text-indigo-400" />
          Zoom & Pan (Lossless Re-framing)
        </label>

        <div className="flex flex-col gap-2 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Zoom In</span>
              <span className="text-white font-mono-numbers">{((crop.zoom || 1) * 100).toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min="1"
              max="2.5"
              step="0.05"
              value={crop.zoom || 1}
              onChange={(e) =>
                onChangeCrop({ ...crop, zoom: Number(e.target.value), enabled: true })
              }
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Horizontal Pan</span>
              <span className="text-white font-mono-numbers">{crop.panX || 0}%</span>
            </div>
            <input
              type="range"
              min="-50"
              max="50"
              value={crop.panX || 0}
              onChange={(e) =>
                onChangeCrop({ ...crop, panX: Number(e.target.value), enabled: true })
              }
              className="w-full accent-indigo-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
