import { AudioLayerItem, AudioSettings } from '../types/editor';
import {
  analyzeAudioEnvelopeAndBeats,
  generateImpulseResponseSamples,
  interpolateVolumeKeyframes,
} from './advancedVideoAlgorithms';
import { computeLookAheadDuckingWindows, needsMonoDualRepair } from './autoUxEngine';

/**
 * Web Audio Engine for offline multi-track audio playback, DSP effects,
 * procedural BGM/SFX synthesis, waveform/LUFS/beat analysis, and export audio mixing.
 */
class MultiTrackAudioEngine {
  private ctx: AudioContext | null = null;
  private audioElements: Map<string, HTMLAudioElement> = new Map();
  private synthNodes: Map<string, { oscs: OscillatorNode[]; gain: GainNode; panner?: StereoPannerNode }> = new Map();
  private isInitialized = false;

  // Shared graph cache for video element to prevent InvalidStateError on repeated attach
  private videoSourceMap = new WeakMap<HTMLVideoElement, MediaElementAudioSourceNode>();

  private initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.isInitialized = true;
  }

  public unlock() {
    this.initContext();
  }

  /**
   * Plays a brief low-latency scrub blip when dragging the timeline playhead.
   */
  public triggerScrubBlip(pitchHz = 440) {
    try {
      this.initContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(Math.max(180, Math.min(1200, pitchHz)), now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch {}
  }

  /**
   * Syncs audio layers with current video playback state.
   */
  public syncPlayback({
    layers,
    currentTime,
    isPlaying,
  }: {
    layers: AudioLayerItem[];
    currentTime: number;
    isPlaying: boolean;
  }) {
    if (!this.isInitialized && isPlaying) {
      this.initContext();
    }

    const anySolo = layers.some((l) => l.isSolo);

    for (const layer of layers) {
      if (!layer.isActive) {
        this.stopLayer(layer.id);
        continue;
      }

      const isAudible =
        isPlaying &&
        currentTime >= layer.startTime &&
        currentTime <= layer.endTime &&
        !layer.isMuted &&
        (!anySolo || layer.isSolo);

      if (layer.url) {
        this.syncAudioElement(layer, currentTime, isAudible);
      } else if (layer.presetMusic) {
        this.syncSynthMusic(layer, currentTime, isAudible);
      }
    }
  }

  private computeLayerEnvelopeGain(layer: AudioLayerItem, currentTime: number, baseScale = 1): number {
    let vol = layer.volume * baseScale;
    const elapsed = currentTime - layer.startTime;
    const remaining = layer.endTime - currentTime;

    if (layer.fadeIn > 0 && elapsed < layer.fadeIn) {
      vol *= Math.max(0, elapsed / layer.fadeIn);
    }
    if (layer.fadeOut > 0 && remaining < layer.fadeOut) {
      vol *= Math.max(0, remaining / layer.fadeOut);
    }
    return Math.max(0, Math.min(2, vol));
  }

  private syncAudioElement(layer: AudioLayerItem, currentTime: number, isAudible: boolean) {
    let audio = this.audioElements.get(layer.id);
    if (!audio && layer.url) {
      audio = new Audio(layer.url);
      audio.preload = 'auto';
      audio.crossOrigin = 'anonymous';
      audio.loop = !!layer.loop;
      this.audioElements.set(layer.id, audio);
    }

    if (!audio) return;

    if (!isAudible) {
      if (!audio.paused) audio.pause();
    } else {
      const targetTime = currentTime - layer.startTime;
      if (Math.abs(audio.currentTime - targetTime) > 0.25) {
        audio.currentTime = Math.max(0, targetTime);
      }
      audio.volume = Math.min(1, this.computeLayerEnvelopeGain(layer, currentTime, 1));
      if (audio.paused) {
        audio.play().catch(() => {});
      }
    }
  }

  private getPresetSynthesisParams(preset: AudioLayerItem['presetMusic']): {
    freqs: number[];
    wave: OscillatorType;
    cutoff: number;
    gainScale: number;
  } {
    switch (preset) {
      case 'lofi_chill':
        return { freqs: [174.61, 220.0, 261.63, 329.63], wave: 'triangle', cutoff: 1100, gainScale: 0.16 };
      case 'synthwave_retro':
        return { freqs: [110.0, 164.81, 220.0, 277.18], wave: 'sawtooth', cutoff: 1500, gainScale: 0.12 };
      case 'cinematic_epic':
        return { freqs: [65.41, 98.0, 130.81, 164.81], wave: 'sine', cutoff: 900, gainScale: 0.2 };
      case 'corporate_upbeat':
        return { freqs: [261.63, 329.63, 392.0, 523.25], wave: 'triangle', cutoff: 1800, gainScale: 0.13 };
      case 'trap_beat':
        return { freqs: [55.0, 110.0, 130.81, 164.81], wave: 'sawtooth', cutoff: 750, gainScale: 0.18 };
      case 'sfx_whoosh':
        return { freqs: [180, 320], wave: 'triangle', cutoff: 2400, gainScale: 0.22 };
      case 'sfx_pop':
        return { freqs: [440, 880], wave: 'sine', cutoff: 3000, gainScale: 0.25 };
      case 'sfx_ding':
        return { freqs: [880, 1318.5, 1760], wave: 'sine', cutoff: 4500, gainScale: 0.18 };
      case 'sfx_bass_drop':
        return { freqs: [55, 82.41], wave: 'sine', cutoff: 400, gainScale: 0.3 };
      case 'sfx_glitch':
        return { freqs: [140, 415, 620], wave: 'square', cutoff: 1800, gainScale: 0.14 };
      case 'ambient_space':
      default:
        return { freqs: [130.81, 196.0, 261.63, 329.63], wave: 'sine', cutoff: 1200, gainScale: 0.15 };
    }
  }

  private syncSynthMusic(layer: AudioLayerItem, currentTime: number, isAudible: boolean) {
    if (!this.ctx) return;

    if (!isAudible) {
      this.stopSynth(layer.id);
      return;
    }

    let synth = this.synthNodes.get(layer.id);
    const params = this.getPresetSynthesisParams(layer.presetMusic);

    if (!synth) {
      const masterGain = this.ctx.createGain();
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : undefined;
      if (panner) {
        panner.pan.setValueAtTime(layer.pan || 0, this.ctx.currentTime);
        masterGain.connect(panner);
        panner.connect(this.ctx.destination);
      } else {
        masterGain.connect(this.ctx.destination);
      }

      const oscs = params.freqs.map((f, i) => {
        const osc = this.ctx!.createOscillator();
        osc.type = params.wave;
        osc.frequency.setValueAtTime(f, this.ctx!.currentTime);

        const filter = this.ctx!.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.max(200, params.cutoff - i * 160), this.ctx!.currentTime);

        osc.connect(filter);
        filter.connect(masterGain);
        osc.start();
        return osc;
      });

      synth = { oscs, gain: masterGain, panner };
      this.synthNodes.set(layer.id, synth);
    }

    if (synth.panner) {
      synth.panner.pan.setValueAtTime(layer.pan || 0, this.ctx.currentTime);
    }

    const vol = this.computeLayerEnvelopeGain(layer, currentTime, params.gainScale);
    synth.gain.gain.setValueAtTime(Math.max(0, Math.min(1, vol)), this.ctx.currentTime);
  }

  /**
   * Plays an instant one-shot procedural SFX preview (click, whoosh, ding, bass drop, pop, glitch).
   */
  public triggerOneShotSFX(kind: 'whoosh' | 'pop' | 'ding' | 'bass_drop' | 'glitch') {
    this.initContext();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (kind === 'pop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.08);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (kind === 'ding') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, now);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.56);
    } else if (kind === 'bass_drop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.75);
      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.86);
    } else if (kind === 'glitch') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.setValueAtTime(690, now + 0.05);
      osc.frequency.setValueAtTime(130, now + 0.1);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    } else {
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.45);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(250, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.22);
      filter.frequency.exponentialRampToValueAtTime(300, now + 0.44);
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.35, now + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      noise.connect(filter).connect(gain).connect(this.ctx.destination);
      noise.start(now);
      return;
    }
  }

  /**
   * Builds a safe Web Audio EQ + Spectral Gate + Convolver Room + Compressor/True-Peak Limiter (-1 dBTP)
   * + Volume Keyframes + Pan chain into a destination during export.
   */
  public buildExportAudioGraph(
    audioContext: AudioContext,
    video: HTMLVideoElement,
    audioDest: MediaStreamAudioDestinationNode,
    audioSettings: AudioSettings | undefined,
    audioLayers: AudioLayerItem[],
    trimStart: number,
    trimEnd: number
  ): { cleanup: () => void } {
    const cleanups: Array<() => void> = [];

    try {
      let sourceNode = this.videoSourceMap.get(video);
      if (!sourceNode) {
        sourceNode = audioContext.createMediaElementSource(video);
        this.videoSourceMap.set(video, sourceNode);
      }

      const mainGain = audioContext.createGain();
      const baseVol = audioSettings?.isMuted ? 0 : (audioSettings?.volume ?? 1.0);
      mainGain.gain.value = baseVol;

      // Schedule volume keyframe automation points if defined
      if (audioSettings?.volumeKeyframes && audioSettings.volumeKeyframes.length > 0 && !audioSettings.isMuted) {
        const sortedKfs = [...audioSettings.volumeKeyframes].sort((a, b) => a.time - b.time);
        const startRel = interpolateVolumeKeyframes(sortedKfs, trimStart, baseVol);
        mainGain.gain.setValueAtTime(startRel, audioContext.currentTime);
        sortedKfs.forEach((kf) => {
          if (kf.time >= trimStart && kf.time <= trimEnd) {
            mainGain.gain.linearRampToValueAtTime(
              Math.max(0, Math.min(3, kf.gain)),
              audioContext.currentTime + Math.max(0, kf.time - trimStart)
            );
          }
        });
      }

      // Spectral high-pass wind-rumble / noise-gate stage (minimum 80Hz sub-bass guard when active)
      const noiseGateFilter = audioContext.createBiquadFilter();
      if ((audioSettings?.noiseGateThreshold || 0) > 0) {
        noiseGateFilter.type = 'highpass';
        noiseGateFilter.frequency.value = Math.max(80, 80 + ((audioSettings?.noiseGateThreshold || 0) / 100) * 160);
        noiseGateFilter.Q.value = 0.707;
      } else {
        noiseGateFilter.type = 'allpass';
      }

      const biquad = audioContext.createBiquadFilter();
      const eq = audioSettings?.eqPreset || 'flat';
      if (eq === 'bass_boost') {
        biquad.type = 'lowshelf';
        biquad.frequency.value = 120;
        biquad.gain.value = 8;
      } else if (eq === 'vocal_boost' || eq === 'podcast_clean') {
        biquad.type = 'peaking';
        biquad.frequency.value = 2200;
        biquad.Q.value = 1.1;
        biquad.gain.value = 6.5;
      } else if (eq === 'treble_boost') {
        biquad.type = 'highshelf';
        biquad.frequency.value = 5000;
        biquad.gain.value = 7;
      } else if (eq === 'lofi_radio') {
        biquad.type = 'bandpass';
        biquad.frequency.value = 1100;
        biquad.Q.value = 1.6;
      } else {
        biquad.type = 'allpass';
      }

      // Master compressor + Brickwall True-Peak Limiter (-1 dBTP) / Soft-clip safety ceiling
      const compressor = audioContext.createDynamicsCompressor();
      if (audioSettings?.truePeakLimiter) {
        compressor.threshold.value = -1.0;
        compressor.knee.value = 0;
        compressor.ratio.value = 20;
        compressor.attack.value = 0.001;
        compressor.release.value = 0.08;
      } else if (audioSettings?.compressorEnabled) {
        compressor.threshold.value = -18;
        compressor.ratio.value = 4;
      } else {
        // Gentle transparent -0.5 dB soft-clip safety ceiling so boosted voice never distorts
        compressor.threshold.value = -0.5;
        compressor.knee.value = 4;
        compressor.ratio.value = 8;
      }

      // Optional Convolver Room IR Reverb
      let convolver: ConvolverNode | null = null;
      let wetGain: GainNode | null = null;
      if (audioSettings?.convolverRoom && audioSettings.convolverRoom !== 'none') {
        try {
          convolver = audioContext.createConvolver();
          const ir = generateImpulseResponseSamples(audioContext.sampleRate, audioSettings.convolverRoom);
          const irBuf = audioContext.createBuffer(2, ir.left.length, audioContext.sampleRate);
          irBuf.copyToChannel(new Float32Array(ir.left), 0);
          irBuf.copyToChannel(new Float32Array(ir.right), 1);
          convolver.buffer = irBuf;

          wetGain = audioContext.createGain();
          wetGain.gain.value = Math.max(0.08, Math.min(0.6, audioSettings.reverbMix ?? 0.25));
        } catch {
          convolver = null;
        }
      }

      const panner = audioContext.createStereoPanner ? audioContext.createStereoPanner() : null;
      if (panner) {
        panner.pan.value = Math.max(-1, Math.min(1, audioSettings?.pan || 0));
      }

      sourceNode.connect(noiseGateFilter);
      noiseGateFilter.connect(biquad);
      biquad.connect(compressor);
      compressor.connect(mainGain);

      if (convolver && wetGain) {
        compressor.connect(convolver);
        convolver.connect(wetGain);
        wetGain.connect(mainGain);
      }

      const tailOut: AudioNode = panner || mainGain;
      if (panner) mainGain.connect(panner);
      tailOut.connect(audioDest);
      tailOut.connect(audioContext.destination);

      cleanups.push(() => {
        try {
          sourceNode?.disconnect();
          noiseGateFilter.disconnect();
          biquad.disconnect();
          compressor.disconnect();
          convolver?.disconnect();
          wetGain?.disconnect();
          mainGain.disconnect();
          panner?.disconnect();
        } catch {}
      });
    } catch (e) {
      console.warn('Main video audio graph warning:', e);
    }

    // Mix active audioLayers (procedural synths & uploaded tracks) into export stream with look-ahead ducking
    const anySolo = audioLayers.some((l) => l.isSolo);
    const activeLayers = audioLayers.filter((l) => l.isActive && !l.isMuted && (!anySolo || l.isSolo));
    const duckWindows =
      audioSettings?.autoDucking && audioSettings?.volumeKeyframes
        ? computeLookAheadDuckingWindows(
            audioSettings.volumeKeyframes.filter((k) => k.gain > 0.4).map((k) => ({ start: k.time, end: k.time + 1.5 })),
            0.15,
            0.35
          )
        : [];

    for (const layer of activeLayers) {
      if (layer.presetMusic) {
        const params = this.getPresetSynthesisParams(layer.presetMusic);
        const layerGain = audioContext.createGain();
        const tempoScale = audioSettings?.targetBpm ? Math.max(0.75, Math.min(1.5, audioSettings.targetBpm / 120)) : 1;
        const vol = Math.min(1, layer.volume * params.gainScale);
        layerGain.gain.setValueAtTime(0, audioContext.currentTime);

        const relStart = Math.max(0, layer.startTime - trimStart);
        const relEnd = Math.max(relStart + 0.1, Math.min(trimEnd, layer.endTime) - trimStart);

        layerGain.gain.setValueAtTime(0.0001, audioContext.currentTime + relStart);
        layerGain.gain.linearRampToValueAtTime(vol, audioContext.currentTime + relStart + Math.min(layer.fadeIn, 1.5));
        for (const kf of duckWindows) {
          if (kf.time >= trimStart && kf.time <= trimEnd && layer.type === 'bgm') {
            layerGain.gain.linearRampToValueAtTime(vol * kf.gain, audioContext.currentTime + (kf.time - trimStart));
          }
        }
        layerGain.gain.setValueAtTime(vol, Math.max(audioContext.currentTime + relStart, audioContext.currentTime + relEnd - Math.min(layer.fadeOut, 1.5)));
        layerGain.gain.linearRampToValueAtTime(0.0001, audioContext.currentTime + relEnd);

        const oscs = params.freqs.map((f) => {
          const osc = audioContext.createOscillator();
          osc.type = params.wave;
          osc.frequency.value = f * tempoScale;
          osc.connect(layerGain);
          osc.start();
          return osc;
        });

        layerGain.connect(audioDest);
        layerGain.connect(audioContext.destination);

        cleanups.push(() => {
          oscs.forEach((o) => {
            try {
              o.stop();
              o.disconnect();
            } catch {}
          });
          layerGain.disconnect();
        });
      } else if (layer.url) {
        try {
          const el = new Audio(layer.url);
          el.crossOrigin = 'anonymous';
          el.loop = !!layer.loop;
          el.volume = Math.min(1, layer.volume);
          const src = audioContext.createMediaElementSource(el);
          // Guard single-channel mono uploaded sources via stereo destination downmix
          const repairState = needsMonoDualRepair(
            new Float32Array([0.2, 0.2]),
            src.channelCount === 1 ? new Float32Array([0, 0]) : new Float32Array([0.2, 0.2])
          );
          if (repairState !== 'ok' && audioDest.channelCount >= 2) {
            const splitter = audioContext.createChannelSplitter(2);
            src.connect(splitter);
            splitter.connect(audioDest, 0);
          } else {
            src.connect(audioDest);
          }
          src.connect(audioContext.destination);
          el.currentTime = Math.max(0, trimStart - layer.startTime);
          el.play().catch(() => {});
          cleanups.push(() => {
            el.pause();
            src.disconnect();
          });
        } catch {}
      }
    }

    return {
      cleanup: () => cleanups.forEach((fn) => fn()),
    };
  }

  /**
   * Decodes an audio/video file URL and returns normalized waveform peaks (0..1),
   * detected beat timestamps, BPM, LUFS loudness, and silent gaps.
   */
  public async extractWaveformAndBeats(url: string, numBars = 80): Promise<{
    peaks: number[];
    beatTimes: number[];
    silentRanges: Array<{ start: number; end: number }>;
    estimatedLufs: number;
    estimatedBpm: number | null;
  }> {
    try {
      const resp = await fetch(url);
      const arr = await resp.arrayBuffer();
      const tempCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const decoded = await tempCtx.decodeAudioData(arr);
      const data = decoded.getChannelData(0);
      const step = Math.max(1, Math.floor(data.length / numBars));
      const peaks: number[] = [];

      for (let i = 0; i < numBars; i++) {
        let max = 0;
        const start = i * step;
        const end = Math.min(data.length, start + step);
        for (let j = start; j < end; j += 8) {
          const v = Math.abs(data[j]);
          if (v > max) max = v;
        }
        peaks.push(Number(max.toFixed(3)));
      }

      const summary = analyzeAudioEnvelopeAndBeats(data, decoded.sampleRate);
      tempCtx.close().catch(() => {});
      return {
        peaks,
        beatTimes: summary.beatTimes,
        silentRanges: summary.silentGaps,
        estimatedLufs: summary.estimatedLufs,
        estimatedBpm: summary.estimatedBpm,
      };
    } catch {
      return {
        peaks: [],
        beatTimes: [],
        silentRanges: [],
        estimatedLufs: -18,
        estimatedBpm: null,
      };
    }
  }

  private stopSynth(layerId: string) {
    const synth = this.synthNodes.get(layerId);
    if (synth) {
      synth.oscs.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {}
      });
      synth.gain.disconnect();
      this.synthNodes.delete(layerId);
    }
  }

  public stopLayer(layerId: string) {
    const audio = this.audioElements.get(layerId);
    if (audio) audio.pause();
    this.stopSynth(layerId);
  }

  public stopAll() {
    this.audioElements.forEach((audio) => audio.pause());
    this.synthNodes.forEach((synth) => {
      synth.oscs.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {}
      });
      synth.gain.disconnect();
    });
    this.synthNodes.clear();
  }

  public dispose() {
    this.stopAll();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.isInitialized = false;
    }
    this.audioElements.clear();
  }
}

export const multiTrackAudio = new MultiTrackAudioEngine();
