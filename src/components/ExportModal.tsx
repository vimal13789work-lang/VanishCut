import React, { useState } from 'react';
import { ExportConfig, ExportProgress } from '../types/editor';
import {
  Download,
  X,
  CheckCircle,
  AlertCircle,
  Loader2,
  Film,
  Sparkles,
  VolumeX,
  Camera,
  Smartphone,
  Monitor,
  Flame,
} from 'lucide-react';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: ExportConfig;
  onChangeConfig: (config: ExportConfig) => void;
  onStartExport: () => void;
  onCancelExport: () => void;
  progress: ExportProgress;
  onCaptureSnapshot?: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  config,
  onChangeConfig,
  onStartExport,
  onCancelExport,
  progress,
  onCaptureSnapshot,
}) => {
  if (!isOpen) return null;

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'N/A';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(2)} MB`;
  };

  const handleApplyProfile = (profile: ExportConfig['profile']) => {
    if (profile === 'tiktok_reels') {
      onChangeConfig({
        ...config,
        profile: 'tiktok_reels',
        format: 'mp4',
        fps: 60,
        quality: 'high',
      });
    } else if (profile === 'youtube_landscape') {
      onChangeConfig({
        ...config,
        profile: 'youtube_landscape',
        format: 'mp4',
        fps: 30,
        quality: 'high',
      });
    } else if (profile === 'youtube_shorts') {
      onChangeConfig({
        ...config,
        profile: 'youtube_shorts',
        format: 'mp4',
        fps: 60,
        quality: 'high',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative animate-fadeIn text-neutral-100">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-800 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
              <Film className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Export Clean Video & Media</h3>
              <p className="text-xs text-neutral-400">
                Client-side browser rendering with watermarks erased
              </p>
            </div>
          </div>
          {!progress.isExporting && (
            <button
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Export In Progress Screen */}
        {progress.isExporting ? (
          <div className="flex flex-col items-center py-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/30 flex items-center justify-center mb-4">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            </div>

            <h4 className="text-base font-bold text-white mb-1">
              Rendering Clean Video...
            </h4>
            <p className="text-xs text-neutral-400 mb-6">
              Processing patches, overlays, color grade and audio synchronization in browser.
            </p>

            {/* Progress Bar */}
            <div className="w-full bg-neutral-950 rounded-full h-3.5 border border-neutral-800 p-0.5 mb-3 overflow-hidden">
              <div
                style={{ width: `${progress.progress}%` }}
                className="bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 h-full rounded-full transition-all duration-200"
              />
            </div>

            <div className="flex justify-between w-full text-xs font-mono-numbers text-neutral-400 mb-6 px-1">
              <span>{progress.progress}% complete</span>
              <span>
                {progress.currentFrame} / {progress.totalFrames} frames
              </span>
              <span>ETA: ~{progress.etaSeconds}s</span>
            </div>

            <button
              onClick={onCancelExport}
              className="py-2 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium transition-colors"
            >
              Cancel Rendering
            </button>
          </div>
        ) : progress.downloadUrl ? (
          /* Export Completed Screen */
          <div className="flex flex-col items-center py-4 text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mb-4">
              <CheckCircle className="w-8 h-8 text-emerald-400" />
            </div>

            <h4 className="text-base font-bold text-white mb-1">
              Export Complete & Verified!
            </h4>
            <p className="text-xs text-neutral-400 mb-4">
              File size: {formatFileSize(progress.fileSizeBytes)}
            </p>

            {/* Preview player */}
            <div className="w-full max-h-48 rounded-xl overflow-hidden bg-black border border-neutral-800 mb-5 shadow-inner">
              <video
                src={progress.downloadUrl}
                controls
                autoPlay
                loop
                className="w-full h-full object-contain max-h-48"
              />
            </div>

            <div className="flex items-center gap-3 w-full">
              <a
                href={progress.downloadUrl}
                download={progress.downloadFilename || 'edited_video.mp4'}
                className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-950/50 transition-all hover:scale-[1.02]"
              >
                <Download className="w-4 h-4" />
                Download Video ({progress.downloadFilename})
              </a>
              <button
                onClick={onClose}
                className="py-3 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-sm font-medium transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          /* Configuration Screen */
          <div className="flex flex-col gap-3.5 text-sm">
            {progress.error && (
              <div className="bg-rose-950/40 border border-rose-800 p-3 rounded-xl flex items-center gap-2 text-rose-300 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{progress.error}</span>
              </div>
            )}

            {/* Quick Presets (TikTok 9:16 vs YouTube 16:9) */}
            <div>
              <label className="text-xs font-semibold text-neutral-300 block mb-1.5 uppercase tracking-wide">
                Target Platform Presets
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleApplyProfile('tiktok_reels')}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
                    config.profile === 'tiktok_reels'
                      ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold shadow'
                      : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 text-pink-400" />
                  <span>TikTok / Reels (1080×1920)</span>
                </button>

                <button
                  onClick={() => handleApplyProfile('youtube_landscape')}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
                    config.profile === 'youtube_landscape'
                      ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold shadow'
                      : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5 text-cyan-400" />
                  <span>YouTube / Cinema (1920×1080)</span>
                </button>
              </div>
            </div>

            {/* Format Selector: MP4, WebM, GIF */}
            <div>
              <label className="text-xs font-semibold text-neutral-300 block mb-1.5 uppercase tracking-wide">
                Export Format
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'mp4', label: 'MP4 Video' },
                  { id: 'webm', label: 'WebM Video' },
                  { id: 'gif', label: 'Animated GIF' },
                ].map((fmt) => (
                  <button
                    key={fmt.id}
                    onClick={() =>
                      onChangeConfig({ ...config, format: fmt.id as ExportConfig['format'] })
                    }
                    className={`py-2 px-2 text-center rounded-xl border text-xs font-semibold transition-all ${
                      config.format === fmt.id
                        ? 'bg-indigo-600 border-indigo-500 text-white shadow'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Resolution Selector */}
            {config.format !== 'gif' && (
              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1.5 uppercase tracking-wide">
                  Resolution
                </label>
                <div className="grid grid-cols-5 gap-1">
                  {(['original', '4k', '2k', '1080p', '720p'] as const).map((res) => (
                    <button
                      key={res}
                      onClick={() => onChangeConfig({ ...config, resolution: res, profile: 'custom' })}
                      className={`py-1.5 text-center rounded-lg border text-xs font-mono-numbers uppercase transition-all ${
                        config.resolution === res
                          ? 'bg-neutral-800 border-indigo-500 text-white font-bold'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Frame Rate & Bitrate */}
            {config.format !== 'gif' && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-neutral-400 block mb-1">FPS Frame Rate</label>
                  <div className="grid grid-cols-3 gap-1">
                    {([24, 30, 60] as const).map((fps) => (
                      <button
                        key={fps}
                        onClick={() => onChangeConfig({ ...config, fps })}
                        className={`py-1 rounded font-mono-numbers transition-colors ${
                          config.fps === fps
                            ? 'bg-indigo-600 text-white font-bold'
                            : 'bg-neutral-950 text-neutral-400 border border-neutral-800'
                        }`}
                      >
                        {fps}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-neutral-400 block mb-1">Quality Bitrate</label>
                  <select
                    value={config.quality}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        quality: e.target.value as ExportConfig['quality'],
                      })
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-white"
                  >
                    <option value="ultra">Ultra (14 Mbps)</option>
                    <option value="high">High (8 Mbps)</option>
                    <option value="medium">Medium (4.5 Mbps)</option>
                    <option value="low">Lite (2 Mbps)</option>
                  </select>
                </div>
              </div>
            )}

            {/* Instant Snapshot Utility */}
            {onCaptureSnapshot && (
              <div className="bg-neutral-950 border border-neutral-800 p-2.5 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-neutral-300">
                  <Camera className="w-4 h-4 text-emerald-400" />
                  <span>Download Clean Frame Snapshot (PNG)</span>
                </div>
                <button
                  onClick={onCaptureSnapshot}
                  className="py-1 px-3 bg-neutral-800 hover:bg-neutral-700 text-emerald-300 text-xs font-semibold rounded-lg transition-colors"
                >
                  Save PNG
                </button>
              </div>
            )}

            {/* Action CTAs */}
            <div className="flex items-center gap-3 pt-3 border-t border-neutral-800 mt-1">
              <button
                onClick={onStartExport}
                className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-950/50 transition-all"
              >
                <Sparkles className="w-4 h-4" />
                Start Rendering Export
              </button>
              <button
                onClick={onClose}
                className="py-3 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-sm font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
