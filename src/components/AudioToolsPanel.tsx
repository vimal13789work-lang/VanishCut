import React, { useRef, useState } from 'react';
import { AudioLayerItem, AudioSettings } from '../types/editor';
import { applyNormalizedGainToTargetLufs } from '../utils/advancedVideoAlgorithms';
import { buildSilenceSpeedRampSegments } from '../utils/autoUxEngine';
import { multiTrackAudio } from '../utils/audioLayerEngine';
import {
  Volume2,
  VolumeX,
  Sliders,
  Mic,
  Square,
  Zap,
  Waves,
  Download,
  Gauge,
} from 'lucide-react';

interface AudioToolsPanelProps {
  audio: AudioSettings;
  onChangeAudio: (audio: AudioSettings) => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  videoUrl?: string | null;
  currentTime?: number;
  duration?: number;
  onAddAudioLayer?: (layer: AudioLayerItem) => void;
  onApplySilenceSpeedRamp?: (curve: Array<{ time: number; rate: number }>) => void;
  onSeek?: (t: number) => void;
}

const SFX_BANK: Array<{ id: 'whoosh' | 'pop' | 'ding' | 'bass_drop' | 'glitch'; label: string; presetKey: AudioLayerItem['presetMusic'] }> = [
  { id: 'whoosh', label: 'Whoosh', presetKey: 'sfx_whoosh' },
  { id: 'pop', label: 'Pop', presetKey: 'sfx_pop' },
  { id: 'ding', label: 'Ding', presetKey: 'sfx_ding' },
  { id: 'bass_drop', label: 'Bass Drop', presetKey: 'sfx_bass_drop' },
  { id: 'glitch', label: 'Glitch', presetKey: 'sfx_glitch' },
];

export const AudioToolsPanel: React.FC<AudioToolsPanelProps> = ({
  audio,
  onChangeAudio,
  videoRef,
  videoUrl,
  currentTime = 0,
  duration = 10,
  onAddAudioLayer,
  onApplySilenceSpeedRamp,
  onSeek,
}) => {
  const [isRecordingVO, setIsRecordingVO] = useState(false);
  const [voStatus, setVoStatus] = useState<string | null>(null);
  const [silentRanges, setSilentRanges] = useState<Array<{ start: number; end: number }>>([]);
  const [beatTimes, setBeatTimes] = useState<number[]>([]);
  const [detectedLufs, setDetectedLufs] = useState<number | null>(null);
  const [detectedBpm, setDetectedBpm] = useState<number | null>(null);
  const [analyzingSilence, setAnalyzingSilence] = useState(false);
  const [isExtractingAudio, setIsExtractingAudio] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const handleToggleMute = () => {
    onChangeAudio({ ...audio, isMuted: !audio.isMuted });
  };

  const handleStartVoiceover = async () => {
    if (isRecordingVO) {
      mediaRecorderRef.current?.stop();
      setIsRecordingVO(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const recStartTime = currentTime;

      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        if (onAddAudioLayer) {
          onAddAudioLayer({
            id: `vo_${Date.now()}`,
            name: `Voiceover (${recStartTime.toFixed(1)}s)`,
            type: 'voiceover',
            url,
            startTime: recStartTime,
            endTime: Math.min(duration, recStartTime + 5),
            volume: 1.2,
            isMuted: false,
            isSolo: false,
            fadeIn: 0.1,
            fadeOut: 0.2,
            loop: false,
            isActive: true,
          });
        }
        setVoStatus('Voiceover added to Audio Layers track!');
        setTimeout(() => setVoStatus(null), 2500);
      };

      mediaRecorderRef.current = rec;
      rec.start();
      setIsRecordingVO(true);
      setVoStatus('Recording mic... Click Stop when finished.');
    } catch {
      setVoStatus('Microphone permission denied or unavailable.');
      setTimeout(() => setVoStatus(null), 2500);
    }
  };

  const handleDetectSilence = async () => {
    if (!videoUrl) return;
    setAnalyzingSilence(true);
    const { silentRanges: detected, beatTimes: beats, estimatedLufs, estimatedBpm } =
      await multiTrackAudio.extractWaveformAndBeats(videoUrl, 60);
    setSilentRanges(detected);
    setBeatTimes(beats);
    setDetectedLufs(estimatedLufs);
    setDetectedBpm(estimatedBpm);
    setAnalyzingSilence(false);
  };

  const handleNormalizeLufs = () => {
    const baseLufs = detectedLufs ?? -20;
    const { gainLinear, gainDb } = applyNormalizedGainToTargetLufs(baseLufs, -14);
    onChangeAudio({
      ...audio,
      volume: Math.min(3, gainLinear),
      truePeakLimiter: true,
      compressorEnabled: true,
    });
    setVoStatus(`Normalized to -14 LUFS (${gainDb >= 0 ? '+' : ''}${gainDb} dB, -1 dBTP limiter active)`);
    setTimeout(() => setVoStatus(null), 2600);
  };

  const handleExtractAudioFile = async () => {
    const video = videoRef.current;
    if (!video || isExtractingAudio) return;
    setIsExtractingAudio(true);
    setVoStatus('Capturing clean audio track...');

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const dest = ctx.createMediaStreamDestination();
      multiTrackAudio.buildExportAudioGraph(ctx, video, dest, audio, [], 0, video.duration || 10);

      const rec = new MediaRecorder(dest.stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `extracted_audio_${Date.now()}.webm`;
        a.click();
        ctx.close().catch(() => {});
        setIsExtractingAudio(false);
        setVoStatus('Audio track downloaded!');
        setTimeout(() => setVoStatus(null), 2000);
      };

      const prevTime = video.currentTime;
      video.currentTime = 0;
      rec.start();
      await video.play().catch(() => {});
      const maxDurMs = Math.min(12000, (video.duration || 5) * 1000);
      setTimeout(() => {
        video.pause();
        video.currentTime = prevTime;
        rec.stop();
      }, maxDurMs);
    } catch {
      setIsExtractingAudio(false);
      setVoStatus('Audio capture failed for this clip.');
    }
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      {voStatus && (
        <div className="px-3 py-2 rounded-xl bg-indigo-950/60 border border-indigo-500/50 text-xs text-indigo-200 font-medium">
          {voStatus}
        </div>
      )}

      {/* Volume, Panning & Studio Compressor */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-neutral-300 tracking-wide uppercase flex items-center gap-1.5">
            {audio.isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
            )}
            Volume & Master DSP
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
              {audio.volume > 1 && <span className="text-amber-400 ml-1 text-[11px]">(+Boost)</span>}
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

        <label className="flex items-center justify-between pt-1 text-xs cursor-pointer">
          <span className="text-neutral-300 font-medium">Broadcast Limiter / Compressor</span>
          <input
            type="checkbox"
            checked={Boolean(audio.compressorEnabled)}
            onChange={(e) => onChangeAudio({ ...audio, compressorEnabled: e.target.checked })}
            className="w-4 h-4 accent-emerald-500"
          />
        </label>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="text-neutral-300 font-medium">True-Peak Brickwall (-1 dBTP)</span>
          <input
            type="checkbox"
            checked={Boolean(audio.truePeakLimiter)}
            onChange={(e) => onChangeAudio({ ...audio, truePeakLimiter: e.target.checked })}
            className="w-4 h-4 accent-cyan-500"
          />
        </label>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="text-neutral-300 font-medium">80Hz Wind-Rumble High-Pass Shield</span>
          <input
            type="checkbox"
            checked={(audio.noiseGateThreshold || 0) >= 25}
            onChange={(e) =>
              onChangeAudio({ ...audio, noiseGateThreshold: e.target.checked ? Math.max(30, audio.noiseGateThreshold || 0) : 0 })
            }
            className="w-4 h-4 accent-amber-500"
          />
        </label>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="text-neutral-300 font-medium">Look-Ahead Auto-Ducking BGM</span>
          <input
            type="checkbox"
            checked={Boolean(audio.autoDucking)}
            onChange={(e) => onChangeAudio({ ...audio, autoDucking: e.target.checked })}
            className="w-4 h-4 accent-indigo-500"
          />
        </label>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            onClick={handleNormalizeLufs}
            className="py-1.5 px-2.5 rounded-lg bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-700/60 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1"
          >
            <Gauge className="w-3.5 h-3.5 text-emerald-400" />
            Normalize -14 LUFS
          </button>
          <button
            onClick={() =>
              onChangeAudio({
                ...audio,
                volumeKeyframes: [
                  { time: 0, gain: 0.3 },
                  { time: Math.max(0.5, duration * 0.15), gain: audio.volume },
                  { time: Math.max(1, duration - 0.5), gain: 0.4 },
                ],
              })
            }
            className="py-1.5 px-2.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-xs font-semibold"
          >
            {audio.volumeKeyframes?.length ? 'Env: Auto Ramp' : '+ Envelope Dip'}
          </button>
        </div>

        {/* Pitch, Noise Gate, Room Reverb & BPM Sync */}
        <div className="pt-2 border-t border-neutral-800/70 flex flex-col gap-2 text-xs">
          <div>
            <div className="flex justify-between mb-0.5">
              <span className="text-neutral-400">Spectral Noise Gate Threshold</span>
              <span className="font-mono-numbers text-neutral-200">
                {audio.noiseGateThreshold ? `-${audio.noiseGateThreshold} dB` : 'Off'}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="80"
              step="5"
              value={audio.noiseGateThreshold || 0}
              onChange={(e) => onChangeAudio({ ...audio, noiseGateThreshold: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between mb-0.5">
                <span className="text-neutral-400">Pitch Shift</span>
                <span className="font-mono-numbers text-neutral-200">
                  {(audio.pitchSemitones || 0) > 0 ? `+${audio.pitchSemitones}` : audio.pitchSemitones || 0} st
                </span>
              </div>
              <input
                type="range"
                min="-12"
                max="12"
                step="1"
                value={audio.pitchSemitones || 0}
                onChange={(e) => onChangeAudio({ ...audio, pitchSemitones: Number(e.target.value) })}
                className="w-full accent-violet-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-0.5">
                <span className="text-neutral-400">Target BPM</span>
                <span className="font-mono-numbers text-neutral-200">{audio.targetBpm || detectedBpm || 120}</span>
              </div>
              <input
                type="range"
                min="70"
                max="180"
                step="5"
                value={audio.targetBpm || 120}
                onChange={(e) => onChangeAudio({ ...audio, targetBpm: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-400">Room Reverb IR</span>
            <div className="flex gap-1">
              {(['none', 'studio', 'hall'] as const).map((rm) => (
                <button
                  key={rm}
                  onClick={() => onChangeAudio({ ...audio, convolverRoom: rm })}
                  className={`px-2 py-1 rounded text-[11px] font-semibold capitalize border ${
                    (audio.convolverRoom || 'none') === rm
                      ? 'bg-indigo-600 text-white border-indigo-400'
                      : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                  }`}
                >
                  {rm}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Voiceover Recorder + Extract Audio + Silence Detector */}
      <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-2.5 text-xs">
        <span className="font-semibold text-neutral-300 uppercase tracking-wide flex items-center gap-1.5">
          <Mic className="w-3.5 h-3.5 text-rose-400" />
          Voiceover, SFX & Silence Tools
        </span>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={handleStartVoiceover}
            className={`py-2 px-2.5 rounded-lg border font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              isRecordingVO
                ? 'bg-rose-600 text-white border-rose-400'
                : 'bg-neutral-950 hover:bg-neutral-800 text-neutral-200 border-neutral-800'
            }`}
          >
            {isRecordingVO ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-3.5 h-3.5 text-rose-400" />}
            {isRecordingVO ? 'Stop Mic' : 'Record VO'}
          </button>

          <button
            onClick={handleExtractAudioFile}
            disabled={isExtractingAudio}
            className="py-2 px-2.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            {isExtractingAudio ? 'Extracting...' : 'Extract Audio'}
          </button>
        </div>

        {/* Procedural Offline SFX Soundboard */}
        <div className="pt-1">
          <div className="text-[11px] text-neutral-400 mb-1.5 flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-400" />
            1-Tap Synth SFX (Pre-listen & Drop to Playhead)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SFX_BANK.map((sfx) => (
              <button
                key={sfx.id}
                onClick={() => {
                  multiTrackAudio.triggerOneShotSFX(sfx.id);
                  if (onAddAudioLayer) {
                    onAddAudioLayer({
                      id: `sfx_${Date.now()}`,
                      name: `${sfx.label} SFX`,
                      type: 'sfx',
                      presetMusic: sfx.presetKey,
                      startTime: currentTime,
                      endTime: Math.min(duration, currentTime + 0.8),
                      volume: 1.0,
                      isMuted: false,
                      isSolo: false,
                      fadeIn: 0.02,
                      fadeOut: 0.15,
                      loop: false,
                      isActive: true,
                    });
                  }
                }}
                className="px-2.5 py-1 bg-neutral-950 hover:bg-indigo-600 border border-neutral-800 hover:border-indigo-400 rounded-lg text-[11px] font-semibold text-neutral-200 transition-colors"
              >
                + {sfx.label}
              </button>
            ))}
          </div>
        </div>

        {videoUrl && (
          <div className="pt-1 border-t border-neutral-800/70">
            <button
              onClick={handleDetectSilence}
              disabled={analyzingSilence}
              className="w-full py-1.5 px-2.5 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 rounded-lg text-neutral-300 font-semibold flex items-center justify-center gap-1.5"
            >
              <Waves className="w-3.5 h-3.5 text-emerald-400" />
              {analyzingSilence ? 'Scanning Waveform...' : 'Scan Audio for Silent Gaps'}
            </button>

            {silentRanges.length > 0 && (
              <div className="mt-2 space-y-1.5">
                <div className="flex flex-wrap gap-1">
                  {silentRanges.slice(0, 6).map((r, i) => (
                    <button
                      key={i}
                      onClick={() => onSeek && onSeek(r.start)}
                      className="px-2 py-0.5 bg-amber-950/50 border border-amber-800/60 text-amber-300 rounded text-[10px] font-mono"
                      title="Jump to silent pause"
                    >
                      {r.start}s–{r.end}s
                    </button>
                  ))}
                </div>
                {onApplySilenceSpeedRamp && (
                  <button
                    onClick={() => {
                      const segments = buildSilenceSpeedRampSegments(duration, silentRanges, 2.0);
                      onApplySilenceSpeedRamp(segments.map((s) => ({ time: s.start, rate: s.rate })));
                      setVoStatus(`Applied 2.0x auto speed-ramp across ${silentRanges.length} silent pause(s).`);
                      setTimeout(() => setVoStatus(null), 2400);
                    }}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-200 text-[11px] font-semibold"
                  >
                    Auto Speed-Ramp Silences (2.0x)
                  </button>
                )}
              </div>
            )}

            {beatTimes.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1 text-[10px] text-cyan-300">
                <span className="text-neutral-400 font-semibold">
                  {detectedBpm ? `${detectedBpm} BPM · ` : ''}Beats:
                </span>
                {beatTimes.slice(0, 6).map((bt, idx) => (
                  <button
                    key={idx}
                    onClick={() => onSeek && onSeek(bt)}
                    className="px-1.5 py-0.5 bg-cyan-950/50 border border-cyan-800/60 rounded font-mono-numbers hover:bg-cyan-900/60"
                  >
                    {bt.toFixed(1)}s
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Equalizer Presets */}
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
            { id: 'podcast_clean', label: 'Podcast Polish', desc: 'Warm studio presence' },
            { id: 'treble_boost', label: 'Crisp Treble', desc: 'High frequency shine' },
            { id: 'lofi_radio', label: 'Lo-Fi Radio', desc: 'Telephone bandpass' },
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
              onChange={(e) => onChangeAudio({ ...audio, fadeInDuration: Number(e.target.value) })}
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
              onChange={(e) => onChangeAudio({ ...audio, fadeOutDuration: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
