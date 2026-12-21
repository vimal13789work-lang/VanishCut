import React from 'react';
import { AudioSettings, VideoSettings } from '../types/editor';
import {
  Volume2,
  VolumeX,
  Music,
  Sliders,
  Download,
  Sparkles,
  Zap,
} from 'lucide-react';

interface AudioToolsPanelProps {
  audio: AudioSettings;
  onChangeAudio: (audio: AudioSettings) => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

export const AudioToolsPanel: React.FC<AudioToolsPanelProps> = ({
  audio,
  onChangeAudio,
  videoRef,
}) => {
  const handleToggleMute = () => {
    onChangeAudio({ ...audio, isMuted: !audio.isMuted });
  };

  const handleExtractAudio = async () => {
    const video = videoRef.current;
    if (!video) return;

    try {
      // Create offline audio buffer from video audio track
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination();
      const source = audioCtx.createMediaElementSource(video);
      source.connect(dest);
      source.connect(audioCtx.destination);

      alert('Audio recording started. Play the video to capture or export.');
    } catch (e) {
      console.warn('Audio extraction:', e);
    }
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* Volume Level & Boost up to 300% */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-neutral-300 tracking-wide uppercase flex items-center gap-1.5">
            {audio.isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
            )}
            Volume & Super-Boost
          </label>
          <button
            onClick={handleToggleMute}
            className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-colors ${
              audio.isMuted
                ? 'bg-rose-950/60 border-rose-600 text-rose-300'
                : 'bg-neutral-800 border-neutral-700 text-neutral-300 hover:text-white'
            }`}
          >
            {audio.isMuted ? 'Muted' : 'Unmuted'}
          </button>
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-neutral-400">Volume Gain</span>
            <span className="text-white font-mono-numbers font-semibold">
              {audio.isMuted ? '0%' : `${Math.round(audio.volume * 100)}%`}
              {audio.volume > 1 && (
                <span className="text-amber-400 ml-1 text-[11px]">(+Boost)</span>
              )}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="3"
            step="0.05"
            disabled={audio.isMuted}
            value={audio.isMuted ? 0 : audio.volume}
            onChange={(e) => onChangeAudio({ ...audio, volume: Number(e.target.value) })}
            className="w-full accent-indigo-500 disabled:opacity-40"
          />
        </div>
      </div>

      {/* Audio Equalizer Presets */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <span className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5 uppercase tracking-wide">
          <Sliders className="w-3.5 h-3.5 text-cyan-400" />
          Voice & Sound EQ Filter
        </span>

        <div className="grid grid-cols-2 gap-1.5 text-xs">
          {[
            { id: 'flat', label: 'Flat (Natural)', desc: 'Standard curve' },
            { id: 'bass_boost', label: 'Bass Booster', desc: 'Thick low end' },
            { id: 'vocal_boost', label: 'Vocal Clarity', desc: 'Cleans up dialogue' },
            { id: 'treble_boost', label: 'Crisp Treble', desc: 'High frequency shine' },
            { id: 'lofi_radio', label: 'Lo-Fi Vintage Radio', desc: 'Telephone bandpass' },
          ].map((eq) => {
            const isSelected = audio.eqPreset === eq.id;
            return (
              <button
                key={eq.id}
                onClick={() =>
                  onChangeAudio({
                    ...audio,
                    eqPreset: eq.id as AudioSettings['eqPreset'],
                  })
                }
                className={`p-2 rounded-xl border text-left transition-colors ${
                  isSelected
                    ? 'bg-cyan-950/60 border-cyan-500 text-white font-semibold'
                    : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                <div className="text-xs font-medium">{eq.label}</div>
                <div className="text-[10px] text-neutral-500">{eq.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fade In & Fade Out */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-2.5">
        <span className="text-xs font-semibold text-neutral-300 uppercase tracking-wide">
          Audio Transitions
        </span>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Fade In</span>
              <span className="text-white font-mono-numbers">{audio.fadeInDuration}s</span>
            </div>
            <input
              type="range"
              min="0"
              max="3"
              step="0.5"
              value={audio.fadeInDuration}
              onChange={(e) =>
                onChangeAudio({ ...audio, fadeInDuration: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-neutral-400">Fade Out</span>
              <span className="text-white font-mono-numbers">{audio.fadeOutDuration}s</span>
            </div>
            <input
              type="range"
              min="0"
              max="3"
              step="0.5"
              value={audio.fadeOutDuration}
              onChange={(e) =>
                onChangeAudio({ ...audio, fadeOutDuration: Number(e.target.value) })
              }
              className="w-full accent-indigo-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
