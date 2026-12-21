import React from 'react';
import { VideoSettings } from '../types/editor';
import {
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Volume2,
  VolumeX,
  Gauge,
  Film,
} from 'lucide-react';

interface SpeedAudioPanelProps {
  settings: VideoSettings;
  onChangeSettings: (settings: VideoSettings) => void;
}

const SPEEDS = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

export const SpeedAudioPanel: React.FC<SpeedAudioPanelProps> = ({
  settings,
  onChangeSettings,
}) => {
  const handleRotate = () => {
    const nextRotation = ((settings.rotation + 90) % 360) as 0 | 90 | 180 | 270;
    onChangeSettings({ ...settings, rotation: nextRotation });
  };

  const handleToggleFlipH = () => {
    onChangeSettings({ ...settings, flipHorizontal: !settings.flipHorizontal });
  };

  const handleToggleFlipV = () => {
    onChangeSettings({ ...settings, flipVertical: !settings.flipVertical });
  };

  const handleToggleMute = () => {
    onChangeSettings({ ...settings, isMuted: !settings.isMuted });
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* Playback Speed */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-2.5">
        <label className="text-xs font-semibold text-neutral-300 tracking-wide uppercase flex items-center gap-1.5">
          <Gauge className="w-3.5 h-3.5 text-indigo-400" />
          Video Speed
        </label>
        <div className="grid grid-cols-4 gap-1.5">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => onChangeSettings({ ...settings, playbackRate: s })}
              className={`py-1.5 px-2 rounded-lg text-xs font-mono-numbers transition-colors ${
                settings.playbackRate === s
                  ? 'bg-indigo-600 text-white font-bold'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {/* Transform & Rotation */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-2.5">
        <label className="text-xs font-semibold text-neutral-300 tracking-wide uppercase flex items-center gap-1.5">
          <Film className="w-3.5 h-3.5 text-indigo-400" />
          Transform & Orientation
        </label>

        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={handleRotate}
            className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 rounded-lg text-neutral-300 hover:text-white transition-colors"
          >
            <RotateCw className="w-4 h-4 text-indigo-400" />
            <span className="text-xs">Rotate ({settings.rotation}°)</span>
          </button>

          <button
            onClick={handleToggleFlipH}
            className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs transition-colors border ${
              settings.flipHorizontal
                ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold'
                : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:text-white'
            }`}
          >
            <FlipHorizontal className="w-4 h-4 text-cyan-400" />
            <span>Flip Horiz</span>
          </button>

          <button
            onClick={handleToggleFlipV}
            className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs transition-colors border ${
              settings.flipVertical
                ? 'bg-indigo-950/60 border-indigo-500 text-white font-semibold'
                : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:text-white'
            }`}
          >
            <FlipVertical className="w-4 h-4 text-pink-400" />
            <span>Flip Vert</span>
          </button>
        </div>
      </div>

      {/* Audio Controls */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-neutral-300 tracking-wide uppercase flex items-center gap-1.5">
            {settings.isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
            )}
            Audio Track
          </label>
          <button
            onClick={handleToggleMute}
            className={`text-xs px-2 py-0.5 rounded border transition-colors ${
              settings.isMuted
                ? 'bg-rose-950/60 border-rose-600 text-rose-300'
                : 'bg-neutral-800 border-neutral-700 text-neutral-300 hover:text-white'
            }`}
          >
            {settings.isMuted ? 'Muted' : 'Unmuted'}
          </button>
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-neutral-400">Volume</span>
            <span className="text-neutral-200 font-mono-numbers">
              {settings.isMuted ? '0%' : `${Math.round(settings.volume * 100)}%`}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            disabled={settings.isMuted}
            value={settings.isMuted ? 0 : settings.volume}
            onChange={(e) =>
              onChangeSettings({ ...settings, volume: Number(e.target.value) })
            }
            className="w-full accent-indigo-500 disabled:opacity-40"
          />
        </div>
      </div>
    </div>
  );
};
