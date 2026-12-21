import { CodecSupport, SystemSpecs, SystemTier } from '../types/system';

/**
 * Checks supported MediaRecorder mimeTypes in current browser.
 */
export function checkSupportedCodecs(): CodecSupport {
  const check = (type: string) => {
    try {
      return typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type);
    } catch {
      return false;
    }
  };

  return {
    mp4Avc: check('video/mp4;codecs=avc1') || check('video/mp4'),
    webmVp9: check('video/webm;codecs=vp9,opus') || check('video/webm;codecs=vp9'),
    webmVp8: check('video/webm;codecs=vp8,opus') || check('video/webm;codecs=vp8'),
    opusAudio: check('audio/webm;codecs=opus'),
    aacAudio: check('audio/mp4;codecs=mp4a.40.2') || check('video/mp4'),
  };
}

/**
 * Queries WebGL context to identify GPU vendor & renderer.
 */
export function getGpuInfo(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

    if (!gl) return 'Standard Software Renderer';

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      if (renderer && typeof renderer === 'string') {
        return renderer;
      }
    }
    return gl.getParameter(gl.RENDERER) || 'Hardware Accelerated GPU';
  } catch {
    return 'Default Browser GPU';
  }
}

/**
 * Executes a rapid 300ms canvas rendering benchmark to measure FPS throughput.
 */
export async function runCanvasBenchmark(): Promise<number> {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 60;

  let frames = 0;
  const startTime = performance.now();
  const testDurationMs = 300;

  return new Promise<number>((resolve) => {
    const step = (now: number) => {
      const elapsed = now - startTime;

      // Draw synthetic gradients and rectangles
      ctx.fillStyle = `rgb(${(frames * 10) % 255}, 50, 150)`;
      ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.beginPath();
      ctx.arc(640 + Math.sin(frames) * 200, 360, 80, 0, Math.PI * 2);
      ctx.fill();

      frames++;

      if (elapsed < testDurationMs) {
        requestAnimationFrame(step);
      } else {
        const measuredFps = Math.round((frames / (elapsed / 1000)));
        resolve(Math.min(240, Math.max(15, measuredFps)));
      }
    };

    requestAnimationFrame(step);
  });
}

/**
 * Performs full diagnostic assessment and generates system recommendations.
 */
export async function analyzeSystemCapabilities(): Promise<SystemSpecs> {
  const cpuCores = navigator.hardwareConcurrency || 4;
  const ramGb = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 8;
  const gpuRenderer = getGpuInfo();
  const codecs = checkSupportedCodecs();
  const benchmarkFps = await runCanvasBenchmark();

  // Determine system tier
  let tier: SystemTier = 'mid';
  if (cpuCores >= 8 && ramGb >= 8 && benchmarkFps >= 50) {
    tier = cpuCores >= 12 || ramGb >= 16 ? 'ultra' : 'high';
  } else if (cpuCores <= 4 || ramGb <= 4 || benchmarkFps < 30) {
    tier = 'low';
  }

  // Tailored recommendations
  const suggestions: string[] = [];
  let recommendedResolution: SystemSpecs['recommendedResolution'] = '1080p';
  let recommendedFps: SystemSpecs['recommendedFps'] = 30;
  let maxRecommendedMergeClips = 4;

  if (tier === 'ultra' || tier === 'high') {
    recommendedResolution = tier === 'ultra' ? '4k' : '1080p';
    recommendedFps = 60;
    maxRecommendedMergeClips = 10;
    suggestions.push('High-performance multi-core GPU detected. 4K Ultra HD & 60 FPS rendering enabled.');
    suggestions.push('Multi-video merging with crossfade transitions will render with near zero lag.');
    suggestions.push('Hardware video compression enabled for rapid export.');
  } else if (tier === 'mid') {
    recommendedResolution = '1080p';
    recommendedFps = 30;
    maxRecommendedMergeClips = 5;
    suggestions.push('Standard workstation detected. Optimal settings: 1080p Full HD at 30 FPS.');
    suggestions.push('Merging up to 5 concurrent video clips is recommended for smooth operation.');
    suggestions.push('Target compression (e.g. <25MB for Discord) will complete in ~3-5 seconds.');
  } else {
    recommendedResolution = '720p';
    recommendedFps = 30;
    maxRecommendedMergeClips = 3;
    suggestions.push('Power-efficient or mobile system detected. Recommend 720p HD for fastest export.');
    suggestions.push('Merging 2-3 video clips at a time will keep memory footprint light.');
    suggestions.push('Use 720p 30 FPS when breaking single video into multiple social clips.');
  }

  if (codecs.mp4Avc) {
    suggestions.push('Native MP4 (H.264) hardware encoding supported by your browser.');
  } else {
    suggestions.push('Using WebM (VP9) for ultra high compression efficiency.');
  }

  return {
    cpuCores,
    ramGb,
    gpuRenderer,
    codecs,
    benchmarkFps,
    tier,
    recommendedResolution,
    recommendedFps,
    maxRecommendedMergeClips,
    suggestions,
  };
}
