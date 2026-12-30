import { VideoLayerItem } from '../types/editor';

/**
 * Pool manager for synchronized Picture-in-Picture & B-Roll HTMLVideoElements.
 */
class VideoLayerPool {
  private elements: Map<string, HTMLVideoElement> = new Map();

  public sync({
    layers,
    currentTime,
    isPlaying,
  }: {
    layers: VideoLayerItem[];
    currentTime: number;
    isPlaying: boolean;
  }): Map<string, HTMLVideoElement> {
    const activeIds = new Set<string>();

    for (const layer of layers) {
      if (!layer.url) continue;
      activeIds.add(layer.id);

      let vid = this.elements.get(layer.id);
      if (!vid || vid.src !== layer.url) {
        vid = document.createElement('video');
        vid.src = layer.url;
        vid.preload = 'auto';
        vid.playsInline = true;
        vid.crossOrigin = 'anonymous';
        vid.loop = true;
        this.elements.set(layer.id, vid);
      }

      const inWindow =
        layer.isActive &&
        currentTime >= layer.startTime &&
        currentTime <= layer.endTime;

      vid.muted = layer.isMuted;
      vid.volume = layer.isMuted ? 0 : Math.max(0, Math.min(1, layer.volume));
      vid.playbackRate = layer.playbackRate || 1.0;

      if (inWindow) {
        const localTime = Math.max(0, (currentTime - layer.startTime) * (layer.playbackRate || 1.0));
        const dur = vid.duration && isFinite(vid.duration) ? vid.duration : 0;
        const wrappedTime = dur > 0 ? localTime % dur : localTime;

        if (Math.abs(vid.currentTime - wrappedTime) > 0.25) {
          try {
            vid.currentTime = wrappedTime;
          } catch {}
        }

        if (isPlaying && vid.paused) {
          vid.play().catch(() => {});
        } else if (!isPlaying && !vid.paused) {
          vid.pause();
        }
      } else if (!vid.paused) {
        vid.pause();
      }
    }

    // Dispose removed layers
    for (const [id, vid] of this.elements.entries()) {
      if (!activeIds.has(id)) {
        vid.pause();
        vid.src = '';
        this.elements.delete(id);
      }
    }

    return this.elements;
  }

  public getElementsMap(): Map<string, HTMLVideoElement> {
    return this.elements;
  }

  public dispose() {
    for (const vid of this.elements.values()) {
      vid.pause();
      vid.src = '';
    }
    this.elements.clear();
  }
}

export const videoLayerPool = new VideoLayerPool();
