import React, { useEffect, useState } from 'react';
import { SystemSpecs, UserSystemOverride } from '../types/system';
import { runCanvasBenchmark } from '../utils/systemDiagnostics';
import { getStorageEstimateMb } from '../utils/projectPersistence';
import {
  Cpu,
  HardDrive,
  Monitor,
  Zap,
  Gauge,
  CheckCircle,
  X,
  Sliders,
  Sparkles,
  RefreshCw,
} from 'lucide-react';

interface SystemSpecsModalProps {
  isOpen: boolean;
  onClose: () => void;
  specs: SystemSpecs | null;
  onUpdateSpecs: (specs: SystemSpecs) => void;
  userOverride: UserSystemOverride;
  onUpdateOverride: (override: UserSystemOverride) => void;
}

export const SystemSpecsModal: React.FC<SystemSpecsModalProps> = ({
  isOpen,
  onClose,
  specs,
  onUpdateSpecs,
  userOverride,
  onUpdateOverride,
}) => {
  const [isRunningBench, setIsRunningBench] = useState(false);
  const [idbStorage, setIdbStorage] = useState<{ usedMb: number; quotaMb: number } | null>(null);

  useEffect(() => {
    if (isOpen) {
      getStorageEstimateMb().then(setIdbStorage).catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen || !specs) return null;

  const handleRunBench = async () => {
    setIsRunningBench(true);
    try {
      const fps = await runCanvasBenchmark();
      onUpdateSpecs({
        ...specs,
        benchmarkFps: fps,
      });
    } finally {
      setIsRunningBench(false);
    }
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'ultra':
        return 'text-fuchsia-400 bg-fuchsia-950/60 border-fuchsia-800/80';
      case 'high':
        return 'text-cyan-400 bg-cyan-950/60 border-cyan-800/80';
      case 'mid':
        return 'text-indigo-400 bg-indigo-950/60 border-indigo-800/80';
      default:
        return 'text-amber-400 bg-amber-950/60 border-amber-800/80';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl relative animate-fadeIn text-neutral-100 max-h-[90vh] overflow-y-auto custom-scrollbar">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-800 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-600/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">System Configuration & Capabilities</h3>
              <p className="text-xs text-neutral-400">
                Offline browser hardware diagnostics & suggested video tasks
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hardware Specs Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
          <div className="bg-neutral-950 border border-neutral-800/80 p-3 rounded-xl flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-xs text-neutral-400">
              <Cpu className="w-3.5 h-3.5 text-indigo-400" />
              <span>CPU Cores</span>
            </div>
            <span className="text-base font-bold text-white font-mono-numbers">
              {specs.cpuCores} Threads
            </span>
          </div>

          <div className="bg-neutral-950 border border-neutral-800/80 p-3 rounded-xl flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-xs text-neutral-400">
              <HardDrive className="w-3.5 h-3.5 text-cyan-400" />
              <span>RAM Memory</span>
            </div>
            <span className="text-base font-bold text-white font-mono-numbers">
              ~{specs.ramGb} GB RAM
            </span>
          </div>

          <div className="bg-neutral-950 border border-neutral-800/80 p-3 rounded-xl flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-xs text-neutral-400">
              <Gauge className="w-3.5 h-3.5 text-emerald-400" />
              <span>Canvas Speed</span>
            </div>
            <span className="text-base font-bold text-emerald-400 font-mono-numbers">
              {specs.benchmarkFps} FPS
            </span>
          </div>

          <div className="bg-neutral-950 border border-neutral-800/80 p-3 rounded-xl flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-xs text-neutral-400">
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
              <span>System Tier</span>
            </div>
            <span className={`text-xs font-bold uppercase px-2 py-0.5 rounded border inline-block w-fit ${getTierColor(specs.tier)}`}>
              {specs.tier} Studio
            </span>
          </div>
        </div>

        {/* GPU & Offline Storage Quota Details */}
        <div className="bg-neutral-950/70 border border-neutral-800 p-3 rounded-xl mb-4 text-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-neutral-300 flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5 text-indigo-400" />
              Graphics & Offline Storage
            </span>
            <button
              onClick={handleRunBench}
              disabled={isRunningBench}
              className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isRunningBench ? 'animate-spin' : ''}`} />
              Run 1-Click Speed Test
            </button>
          </div>
          <p className="text-neutral-400 truncate">{specs.gpuRenderer}</p>
          {idbStorage && (
            <div className="flex items-center justify-between pt-1.5 border-t border-neutral-800/70 text-[11px] font-mono-numbers">
              <span className="text-neutral-400">IndexedDB Offline Draft Quota</span>
              <span className="text-emerald-400 font-semibold">
                {idbStorage.usedMb} MB used / {idbStorage.quotaMb} MB available
              </span>
            </div>
          )}
        </div>

        {/* Codec Support Badges */}
        <div className="bg-neutral-950/70 border border-neutral-800 p-3 rounded-xl mb-4">
          <span className="text-xs font-semibold text-neutral-300 block mb-2 uppercase tracking-wide">
            Hardware Accelerated Codecs Detected
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
            <div className="flex items-center gap-1.5 p-1.5 rounded bg-neutral-900 border border-neutral-800">
              <CheckCircle className={`w-3.5 h-3.5 ${specs.codecs.mp4Avc ? 'text-emerald-400' : 'text-neutral-500'}`} />
              <span>MP4 (H.264)</span>
            </div>
            <div className="flex items-center gap-1.5 p-1.5 rounded bg-neutral-900 border border-neutral-800">
              <CheckCircle className={`w-3.5 h-3.5 ${specs.codecs.webmVp9 ? 'text-emerald-400' : 'text-neutral-500'}`} />
              <span>WebM (VP9)</span>
            </div>
            <div className="flex items-center gap-1.5 p-1.5 rounded bg-neutral-900 border border-neutral-800">
              <CheckCircle className={`w-3.5 h-3.5 ${specs.codecs.opusAudio ? 'text-emerald-400' : 'text-neutral-500'}`} />
              <span>Opus Audio</span>
            </div>
            <div className="flex items-center gap-1.5 p-1.5 rounded bg-neutral-900 border border-neutral-800">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>Canvas 60fps</span>
            </div>
          </div>
        </div>

        {/* Suggestions Box */}
        <div className="bg-gradient-to-r from-indigo-950/60 to-cyan-950/60 border border-indigo-500/30 rounded-xl p-3.5 mb-4">
          <span className="text-xs font-bold text-indigo-300 block mb-1.5 uppercase tracking-wide flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            Intelligent Studio Suggestions For This System
          </span>
          <ul className="flex flex-col gap-1.5 text-xs text-neutral-300">
            {specs.suggestions.map((s, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-indigo-400 font-bold">·</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* User Configuration Overrides */}
        <div className="bg-neutral-950/80 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3 text-xs mb-5">
          <span className="font-semibold text-neutral-300 uppercase tracking-wide flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-neutral-400" />
            Performance & Memory Preferences
          </span>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-neutral-400 block mb-1">Target Export Resolution</label>
              <select
                value={specs.recommendedResolution}
                onChange={(e) =>
                  onUpdateSpecs({
                    ...specs,
                    recommendedResolution: e.target.value as SystemSpecs['recommendedResolution'],
                  })
                }
                className="w-full bg-neutral-900 border border-neutral-800 rounded px-2.5 py-1.5 text-white"
              >
                <option value="720p">720p HD (Fast & Safe)</option>
                <option value="1080p">1080p Full HD (Recommended)</option>
                <option value="4k">4K Ultra HD (High-End Only)</option>
              </select>
            </div>

            <div>
              <label className="text-neutral-400 block mb-1">Preferred Codec</label>
              <select
                value={userOverride.preferredCodec || (specs.codecs.mp4Avc ? 'mp4' : 'webm')}
                onChange={(e) =>
                  onUpdateOverride({
                    ...userOverride,
                    preferredCodec: e.target.value as 'mp4' | 'webm',
                  })
                }
                className="w-full bg-neutral-900 border border-neutral-800 rounded px-2.5 py-1.5 text-white"
              >
                <option value="mp4">MP4 (Best Compatibility)</option>
                <option value="webm">WebM (Higher Compression)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Modal Close CTA */}
        <button
          onClick={onClose}
          className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold text-xs text-white transition-all shadow-md shadow-indigo-950/50"
        >
          Apply Configuration & Return to Studio
        </button>
      </div>
    </div>
  );
};
