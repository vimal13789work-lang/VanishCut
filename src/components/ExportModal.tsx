import React, { useState } from 'react';
import { AspectRatioOption, ExportConfig, ExportProgress, SubtitleCue, TimelineMarker } from '../types/editor';
import {
  buildExportPreflightWarnings,
  generateCreatorSidecarText,
} from '../utils/autoUxEngine';
import { formatMarkersToChapters } from '../utils/projectPersistence';
import {
  Download,
  X,
  CheckCircle,
  AlertCircle,
  Loader2,
  Film,
  Sparkles,
  Camera,
  Smartphone,
  Monitor,
  Share2,
  Copy,
  Check,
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
  clipDuration?: number;
  markers?: TimelineMarker[];
  aspectRatio?: AspectRatioOption;
  subtitles?: SubtitleCue[];
  projectName?: string;
  activeZoneCount?: number;
  volumeGain?: number;
  audioMuted?: boolean;
  wakeLockActive?: boolean;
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
  clipDuration = 10,
  markers = [],
  aspectRatio = '16:9',
  subtitles = [],
  projectName = 'Studio Master',
  activeZoneCount = 0,
  volumeGain = 1,
  audioMuted = false,
  wakeLockActive = false,
}) => {
  const [copiedChapters, setCopiedChapters] = useState(false);

  if (!isOpen) return null;

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'N/A';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(2)} MB`;
  };

  const estimatedMb = (() => {
    if (config.format === 'gif') return Math.max(0.4, (clipDuration * (config.gifFps || 12) * 0.04)).toFixed(1);
    const kbps =
      config.quality === 'ultra' ? 14000 : config.quality === 'high' ? 8000 : config.quality === 'medium' ? 4500 : 2000;
    return Math.max(0.3, ((kbps + 128) * clipDuration) / 8192).toFixed(1);
  })();

  const handleApplyProfile = (profile: ExportConfig['profile']) => {
    if (profile === 'tiktok_reels' || profile === 'youtube_shorts') {
      onChangeConfig({ ...config, profile, format: 'mp4', fps: 60, quality: 'high' });
    } else if (profile === 'youtube_landscape') {
      onChangeConfig({ ...config, profile: 'youtube_landscape', format: 'mp4', fps: 30, quality: 'high' });
    }
  };

  const handleCopyChapters = () => {
    const txt = formatMarkersToChapters(markers);
    navigator.clipboard?.writeText(txt).then(() => {
      setCopiedChapters(true);
      setTimeout(() => setCopiedChapters(false), 1800);
    });
  };

  const handleNativeShare = async () => {
    if (!progress.downloadUrl || !navigator.share) return;
    try {
      const resp = await fetch(progress.downloadUrl);
      const blob = await resp.blob();
      const file = new File([blob], progress.downloadFilename || 'vanishcut_export.webm', { type: blob.type });
      await navigator.share({ title: 'VanishCut Pro Render', files: [file] });
    } catch {}
  };

  const isGifOutput = progress.downloadFilename?.toLowerCase().endsWith('.gif');

  const preflightWarnings = buildExportPreflightWarnings(
    {
      volume: volumeGain,
      isMuted: audioMuted,
      fadeInDuration: 0,
      fadeOutDuration: 0,
      eqPreset: 'flat',
      bgMusicType: 'none',
      bgMusicVolume: 0,
    },
    activeZoneCount > 0 ? [] : [],
    clipDuration,
    config,
    {
      enabled: aspectRatio !== 'original',
      aspectRatio,
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    }
  );

  const handleDownloadSidecar = () => {
    const content = generateCreatorSidecarText({
      projectName,
      subtitles,
      markers,
    });
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName.replace(/[^a-zA-Z0-9_-]+/g, '_')}_upload_notes.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative text-neutral-100 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-neutral-800 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
              <Film className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Export Clean Video & GIF</h3>
              <p className="text-xs text-neutral-400">100% offline browser rendering engine</p>
            </div>
          </div>
          {!progress.isExporting && (
            <button onClick={onClose} className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {progress.isExporting ? (
          <div className="flex flex-col items-center py-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/30 flex items-center justify-center mb-4">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            </div>
            <h4 className="text-base font-bold text-white mb-1">
              {config.format === 'gif' ? 'Encoding 256-Color Animated GIF...' : 'Rendering Clean Video...'}
            </h4>
            <p className="text-xs text-neutral-400 mb-6">
              Compositing watermark patches, PiP layers, FX & multi-track audio locally.
            </p>

            <div className="w-full bg-neutral-950 rounded-full h-3.5 border border-neutral-800 p-0.5 mb-3 overflow-hidden">
              <div
                style={{ width: `${progress.progress}%` }}
                className="bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 h-full rounded-full transition-all duration-200"
              />
            </div>

            <div className="flex justify-between w-full text-xs font-mono-numbers text-neutral-400 mb-3 px-1">
              <span>{progress.progress}%</span>
              <span>{progress.currentFrame} / {progress.totalFrames} frames</span>
              <span>ETA ~{progress.etaSeconds}s</span>
            </div>

            {wakeLockActive && (
              <p className="text-[11px] text-emerald-300 mb-4">Screen Wake Lock active during export</p>
            )}

            <button
              onClick={onCancelExport}
              className="py-2 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium"
            >
              Cancel Rendering
            </button>
          </div>
        ) : progress.downloadUrl ? (
          <div className="flex flex-col items-center py-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mb-3">
              <CheckCircle className="w-7 h-7 text-emerald-400" />
            </div>
            <h4 className="text-base font-bold text-white mb-1">Export Complete!</h4>
            <p className="text-xs text-neutral-400 mb-4">Final size: {formatFileSize(progress.fileSizeBytes)}</p>

            <div className="w-full max-h-48 rounded-xl overflow-hidden bg-black border border-neutral-800 mb-4 shadow-inner flex items-center justify-center">
              {isGifOutput ? (
                <img src={progress.downloadUrl} alt="Animated GIF Preview" className="max-h-48 object-contain" />
              ) : (
                <video src={progress.downloadUrl} controls autoPlay loop className="w-full h-full object-contain max-h-48" />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full">
              <a
                href={progress.downloadUrl}
                download={progress.downloadFilename || 'edited_video.mp4'}
                className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg"
              >
                <Download className="w-4 h-4" />
                Download ({progress.downloadFilename})
              </a>

              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <button
                  onClick={handleNativeShare}
                  className="py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-cyan-300 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Share2 className="w-4 h-4" />
                  Share
                </button>
              )}

              <button
                onClick={handleDownloadSidecar}
                className="py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-emerald-300 text-xs font-semibold"
              >
                Save .txt Notes
              </button>

              <button
                onClick={onClose}
                className="py-2.5 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-medium"
              >
                Done
              </button>
            </div>

            <div className="w-full mt-3 pt-2.5 border-t border-neutral-800 flex items-center justify-between gap-2 text-[11px]">
              <button
                onClick={() => {
                  onChangeConfig({ ...config, format: 'mp4', targetSizeMb: 8, quality: 'medium' });
                }}
                className="flex-1 py-1.5 px-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-300"
              >
                Re-config Under 8 MB
              </button>
              <button
                onClick={() => {
                  onChangeConfig({ ...config, format: 'gif' });
                }}
                className="flex-1 py-1.5 px-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-300"
              >
                Switch to GIF Loop
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5 text-sm">
            {progress.error && (
              <div className="bg-rose-950/40 border border-rose-800 p-3 rounded-xl flex items-center gap-2 text-rose-300 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{progress.error}</span>
              </div>
            )}

            {preflightWarnings.length > 0 && (
              <div className="bg-amber-950/30 border border-amber-800/60 p-2.5 rounded-xl text-[11px] text-amber-200 space-y-1">
                {preflightWarnings.map((w, idx) => (
                  <div key={`pw_${idx}`}>{w.message}</div>
                ))}
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-neutral-300 block mb-1.5 uppercase tracking-wide">
                Target Platform Presets
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleApplyProfile('tiktok_reels')}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                    config.profile === 'tiktok_reels' ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold' : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5 text-pink-400" />
                  <span>TikTok / Reels (9:16)</span>
                </button>

                <button
                  onClick={() => handleApplyProfile('youtube_landscape')}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                    config.profile === 'youtube_landscape' ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold' : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5 text-cyan-400" />
                  <span>YouTube 1080p (16:9)</span>
                </button>
              </div>
            </div>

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
                    onClick={() => onChangeConfig({ ...config, format: fmt.id as ExportConfig['format'] })}
                    className={`py-2 px-2 text-center rounded-xl border text-xs font-semibold ${
                      config.format === fmt.id ? 'bg-indigo-600 border-indigo-500 text-white shadow' : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            {config.format !== 'gif' ? (
              <>
                <div>
                  <label className="text-xs font-semibold text-neutral-300 block mb-1.5 uppercase tracking-wide">
                    Resolution
                  </label>
                  <div className="grid grid-cols-5 gap-1">
                    {(['original', '4k', '2k', '1080p', '720p'] as const).map((res) => (
                      <button
                        key={res}
                        onClick={() => onChangeConfig({ ...config, resolution: res, profile: 'custom' })}
                        className={`py-1.5 text-center rounded-lg border text-xs font-mono-numbers uppercase ${
                          config.resolution === res ? 'bg-neutral-800 border-indigo-500 text-white font-bold' : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                        }`}
                      >
                        {res}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-neutral-400 block mb-1">FPS Frame Rate</label>
                    <div className="grid grid-cols-3 gap-1">
                      {([24, 30, 60] as const).map((fps) => (
                        <button
                          key={fps}
                          onClick={() => onChangeConfig({ ...config, fps })}
                          className={`py-1 rounded font-mono-numbers ${
                            config.fps === fps ? 'bg-indigo-600 text-white font-bold' : 'bg-neutral-950 text-neutral-400 border border-neutral-800'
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
                      onChange={(e) => onChangeConfig({ ...config, quality: e.target.value as ExportConfig['quality'] })}
                      className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-white"
                    >
                      <option value="ultra">Ultra (14 Mbps)</option>
                      <option value="high">High (8 Mbps)</option>
                      <option value="medium">Medium (4.5 Mbps)</option>
                      <option value="low">Lite (2 Mbps)</option>
                    </select>
                  </div>
                </div>
              </>
            ) : (
              <div>
                <label className="text-xs font-semibold text-neutral-300 block mb-1.5">GIF Frame Rate</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([10, 15, 20] as const).map((gFps) => (
                    <button
                      key={gFps}
                      onClick={() => onChangeConfig({ ...config, gifFps: gFps })}
                      className={`py-1.5 rounded-lg text-xs font-mono border ${
                        config.gifFps === gFps ? 'bg-indigo-600 border-indigo-400 text-white font-bold' : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                      }`}
                    >
                      {gFps} FPS
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Mute Audio & Size Estimate */}
            <div className="flex items-center justify-between text-xs bg-neutral-950 border border-neutral-800 p-2.5 rounded-xl">
              <label className="flex items-center gap-2 cursor-pointer text-neutral-300">
                <input
                  type="checkbox"
                  checked={config.removeAudio}
                  onChange={(e) => onChangeConfig({ ...config, removeAudio: e.target.checked })}
                  className="w-4 h-4 accent-indigo-500"
                />
                <span>Strip / Mute Audio Track</span>
              </label>
              <span className="font-mono text-cyan-300 font-semibold">Est. ~{estimatedMb} MB</span>
            </div>

            {/* Extra Utilities: Snapshot + YouTube Chapters */}
            <div className="flex items-center gap-2">
              {onCaptureSnapshot && (
                <button
                  onClick={onCaptureSnapshot}
                  className="flex-1 py-2 px-3 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-emerald-300 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Save PNG Frame
                </button>
              )}

              {markers.length > 0 && (
                <button
                  onClick={handleCopyChapters}
                  className="flex-1 py-2 px-3 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-amber-300 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                >
                  {copiedChapters ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedChapters ? 'Copied Chapters!' : 'Copy YT Chapters'}
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 pt-3 border-t border-neutral-800 mt-1">
              <button
                onClick={onStartExport}
                className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg"
              >
                <Sparkles className="w-4 h-4" />
                Start Rendering Export
              </button>
              <button
                onClick={onClose}
                className="py-3 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-sm font-medium"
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
