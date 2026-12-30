import React, { useState } from 'react';
import {
  Minimize2,
  HardDrive,
  Sparkles,
  Zap,
  Mail,
  Send,
  MessageSquare,
  Check,
} from 'lucide-react';

interface CompressResizePanelProps {
  duration: number;
  videoWidth: number;
  videoHeight: number;
  sizeBytes?: number;
  onStartCompress: (targetSizeMb: number, resolution: '480p' | '720p' | '1080p') => void;
}

export const CompressResizePanel: React.FC<CompressResizePanelProps> = ({
  duration,
  videoWidth,
  videoHeight,
  sizeBytes,
  onStartCompress,
}) => {
  const [targetMb, setTargetMb] = useState<number>(16);
  const [targetRes, setTargetRes] = useState<'480p' | '720p' | '1080p'>('720p');

  const safeDuration = Math.max(1, duration || 6);
  const estimatedOriginalMb = sizeBytes ? sizeBytes / (1024 * 1024) : safeDuration * 2.5;

  // Calculate required bitrate for target size
  const calculatedBitrateKbps = Math.round(((targetMb * 8 * 1024) / safeDuration));

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-950/60 to-cyan-950/60 border border-emerald-500/30 p-3 rounded-xl">
        <div className="flex items-center gap-2 mb-1 text-emerald-300 font-semibold text-xs">
          <Minimize2 className="w-3.5 h-3.5" />
          <span>Smart Video Compressor & Resizer</span>
        </div>
        <p className="text-xs text-neutral-400">
          Compress video to fit messaging limits (Discord, WhatsApp, Email) without losing clarity.
        </p>
      </div>

      {/* Target Size Presets */}
      <div>
        <label className="text-xs font-semibold text-neutral-300 block mb-2 uppercase tracking-wide">
          Target File Size Limit
        </label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { mb: 8, label: 'Discord Free', max: '< 8 MB', icon: MessageSquare },
            { mb: 16, label: 'WhatsApp', max: '< 16 MB', icon: Send },
            { mb: 25, label: 'Email Attach', max: '< 25 MB', icon: Mail },
          ].map((preset) => (
            <button
              key={preset.mb}
              onClick={() => setTargetMb(preset.mb)}
              className={`p-2.5 rounded-xl border text-left transition-all ${
                targetMb === preset.mb
                  ? 'bg-emerald-950/60 border-emerald-500 text-white font-semibold shadow'
                  : 'bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-white'
              }`}
            >
              <preset.icon className="w-4 h-4 text-emerald-400 mb-1" />
              <div className="text-xs font-bold text-white">{preset.max}</div>
              <div className="text-[10px] text-neutral-500">{preset.label}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Custom Size Slider */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3 flex flex-col gap-2">
        <div className="flex justify-between text-xs">
          <span className="text-neutral-400">Custom Target Size</span>
          <span className="text-emerald-400 font-mono-numbers font-bold">{targetMb} MB</span>
        </div>
        <input
          type="range"
          min="2"
          max="50"
          value={targetMb}
          onChange={(e) => setTargetMb(Number(e.target.value))}
          className="w-full accent-emerald-500 cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-neutral-500 font-mono-numbers">
          <span>2 MB (Micro)</span>
          <span>Target Bitrate: ~{calculatedBitrateKbps} kbps</span>
          <span>50 MB (High)</span>
        </div>
      </div>

      {/* Target Resolution */}
      <div>
        <label className="text-xs font-semibold text-neutral-300 block mb-1.5 uppercase tracking-wide">
          Resolution Downscale
        </label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: '1080p', label: '1080p Full HD', desc: '1920×1080' },
            { id: '720p', label: '720p HD (Balanced)', desc: '1280×720' },
            { id: '480p', label: '480p SD (Fast)', desc: '854×480' },
          ].map((r) => (
            <button
              key={r.id}
              onClick={() => setTargetRes(r.id as '480p' | '720p' | '1080p')}
              className={`p-2 rounded-xl border text-center transition-all ${
                targetRes === r.id
                  ? 'bg-emerald-950/60 border-emerald-500 text-white font-semibold'
                  : 'bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:text-white'
              }`}
            >
              <div className="text-xs font-bold text-white">{r.label}</div>
              <div className="text-[10px] text-neutral-500 font-mono-numbers">{r.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Comparison Preview Card */}
      <div className="bg-neutral-950/80 border border-neutral-800 rounded-xl p-3 flex items-center justify-between text-xs">
        <div>
          <span className="text-neutral-500 block text-[11px]">Current Size ({videoWidth}×{videoHeight}):</span>
          <span className="font-mono-numbers font-bold text-neutral-300">
            {estimatedOriginalMb.toFixed(1)} MB
          </span>
        </div>
        <div className="text-emerald-400 font-bold text-base">➔</div>
        <div>
          <span className="text-neutral-500 block text-[11px]">Estimated Output:</span>
          <span className="font-mono-numbers font-bold text-emerald-400">
            ~{targetMb.toFixed(1)} MB (Save ~{Math.max(0, Math.round((1 - targetMb / estimatedOriginalMb) * 100))}%)
          </span>
        </div>
      </div>

      {calculatedBitrateKbps < 500 && targetRes !== '480p' && (
        <div className="bg-amber-950/40 border border-amber-500/40 rounded-xl p-2.5 text-[11px] text-amber-200 flex items-center justify-between gap-2">
          <span>Low bitrate ({calculatedBitrateKbps} kbps) looks sharper at 480p SD.</span>
          <button
            onClick={() => setTargetRes('480p')}
            className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold shrink-0"
          >
            Switch 480p
          </button>
        </div>
      )}

      {/* Action CTA */}
      <button
        onClick={() => onStartCompress(targetMb, targetRes)}
        className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 transition-all hover:scale-[1.01]"
      >
        <Sparkles className="w-4 h-4" />
        Compress & Optimize Video Now
      </button>
    </div>
  );
};
