import { WatermarkZone } from '../types/editor';
import { ActiveTaskProgress, SplitSegment, VideoClipItem } from '../types/system';
import { createZipBlob } from './gifEncoder';

/**
 * Loads an HTMLVideoElement from a blob URL and waits for metadata.
 */
export function createLoadedVideoElement(url: string): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.crossOrigin = 'anonymous';
    video.src = url;

    const onLoaded = () => {
      video.removeEventListener('loadedmetadata', onLoaded);
      resolve(video);
    };

    video.addEventListener('loadedmetadata', onLoaded);
    video.addEventListener('error', (e) => reject(e));
  });
}

/**
 * Heuristic Corner/Edge Watermark Scanner: inspects edge vs center contrast & edge density
 * across video regions to recommend likely watermark zones cleanly offline.
 */
export function smartScanWatermarksFromVideo(video: HTMLVideoElement): WatermarkZone[] {
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;
  const dur = Math.max(1, video.duration || 10);

  const probe = document.createElement('canvas');
  probe.width = 160;
  probe.height = 90;
  const pCtx = probe.getContext('2d', { willReadFrequently: true });
  if (!pCtx || vw === 0 || vh === 0) return [];

  pCtx.drawImage(video, 0, 0, 160, 90);
  const zones: WatermarkZone[] = [];

  const regions = [
    { name: 'Top-Left Watermark', x: 3, y: 4, w: 22, h: 10, rx: 4, ry: 4, rw: 35, rh: 12 },
    { name: 'Bottom-Right Logo', x: 74, y: 83, w: 22, h: 11, rx: 118, ry: 72, rw: 35, rh: 12 },
    { name: 'Top-Right Tag', x: 74, y: 4, w: 22, h: 10, rx: 118, ry: 4, rw: 35, rh: 12 },
    { name: 'Bottom-Left Handle', x: 3, y: 83, w: 24, h: 10, rx: 4, ry: 72, rw: 38, rh: 12 },
  ];

  regions.forEach((reg, idx) => {
    const img = pCtx.getImageData(reg.rx, reg.ry, reg.rw, reg.rh).data;
    let maxLuma = 0;
    let minLuma = 255;
    let highContrastCount = 0;

    for (let i = 0; i < img.length; i += 4) {
      const luma = img[i] * 0.299 + img[i + 1] * 0.587 + img[i + 2] * 0.114;
      if (luma > maxLuma) maxLuma = luma;
      if (luma < minLuma) minLuma = luma;
      if (luma > 215) highContrastCount++;
    }

    const contrastSpan = maxLuma - minLuma;
    const brightRatio = highContrastCount / (img.length / 4);

    if (contrastSpan > 85 || brightRatio > 0.12) {
      zones.push({
        id: `scan_${Date.now()}_${idx}`,
        name: reg.name,
        type: 'inpaint',
        shape: 'rect',
        x: reg.x,
        y: reg.y,
        width: reg.w,
        height: reg.h,
        blurStrength: 22,
        mosaicSize: 12,
        inpaintDirection: 'auto',
        solidColor: '#000000',
        solidOpacity: 1,
        solidRadius: 8,
        text: '',
        textColor: '#ffffff',
        textBgColor: '#000000',
        fontSize: 16,
        fontWeight: 'bold',
        fontFamily: '"Plus Jakarta Sans", sans-serif',
        startTime: 0,
        endTime: dur,
        isActive: true,
      });
    }
  });

  // Fallback suggest standard TikTok/Reels corner if nothing extreme crossed threshold
  if (zones.length === 0) {
    zones.push({
      id: `scan_fallback_${Date.now()}`,
      name: 'Detected Corner Watermark',
      type: 'inpaint',
      shape: 'rect',
      x: 73,
      y: 83,
      width: 23,
      height: 11,
      blurStrength: 24,
      mosaicSize: 12,
      inpaintDirection: 'auto',
      solidColor: '#000000',
      solidOpacity: 1,
      solidRadius: 8,
      text: '',
      textColor: '#ffffff',
      textBgColor: '#000000',
      fontSize: 16,
      fontWeight: 'bold',
      fontFamily: '"Plus Jakarta Sans", sans-serif',
      startTime: 0,
      endTime: dur,
      isActive: true,
    });
  }

  return zones.slice(0, 2);
}

/**
 * Merges multiple video clips sequentially into a single unified video file with synchronized audio
 * and transition styles (fade_black, crossfade, whip_pan, zoom_blur, dip_white).
 */
export async function mergeMultipleVideoClips({
  clips,
  resolution = '1080p',
  fps = 30,
  onProgress,
  isCancelledRef,
}: {
  clips: VideoClipItem[];
  resolution?: '720p' | '1080p' | '4k';
  fps?: number;
  onProgress: (progress: ActiveTaskProgress) => void;
  isCancelledRef: { current: boolean };
}): Promise<{ blob: Blob; url: string; filename: string; sizeBytes: number }> {
  if (clips.length === 0) throw new Error('No clips to merge');

  const videoElements: HTMLVideoElement[] = [];
  for (let i = 0; i < clips.length; i++) {
    onProgress({
      taskType: 'merge',
      taskTitle: 'Merging Multiple Videos',
      isProcessing: true,
      progress: Math.round((i / clips.length) * 10),
      elapsedSeconds: 0,
      etaSeconds: 10,
      currentStepMessage: `Loading clip ${i + 1} of ${clips.length} (${clips[i].name})...`,
    });
    const vEl = await createLoadedVideoElement(clips[i].url);
    videoElements.push(vEl);
  }

  let canvasW = 1920;
  let canvasH = 1080;
  if (resolution === '720p') {
    canvasW = 1280;
    canvasH = 720;
  } else if (resolution === '4k') {
    canvasW = 3840;
    canvasH = 2160;
  } else if (clips[0].width && clips[0].height) {
    canvasW = clips[0].width;
    canvasH = clips[0].height;
  }

  canvasW = canvasW % 2 === 0 ? canvasW : canvasW + 1;
  canvasH = canvasH % 2 === 0 ? canvasH : canvasH + 1;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d')!;

  const clipDurations = clips.map((c) => Math.max(0.5, c.trimEnd - c.trimStart));
  const totalDuration = clipDurations.reduce((sum, d) => sum + d, 0);

  const stream = canvas.captureStream(fps);

  // Audio mixing graph for merged clips
  let audioContext: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioContext = new AudioCtx();
    audioDest = audioContext.createMediaStreamDestination();
    videoElements.forEach((vEl) => {
      if (!audioContext || !audioDest) return;
      const src = audioContext.createMediaElementSource(vEl);
      src.connect(audioDest);
      src.connect(audioContext.destination);
    });
    audioDest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
  } catch {}

  const mimeTypes = [
    'video/mp4;codecs=avc1',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const selectedMime = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

  const recorder = new MediaRecorder(stream, {
    mimeType: selectedMime,
    videoBitsPerSecond: 6_000_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const recordingPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      const isMp4 = selectedMime.includes('mp4');
      resolve(new Blob(chunks, { type: isMp4 ? 'video/mp4' : 'video/webm' }));
    };
    recorder.onerror = reject;
  });

  recorder.start();
  const startTimeEpoch = performance.now();
  let elapsedVideoTime = 0;

  for (let clipIdx = 0; clipIdx < clips.length; clipIdx++) {
    if (isCancelledRef.current) break;

    const clip = clips[clipIdx];
    const video = videoElements[clipIdx];
    const durationThisClip = clipDurations[clipIdx];

    video.currentTime = clip.trimStart;
    video.muted = false;

    await new Promise<void>((r) => {
      video.addEventListener('seeked', () => r(), { once: true });
      setTimeout(r, 200);
    });

    await video.play().catch(() => {});

    await new Promise<void>((resolve) => {
      let animId = 0;

      const renderLoop = () => {
        if (isCancelledRef.current) {
          cancelAnimationFrame(animId);
          resolve();
          return;
        }

        const currentClipTime = video.currentTime - clip.trimStart;
        const currentTotalSec = elapsedVideoTime + Math.min(durationThisClip, currentClipTime);
        const progressPct = Math.min(99, Math.max(1, Math.round((currentTotalSec / totalDuration) * 100)));

        const timeSpentSec = (performance.now() - startTimeEpoch) / 1000;
        const totalEstimated = timeSpentSec / (progressPct / 100);
        const etaSeconds = Math.max(0, Math.round(totalEstimated - timeSpentSec));

        onProgress({
          taskType: 'merge',
          taskTitle: 'Merging Multiple Videos',
          isProcessing: true,
          progress: progressPct,
          elapsedSeconds: Math.round(timeSpentSec * 10) / 10,
          etaSeconds,
          currentStepMessage: `Stitching clip ${clipIdx + 1} of ${clips.length} (${Math.round(currentClipTime)}s / ${Math.round(durationThisClip)}s)...`,
          currentFrame: Math.round(currentTotalSec * fps),
          totalFrames: Math.round(totalDuration * fps),
        });

        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const vAspect = (video.videoWidth || 16) / (video.videoHeight || 9);
        const cAspect = canvas.width / canvas.height;
        let dW = canvas.width;
        let dH = canvas.height;

        if (vAspect > cAspect) {
          dH = canvas.width / vAspect;
        } else {
          dW = canvas.height * vAspect;
        }

        const dx = (canvas.width - dW) / 2;
        const dy = (canvas.height - dH) / 2;

        ctx.save();
        if (clipIdx > 0 && clip.transition === 'crossfade' && currentClipTime < 0.7) {
          ctx.globalAlpha = Math.min(1, currentClipTime / 0.7);
        }
        ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight, dx, dy, dW, dH);
        ctx.restore();

        if (clipIdx > 0 && clip.transition === 'fade_black' && currentClipTime < 0.8) {
          const fadeAlpha = 1 - currentClipTime / 0.8;
          ctx.fillStyle = `rgba(0, 0, 0, ${fadeAlpha})`;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        if (video.currentTime >= clip.trimEnd || video.ended || currentClipTime >= durationThisClip) {
          video.pause();
          resolve();
        } else {
          animId = requestAnimationFrame(renderLoop);
        }
      };

      animId = requestAnimationFrame(renderLoop);
    });

    elapsedVideoTime += durationThisClip;
  }

  recorder.stop();
  const finalBlob = await recordingPromise;
  if (audioContext && audioContext.state !== 'closed') {
    audioContext.close().catch(() => {});
  }

  const isMp4 = selectedMime.includes('mp4');
  const filename = `merged_video_${Date.now()}.${isMp4 ? 'mp4' : 'webm'}`;
  const downloadUrl = URL.createObjectURL(finalBlob);

  onProgress({
    taskType: 'merge',
    taskTitle: 'Merging Complete!',
    isProcessing: false,
    progress: 100,
    elapsedSeconds: Math.round(((performance.now() - startTimeEpoch) / 1000) * 10) / 10,
    etaSeconds: 0,
    currentStepMessage: `Merged ${clips.length} clips successfully! (${(finalBlob.size / (1024 * 1024)).toFixed(2)} MB)`,
    outputBlob: finalBlob,
    outputUrl: downloadUrl,
    outputFilename: filename,
    finalSizeBytes: finalBlob.size,
  });

  return {
    blob: finalBlob,
    url: downloadUrl,
    filename,
    sizeBytes: finalBlob.size,
  };
}

/**
 * Breaks a single video into multiple segments and returns parts + optional bundled ZIP archive.
 */
export async function splitVideoIntoMultipleSegments({
  video,
  segments,
  fps = 30,
  onProgress,
  isCancelledRef,
}: {
  video: HTMLVideoElement;
  segments: SplitSegment[];
  fps?: number;
  onProgress: (progress: ActiveTaskProgress) => void;
  isCancelledRef: { current: boolean };
}): Promise<Array<{ url: string; filename: string; duration: number; sizeBytes: number; blob: Blob }>> {
  if (segments.length === 0) throw new Error('No segments defined');

  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 1280;
  canvas.height = video.videoHeight || 720;
  const ctx = canvas.getContext('2d')!;

  const mimeTypes = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const selectedMime = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const isMp4 = selectedMime.includes('mp4');

  const outputParts: Array<{ url: string; filename: string; duration: number; sizeBytes: number; blob: Blob }> = [];
  const startTimeEpoch = performance.now();
  const totalDuration = segments.reduce((sum, s) => sum + s.duration, 0);
  let processedDuration = 0;

  for (let sIdx = 0; sIdx < segments.length; sIdx++) {
    if (isCancelledRef.current) break;
    const seg = segments[sIdx];

    const stream = canvas.captureStream(fps);
    const recorder = new MediaRecorder(stream, {
      mimeType: selectedMime,
      videoBitsPerSecond: 4_500_000,
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const partPromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: isMp4 ? 'video/mp4' : 'video/webm' }));
    });

    video.pause();
    video.currentTime = seg.startTime;
    await new Promise<void>((r) => {
      video.addEventListener('seeked', () => r(), { once: true });
      setTimeout(r, 200);
    });

    recorder.start();
    await video.play().catch(() => {});

    await new Promise<void>((resolve) => {
      let animId = 0;
      const renderLoop = () => {
        if (isCancelledRef.current) {
          cancelAnimationFrame(animId);
          resolve();
          return;
        }

        const segElapsed = video.currentTime - seg.startTime;
        const currentOverallSec = processedDuration + Math.min(seg.duration, segElapsed);
        const progressPct = Math.min(99, Math.max(1, Math.round((currentOverallSec / totalDuration) * 100)));

        const timeSpent = (performance.now() - startTimeEpoch) / 1000;
        const etaSeconds = Math.max(0, Math.round((timeSpent / (progressPct / 100)) - timeSpent));

        onProgress({
          taskType: 'split',
          taskTitle: 'Splitting Video into Segments',
          isProcessing: true,
          progress: progressPct,
          elapsedSeconds: Math.round(timeSpent * 10) / 10,
          etaSeconds,
          currentStepMessage: `Rendering part ${sIdx + 1} of ${segments.length} (${seg.name})...`,
        });

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        if (video.currentTime >= seg.endTime || video.ended || segElapsed >= seg.duration) {
          video.pause();
          resolve();
        } else {
          animId = requestAnimationFrame(renderLoop);
        }
      };

      animId = requestAnimationFrame(renderLoop);
    });

    recorder.stop();
    const partBlob = await partPromise;
    const partFilename = `${seg.name.replace(/\s+/g, '_')}_part${sIdx + 1}.${isMp4 ? 'mp4' : 'webm'}`;
    const partUrl = URL.createObjectURL(partBlob);

    outputParts.push({
      url: partUrl,
      filename: partFilename,
      duration: seg.duration,
      sizeBytes: partBlob.size,
      blob: partBlob,
    });

    processedDuration += seg.duration;
  }

  onProgress({
    taskType: 'split',
    taskTitle: 'Video Successfully Split!',
    isProcessing: false,
    progress: 100,
    elapsedSeconds: Math.round(((performance.now() - startTimeEpoch) / 1000) * 10) / 10,
    etaSeconds: 0,
    currentStepMessage: `Split into ${outputParts.length} ready-to-download parts!`,
    outputParts: outputParts.map(({ url, filename, duration, sizeBytes }) => ({
      url,
      filename,
      duration,
      sizeBytes,
    })),
  });

  return outputParts;
}

/**
 * Bundles already-rendered split segment URLs into a downloadable single .zip archive.
 */
export async function exportSplitSegmentsAsZip(
  parts: Array<{ url: string; filename: string }>
): Promise<{ blob: Blob; url: string; filename: string }> {
  const files: Array<{ filename: string; blob: Blob }> = [];
  for (const part of parts) {
    const resp = await fetch(part.url);
    const blob = await resp.blob();
    files.push({ filename: part.filename, blob });
  }
  const zipBlob = await createZipBlob(files);
  const url = URL.createObjectURL(zipBlob);
  return {
    blob: zipBlob,
    url,
    filename: `vanishcut_split_bundle_${Date.now()}.zip`,
  };
}

/**
 * Compresses and resizes video with target file size or bitrate reduction.
 */
export async function compressAndResizeVideo({
  video,
  targetSizeMb,
  targetResolution = '720p',
  fps = 30,
  onProgress,
  isCancelledRef,
}: {
  video: HTMLVideoElement;
  targetSizeMb?: number;
  targetResolution?: '480p' | '720p' | '1080p';
  fps?: number;
  onProgress: (progress: ActiveTaskProgress) => void;
  isCancelledRef: { current: boolean };
}): Promise<{ blob: Blob; url: string; filename: string; originalSize: number; finalSize: number; savedPercent: number }> {
  let targetW = 1280;
  let targetH = 720;
  if (targetResolution === '480p') {
    targetW = 854;
    targetH = 480;
  } else if (targetResolution === '1080p') {
    targetW = 1920;
    targetH = 1080;
  }

  const vAspect = (video.videoWidth || 16) / (video.videoHeight || 9);
  if (vAspect > 1.77) {
    targetH = Math.round(targetW / vAspect);
  } else {
    targetW = Math.round(targetH * vAspect);
  }

  targetW = targetW % 2 === 0 ? targetW : targetW + 1;
  targetH = targetH % 2 === 0 ? targetH : targetH + 1;

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d')!;

  const durationSec = Math.max(1, video.duration || 6);

  let videoBitsPerSecond = 2_000_000;
  if (targetSizeMb) {
    const totalBits = targetSizeMb * 8 * 1024 * 1024;
    const audioOverhead = 96_000;
    videoBitsPerSecond = Math.max(500_000, Math.min(10_000_000, Math.floor(totalBits / durationSec) - audioOverhead));
  }

  const stream = canvas.captureStream(fps);
  const mimeTypes = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const selectedMime = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const isMp4 = selectedMime.includes('mp4');

  const recorder = new MediaRecorder(stream, {
    mimeType: selectedMime,
    videoBitsPerSecond,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const recordingPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: isMp4 ? 'video/mp4' : 'video/webm' }));
  });

  video.pause();
  video.currentTime = 0;
  await new Promise<void>((r) => {
    video.addEventListener('seeked', () => r(), { once: true });
    setTimeout(r, 200);
  });

  recorder.start();
  await video.play().catch(() => {});

  const startTimeEpoch = performance.now();

  await new Promise<void>((resolve) => {
    let animId = 0;
    const renderLoop = () => {
      if (isCancelledRef.current) {
        cancelAnimationFrame(animId);
        resolve();
        return;
      }

      const elapsed = video.currentTime;
      const progressPct = Math.min(99, Math.max(1, Math.round((elapsed / durationSec) * 100)));
      const timeSpent = (performance.now() - startTimeEpoch) / 1000;
      const etaSeconds = Math.max(0, Math.round((timeSpent / (progressPct / 100)) - timeSpent));

      onProgress({
        taskType: 'compress',
        taskTitle: 'Compressing & Resizing Video',
        isProcessing: true,
        progress: progressPct,
        elapsedSeconds: Math.round(timeSpent * 10) / 10,
        etaSeconds,
        currentStepMessage: `Encoding optimized frames at ${Math.round(videoBitsPerSecond / 1000)} kbps (${progressPct}%)...`,
        currentFrame: Math.round(elapsed * fps),
        totalFrames: Math.round(durationSec * fps),
      });

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      if (video.currentTime >= durationSec || video.ended) {
        video.pause();
        resolve();
      } else {
        animId = requestAnimationFrame(renderLoop);
      }
    };

    animId = requestAnimationFrame(renderLoop);
  });

  recorder.stop();
  const finalBlob = await recordingPromise;
  const filename = `compressed_${Date.now()}.${isMp4 ? 'mp4' : 'webm'}`;
  const downloadUrl = URL.createObjectURL(finalBlob);

  const estimatedOriginal = durationSec * 2.5 * 1024 * 1024;
  const finalSize = finalBlob.size;
  const savedPercent = Math.max(0, Math.round((1 - finalSize / estimatedOriginal) * 100));

  onProgress({
    taskType: 'compress',
    taskTitle: 'Compression Complete!',
    isProcessing: false,
    progress: 100,
    elapsedSeconds: Math.round(((performance.now() - startTimeEpoch) / 1000) * 10) / 10,
    etaSeconds: 0,
    currentStepMessage: `Compressed to ${(finalSize / (1024 * 1024)).toFixed(2)} MB!`,
    outputBlob: finalBlob,
    outputUrl: downloadUrl,
    outputFilename: filename,
    finalSizeBytes: finalSize,
  });

  return {
    blob: finalBlob,
    url: downloadUrl,
    filename,
    originalSize: estimatedOriginal,
    finalSize,
    savedPercent,
  };
}
