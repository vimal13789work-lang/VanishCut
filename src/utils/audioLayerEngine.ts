import { AudioLayerItem } from '../types/editor';

/**
 * Web Audio Engine for offline multi-track audio playback and procedural BGM synthesis.
 */
class MultiTrackAudioEngine {
  private ctx: AudioContext | null = null;
  private audioElements: Map<string, HTMLAudioElement> = new Map();
  private synthNodes: Map<string, { oscs: OscillatorNode[]; gain: GainNode }> = new Map();
  private isInitialized = false;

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

  private syncAudioElement(layer: AudioLayerItem, currentTime: number, isAudible: boolean) {
    let audio = this.audioElements.get(layer.id);
    if (!audio && layer.url) {
      audio = new Audio(layer.url);
      audio.preload = 'auto';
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
      audio.volume = Math.max(0, Math.min(1, layer.volume));
      if (audio.paused) {
        audio.play().catch(() => {});
      }
    }
  }

  /**
   * Generates pleasing procedural synth chords for background music (100% offline, zero assets needed).
   */
  private syncSynthMusic(layer: AudioLayerItem, currentTime: number, isAudible: boolean) {
    if (!this.ctx) return;

    if (!isAudible) {
      this.stopSynth(layer.id);
      return;
    }

    let synth = this.synthNodes.get(layer.id);
    if (!synth) {
      const masterGain = this.ctx.createGain();
      masterGain.connect(this.ctx.destination);

      // Choose frequencies based on preset
      let freqs = [130.81, 196.0, 261.63, 329.63]; // C minor 7 / major
      let waveType: OscillatorType = 'sine';

      if (layer.presetMusic === 'lofi_chill') {
        freqs = [174.61, 220.0, 261.63, 329.63]; // Fmaj7
        waveType = 'triangle';
      } else if (layer.presetMusic === 'synthwave_retro') {
        freqs = [110.0, 164.81, 220.0, 277.18]; // A minor
        waveType = 'sawtooth';
      } else if (layer.presetMusic === 'cinematic_epic') {
        freqs = [65.41, 98.0, 130.81, 164.81]; // Deep C bass
        waveType = 'sine';
      }

      const oscs = freqs.map((f, i) => {
        const osc = this.ctx!.createOscillator();
        osc.type = waveType;
        osc.frequency.setValueAtTime(f, this.ctx!.currentTime);

        const filter = this.ctx!.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400 - i * 200, this.ctx!.currentTime);

        osc.connect(filter);
        filter.connect(masterGain);
        osc.start();
        return osc;
      });

      synth = { oscs, gain: masterGain };
      this.synthNodes.set(layer.id, synth);
    }

    // Calculate volume with fade-in and fade-out
    let vol = layer.volume * 0.18; // Keep procedural audio pleasant and non-clipping
    const layerElapsed = currentTime - layer.startTime;
    const layerRemaining = layer.endTime - currentTime;

    if (layer.fadeIn > 0 && layerElapsed < layer.fadeIn) {
      vol *= Math.max(0, layerElapsed / layer.fadeIn);
    }
    if (layer.fadeOut > 0 && layerRemaining < layer.fadeOut) {
      vol *= Math.max(0, layerRemaining / layer.fadeOut);
    }

    synth.gain.gain.setValueAtTime(Math.max(0, Math.min(1, vol)), this.ctx.currentTime);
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
    if (audio) {
      audio.pause();
    }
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
