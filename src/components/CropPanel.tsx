import React from 'react';
import { AspectRatioOption, CropRegion } from '../types/editor';
import { Crop, Sparkles, RotateCcw, Smartphone, Monitor, Square } from 'lucide-react';

interface CropPanelProps {
  crop: CropRegion;
  onChangeCrop: (crop: CropRegion) => void;
  videoWidth: number;
  videoHeight: number;
}

export const CropPanel: React.FC<CropPanelProps> = ({
  crop,
  onChangeCrop,
  videoWidth,
  videoHeight,
}) => {
  const handleToggle = () => {
    onChangeCrop({
      ...crop,
      enabled: !crop.enabled,
      x: crop.enabled ? 0 : crop.x,
      y: crop.enabled ? 0 : crop.y,
      width: crop.enabled ? 100 : crop.width,
      height: crop.enabled ? 100 : crop.height,
    });
  };

  const handleSetRatio = (ratio: AspectRatioOption) => {
    let newWidth = 100;
    let newHeight = 100;
    let newX = 0;
    let newY = 0;

    const sourceAspect = (videoWidth || 16) / (videoHeight || 9);

    if (ratio === '9:16') {
      const targetAspect = 9 / 16;
      if (sourceAspect > targetAspect) {
        newWidth = (targetAspect / sourceAspect) * 100;
        newHeight = 100;
        newX = (100 - newWidth) / 2;
      }
    } else if (ratio === '16:9') {
      const targetAspect = 16 / 9;
      if (sourceAspect < targetAspect) {
        newHeight = (sourceAspect / targetAspect) * 100;
        newWidth = 100;
        newY = (100 - newHeight) / 2;
      }
    } else if (ratio === '1:1') {
      if (sourceAspect > 1) {
        newWidth = (1 / sourceAspect) * 100;
        newHeight = 100;
        newX = (100 - newWidth) / 2;
      } else {
        newHeight = sourceAspect * 100;
        newWidth = 100;
        newY = (100 - newHeight) / 2;
      }
    }

    onChangeCrop({
      enabled: true,
      aspectRatio: ratio,
      x: Math.round(newX),
      y: Math.round(newY),
      width: Math.round(newWidth),
      height: Math.round(newHeight),
    });
  };

  const handleCleanEdgeCrop = () => {
    // 5% trim on each side to cut off edge watermarks completely
    onChangeCrop({
      enabled: true,
      aspectRatio: 'free',
      x: 4,
      y: 4,
      width: 92,
      height: 92,
    });
  };

  const handleReset = () => {
    onChangeCrop({
      enabled: false,
      aspectRatio: 'original',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    });
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* Crop Toggle Header */}
      <div className="flex items-center justify-between bg-neutral-900/60 border border-neutral-800 p-3 rounded-xl">
        <div className="flex items-center gap-2">
          <Crop className="w-4 h-4 text-indigo-400" />
          <span className="text-xs font-semibold text-neutral-200">
            Enable Video Cropping
          </span>
        </div>
        <button
          onClick={handleToggle}
          className={`w-11 h-6 rounded-full transition-colors relative ${
            crop.enabled ? 'bg-indigo-600' : 'bg-neutral-700'
          }`}
        >
          <div
            className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
              crop.enabled ? 'left-6' : 'left-1'
            }`}
          />
        </button>
      </div>

      {/* 1-Click Clean Edge Tool */}
      <button
        onClick={handleCleanEdgeCrop}
        className="py-2.5 px-3 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 hover:border-indigo-500/40 rounded-xl text-neutral-200 text-xs font-medium flex items-center justify-center gap-2 transition-all shadow-sm group"
      >
        <Sparkles className="w-3.5 h-3.5 text-indigo-400 group-hover:rotate-12 transition-transform" />
        Auto Trim 4% Watermark Borders
      </button>

      {/* Preset Aspect Ratios */}
      <div>
        <label className="text-xs font-semibold text-neutral-400 block mb-2 tracking-wide uppercase">
          Aspect Ratio Format
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => handleSetRatio('9:16')}
            className={`py-2 px-2.5 rounded-lg border text-xs flex items-center gap-2 transition-colors ${
              crop.enabled && crop.aspectRatio === '9:16'
                ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold'
                : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 text-pink-400" />
            <span>9:16 (TikTok/Reels)</span>
          </button>

          <button
            onClick={() => handleSetRatio('16:9')}
            className={`py-2 px-2.5 rounded-lg border text-xs flex items-center gap-2 transition-colors ${
              crop.enabled && crop.aspectRatio === '16:9'
                ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold'
                : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:text-white'
            }`}
          >
            <Monitor className="w-3.5 h-3.5 text-cyan-400" />
            <span>16:9 (YouTube)</span>
          </button>

          <button
            onClick={() => handleSetRatio('1:1')}
            className={`py-2 px-2.5 rounded-lg border text-xs flex items-center gap-2 transition-colors ${
              crop.enabled && crop.aspectRatio === '1:1'
                ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold'
                : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:text-white'
            }`}
          >
            <Square className="w-3.5 h-3.5 text-amber-400" />
            <span>1:1 (Square Post)</span>
          </button>

          <button
            onClick={() => handleSetRatio('free')}
            className={`py-2 px-2.5 rounded-lg border text-xs flex items-center gap-2 transition-colors ${
              crop.enabled && crop.aspectRatio === 'free'
                ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold'
                : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:text-white'
            }`}
          >
            <Crop className="w-3.5 h-3.5 text-emerald-400" />
            <span>Custom Freeform</span>
          </button>
        </div>
      </div>

      {/* Manual Fine-Tuning */}
      {crop.enabled && (
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-neutral-300">Crop Boundary</span>
            <button
              onClick={handleReset}
              className="text-neutral-500 hover:text-neutral-300 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-neutral-500 block mb-0.5">Top-X: {crop.x}%</span>
              <input
                type="range"
                min="0"
                max="50"
                value={crop.x}
                onChange={(e) =>
                  onChangeCrop({
                    ...crop,
                    x: Number(e.target.value),
                    width: Math.min(100 - Number(e.target.value), crop.width),
                  })
                }
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <span className="text-neutral-500 block mb-0.5">Top-Y: {crop.y}%</span>
              <input
                type="range"
                min="0"
                max="50"
                value={crop.y}
                onChange={(e) =>
                  onChangeCrop({
                    ...crop,
                    y: Number(e.target.value),
                    height: Math.min(100 - Number(e.target.value), crop.height),
                  })
                }
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <span className="text-neutral-500 block mb-0.5">Width: {crop.width}%</span>
              <input
                type="range"
                min="20"
                max="100"
                value={crop.width}
                onChange={(e) =>
                  onChangeCrop({
                    ...crop,
                    width: Math.min(100 - crop.x, Number(e.target.value)),
                  })
                }
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <span className="text-neutral-500 block mb-0.5">Height: {crop.height}%</span>
              <input
                type="range"
                min="20"
                max="100"
                value={crop.height}
                onChange={(e) =>
                  onChangeCrop({
                    ...crop,
                    height: Math.min(100 - crop.y, Number(e.target.value)),
                  })
                }
                className="w-full accent-indigo-500"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
