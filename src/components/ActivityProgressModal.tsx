import React, { useState } from 'react';
import { ActiveTaskProgress } from '../types/system';
import { exportSplitSegmentsAsZip } from '../utils/multiVideoEngine';
import {
  Download,
  X,
  CheckCircle,
  Loader2,
  FileVideo,
  Archive,
} from 'lucide-react';

interface ActivityProgressModalProps {
  progress: ActiveTaskProgress | null;
  onClose: () => void;
  onCancel: () => void;
}

function formatDuration(sec: number): string {
  if (isNaN(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 10);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms}s`;
}

export const ActivityProgressModal: React.FC<ActivityProgressModalProps> = ({
  progress,
  onClose,
  onCancel,
}) => {
  const [isZipping, setIsZipping] = useState(false);

  if (!progress) return null;

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'N/A';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(2)} MB`;
  };

  const handleDownloadAllZip = async () => {
    if (!progress.outputParts || progress.outputParts.length === 0) return;
    try {
      setIsZipping(true);
      const { url, filename } = await exportSplitSegmentsAsZip(progress.outputParts);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative animate-fadeIn text-neutral-100 max-h-[90vh] overflow-y-auto custom-scrollbar">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-800 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
              {progress.isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
              ) : (
                <CheckCircle className="w-4 h-4 text-emerald-400" />
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-white">{progress.taskTitle}</h3>
              <p className="text-xs text-neutral-400">{progress.currentStepMessage}</p>
            </div>
          </div>
          {!progress.isProcessing && (
            <button
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Live Processing Screen with Big Timer and ETA */}
        {progress.isProcessing ? (
          <div className="flex flex-col items-center py-5 text-center">
            {/* Live Timer Counter */}
            <div className="flex items-center gap-6 mb-6 bg-neutral-950 px-6 py-3 rounded-2xl border border-neutral-800 shadow-inner">
              <div className="flex flex-col items-center">
                <span className="text-[11px] text-neutral-500 uppercase tracking-wider font-semibold">
                  Elapsed Time
                </span>
                <span className="text-xl font-extrabold text-white font-mono-numbers">
                  {formatDuration(progress.elapsedSeconds)}
                </span>
              </div>

              <div className="w-px h-8 bg-neutral-800" />

              <div className="flex flex-col items-center">
                <span className="text-[11px] text-neutral-500 uppercase tracking-wider font-semibold">
                  Estimated Waiting
                </span>
                <span className="text-xl font-extrabold text-indigo-400 font-mono-numbers">
                  ~{progress.etaSeconds}s remaining
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-neutral-950 rounded-full h-4 border border-neutral-800 p-0.5 mb-3 overflow-hidden shadow-inner">
              <div
                style={{ width: `${progress.progress}%` }}
                className="bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 h-full rounded-full transition-all duration-200"
              />
            </div>

            <div className="flex justify-between w-full text-xs font-mono-numbers text-neutral-400 mb-6 px-1">
              <span className="font-bold text-white">{progress.progress}% completed</span>
              {progress.totalFrames ? (
                <span>
                  {progress.currentFrame} / {progress.totalFrames} frames
                </span>
              ) : null}
            </div>

            <button
              onClick={onCancel}
              className="py-2.5 px-6 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold transition-colors"
            >
              Cancel Operation
            </button>
          </div>
        ) : (
          /* Finished Screen */
          <div className="flex flex-col items-center py-3 text-center">
            {/* If Single Output (Merged or Compressed video) */}
            {progress.outputUrl && (
              <div className="w-full flex flex-col gap-3 mb-4">
                <div className="w-full max-h-52 rounded-xl overflow-hidden bg-black border border-neutral-800 shadow-inner">
                  <video
                    src={progress.outputUrl}
                    controls
                    autoPlay
                    loop
                    className="w-full h-full object-contain max-h-52"
                  />
                </div>

                {progress.finalSizeBytes && (
                  <div className="text-xs text-neutral-400 bg-neutral-950 p-2.5 rounded-xl border border-neutral-800 flex items-center justify-around font-mono-numbers">
                    <span>Output File: {formatFileSize(progress.finalSizeBytes)}</span>
                    <span>Elapsed Time: {formatDuration(progress.elapsedSeconds)}</span>
                  </div>
                )}

                <a
                  href={progress.outputUrl}
                  download={progress.outputFilename || 'edited_video.mp4'}
                  className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-indigo-950/50 transition-all hover:scale-[1.01]"
                >
                  <Download className="w-4 h-4" />
                  Download Processed Video ({progress.outputFilename})
                </a>
              </div>
            )}

            {/* If Split Output (Multiple Parts) */}
            {progress.outputParts && progress.outputParts.length > 0 && (
              <div className="w-full flex flex-col gap-2.5 mb-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-neutral-300 uppercase tracking-wide">
                    Ready to Download ({progress.outputParts.length} parts)
                  </span>

                  {progress.outputParts.length > 1 && (
                    <button
                      onClick={handleDownloadAllZip}
                      disabled={isZipping}
                      className="py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shadow transition-colors"
                    >
                      {isZipping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Archive className="w-3.5 h-3.5" />}
                      {isZipping ? 'Zipping...' : 'Download All (.ZIP)'}
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto pr-1 custom-scrollbar">
                  {progress.outputParts.map((part, idx) => (
                    <div
                      key={idx}
                      className="bg-neutral-950 border border-neutral-800 p-2.5 rounded-xl flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileVideo className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span className="text-white font-medium truncate">{part.filename}</span>
                        <span className="text-neutral-500 font-mono-numbers">({part.duration.toFixed(1)}s)</span>
                      </div>

                      <a
                        href={part.url}
                        download={part.filename}
                        className="py-1 px-3 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shrink-0 transition-colors shadow"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Save Part
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={onClose}
              className="py-2.5 px-6 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold transition-colors mt-2"
            >
              Back to Studio Editor
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
