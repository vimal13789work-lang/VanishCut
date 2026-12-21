/**
 * Procedural Sample Video Generator
 * Generates realistic sample videos with intentional watermarks,
 * timestamps, and creator handles so users can test watermark removal instantly.
 */

export interface SampleVideoOption {
  id: string;
  title: string;
  category: string;
  aspectRatio: '9:16' | '16:9';
  watermarkDescription: string;
  recommendedWatermarkZones: Array<{
    type: 'blur' | 'inpaint' | 'solid' | 'text' | 'mosaic';
    x: number;
    y: number;
    width: number;
    height: number;
    name: string;
    text?: string;
  }>;
}

export const SAMPLE_OPTIONS: SampleVideoOption[] = [
  {
    id: 'tiktok_reels',
    title: 'TikTok / Reels Dance & Sunset',
    category: 'Vertical 9:16',
    watermarkDescription: 'Top-left creator handle & bottom-right watermark stamp',
    aspectRatio: '9:16',
    recommendedWatermarkZones: [
      {
        type: 'blur',
        x: 6,
        y: 6,
        width: 44,
        height: 6,
        name: 'TikTok Top-Left Handle',
      },
      {
        type: 'inpaint',
        x: 52,
        y: 86,
        width: 42,
        height: 6.5,
        name: 'TikTok Bottom-Right Logo',
      },
    ],
  },
  {
    id: 'drone_landscape',
    title: 'Cinematic Drone Flyover',
    category: 'Landscape 16:9',
    watermarkDescription: 'Bottom-left camera telemetry & center preview stamp',
    aspectRatio: '16:9',
    recommendedWatermarkZones: [
      {
        type: 'mosaic',
        x: 4,
        y: 86,
        width: 32,
        height: 8,
        name: 'Telemetry Timestamp Stamp',
      },
      {
        type: 'blur',
        x: 35,
        y: 44,
        width: 30,
        height: 12,
        name: 'Center Watermark Logo',
      },
    ],
  },
  {
    id: 'podcast_stream',
    title: 'Creator Stream & Podcast',
    category: 'Landscape 16:9',
    watermarkDescription: 'Top-right channel banner & bottom ticker',
    aspectRatio: '16:9',
    recommendedWatermarkZones: [
      {
        type: 'inpaint',
        x: 68,
        y: 5,
        width: 28,
        height: 8,
        name: 'Top-Right Channel Watermark',
      },
    ],
  },
];

/**
 * Synthesizes a real playable WebM video blob with synthetic animations and audio.
 */
export async function generateSampleVideoBlob(
  sampleId: string,
  onProgress?: (progress: number) => void
): Promise<{ blob: Blob; url: string; width: number; height: number; duration: number }> {
  const isVertical = sampleId === 'tiktok_reels';
  const width = isVertical ? 540 : 960;
  const height = isVertical ? 960 : 540;
  const fps = 30;
  const durationSec = 6;
  const totalFrames = fps * durationSec;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Prepare Web Audio for pleasant beat track
  let audioContext: AudioContext | null = null;
  let audioDestination: MediaStreamAudioDestinationNode | null = null;
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioContext = new AudioContextClass();
    audioDestination = audioContext.createMediaStreamDestination();
  } catch (e) {
    console.warn('AudioContext not available:', e);
  }

  const canvasStream = canvas.captureStream(fps);
  if (audioDestination) {
    audioDestination.stream.getAudioTracks().forEach((track) => {
      canvasStream.addTrack(track);
    });
  }

  // Determine supported mimeType
  const mimeTypes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  const selectedMime = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m)) || '';

  const recorder = new MediaRecorder(canvasStream, selectedMime ? { mimeType: selectedMime } : undefined);
  const chunks: Blob[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  const recordingPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: selectedMime || 'video/webm' });
      resolve(blob);
    };
  });

  recorder.start();

  // Create simple synthesized synth notes at rhythm
  if (audioContext && audioDestination) {
    playSampleAudio(audioContext, audioDestination, durationSec);
  }

  // Draw each frame
  for (let frame = 0; frame < totalFrames; frame++) {
    const time = frame / fps;
    drawSampleFrame(ctx, sampleId, time, width, height);

    if (onProgress && frame % 15 === 0) {
      onProgress(Math.round((frame / totalFrames) * 100));
    }
    // Yield to let canvasStream capture
    await new Promise((r) => setTimeout(r, 1000 / fps));
  }

  if (onProgress) onProgress(100);

  recorder.stop();
  if (audioContext && audioContext.state !== 'closed') {
    audioContext.close().catch(() => {});
  }

  const blob = await recordingPromise;
  const url = URL.createObjectURL(blob);

  return {
    blob,
    url,
    width,
    height,
    duration: durationSec,
  };
}

function playSampleAudio(
  ctx: AudioContext,
  dest: MediaStreamAudioDestinationNode,
  durationSec: number
) {
  const bpm = 120;
  const beatInterval = 60 / bpm; // 0.5s
  const totalBeats = Math.floor(durationSec / beatInterval);

  const notes = [261.63, 329.63, 392.0, 523.25, 440.0, 349.23]; // C, E, G, C2, A, F

  for (let i = 0; i < totalBeats; i++) {
    const startTime = ctx.currentTime + i * beatInterval;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = i % 2 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(notes[i % notes.length], startTime);

    gain.gain.setValueAtTime(0.12, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);

    osc.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + 0.4);
  }
}

function drawSampleFrame(
  ctx: CanvasRenderingContext2D,
  sampleId: string,
  time: number,
  width: number,
  height: number
) {
  if (sampleId === 'tiktok_reels') {
    // Vertical TikTok-style vibrant sunset & dancers aesthetic
    const grad = ctx.createLinearGradient(0, 0, width, height);
    const shift = Math.sin(time * 1.5) * 0.2;
    grad.addColorStop(0, '#090d16');
    grad.addColorStop(0.3 + shift, '#311042');
    grad.addColorStop(0.7, '#6b114d');
    grad.addColorStop(1, '#ff5e62');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Dynamic animated glowing particles / shapes
    for (let i = 0; i < 18; i++) {
      const px = (width * 0.15 + (i * 73 + time * 60)) % width;
      const py = (height * 0.2 + (Math.sin(time * 2 + i) * 120) + (i * 45)) % height;
      const radius = 6 + (i % 5) * 4;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.15 + (i % 3) * 0.1})`;
      ctx.fill();
    }

    // Central pulsing music wave graphic
    const barCount = 20;
    const barWidth = 10;
    const startX = width / 2 - (barCount * (barWidth + 4)) / 2;
    for (let b = 0; b < barCount; b++) {
      const wave = Math.abs(Math.sin(time * 4 + b * 0.4));
      const barH = 30 + wave * 130;
      const bx = startX + b * (barWidth + 4);
      const by = height * 0.5 - barH / 2;

      ctx.fillStyle = b % 2 === 0 ? '#00f2fe' : '#4facfe';
      ctx.beginPath();
      ctx.roundRect(bx, by, barWidth, barH, 4);
      ctx.fill();
    }

    // Video Subject Title
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SUNSET CHILL VIBES', width / 2, height * 0.35);

    ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fillText(`Recorded clip • ${time.toFixed(1)}s`, width / 2, height * 0.39);

    // ==========================================
    // EXPLICIT TIKTOK WATERMARK 1 (Top-Left)
    // ==========================================
    const wm1X = width * 0.06;
    const wm1Y = height * 0.06;
    const wm1W = width * 0.44;
    const wm1H = height * 0.055;

    // Watermark tag
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.roundRect(wm1X, wm1Y, wm1W, wm1H, 8);
    ctx.fill();

    // Watermark cyan/magenta offset effect (TikTok style)
    ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#00f2fe';
    ctx.fillText('♪ @creator_dan', wm1X + 11, wm1Y + wm1H / 2);
    ctx.fillStyle = '#fe0979';
    ctx.fillText('♪ @creator_dan', wm1X + 9, wm1Y + wm1H / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('♪ @creator_dan', wm1X + 10, wm1Y + wm1H / 2);
    ctx.restore();

    // ==========================================
    // EXPLICIT TIKTOK WATERMARK 2 (Bottom-Right)
    // ==========================================
    const wm2X = width * 0.52;
    const wm2Y = height * 0.86;
    const wm2W = width * 0.42;
    const wm2H = height * 0.055;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.roundRect(wm2X, wm2Y, wm2W, wm2H, 8);
    ctx.fill();

    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fe0979';
    ctx.fillText('TikTok • @creator_dan', wm2X + 11, wm2Y + wm2H / 2);
    ctx.fillStyle = '#00f2fe';
    ctx.fillText('TikTok • @creator_dan', wm2X + 9, wm2Y + wm2H / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('TikTok • @creator_dan', wm2X + 10, wm2Y + wm2H / 2);
    ctx.restore();

  } else if (sampleId === 'drone_landscape') {
    // 16:9 Landscape Drone Flyover with Horizon and Mountains
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#0f2027');
    grad.addColorStop(0.4, '#203a43');
    grad.addColorStop(0.7, '#2c5364');
    grad.addColorStop(1, '#0e181b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Glowing sun
    ctx.save();
    const sunX = width * 0.75 - time * 8;
    const sunY = height * 0.3;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 140);
    sunGrad.addColorStop(0, 'rgba(255, 230, 150, 0.9)');
    sunGrad.addColorStop(0.3, 'rgba(255, 170, 80, 0.4)');
    sunGrad.addColorStop(1, 'rgba(255, 100, 50, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 140, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Mountain silhouettes in motion
    ctx.fillStyle = '#11222b';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.7);
    ctx.lineTo(width * 0.2, height * 0.45);
    ctx.lineTo(width * 0.45, height * 0.65);
    ctx.lineTo(width * 0.7, height * 0.4);
    ctx.lineTo(width, height * 0.62);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Grid terrain overlay
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.15)';
    ctx.lineWidth = 1;
    const horizon = height * 0.62;
    for (let g = 0; g < 12; g++) {
      const y = horizon + Math.pow(g / 11, 2) * (height - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Title HUD
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('NORWAY FJORDS FLYOVER 4K', 40, 50);

    // ==========================================
    // EXPLICIT CAMERA WATERMARK (Bottom-Left)
    // ==========================================
    const bW = width * 0.32;
    const bH = height * 0.08;
    const bX = width * 0.04;
    const bY = height * 0.86;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.beginPath();
    ctx.roundRect(bX, bY, bW, bH, 6);
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(bX + 16, bY + bH / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(`DJI_OSMO_4K • 2026-12-18 10:24:${Math.floor(time * 10).toString().padStart(2, '0')}`, bX + 28, bY + bH / 2);
    ctx.restore();

    // ==========================================
    // CENTER WATERMARK STAMP
    // ==========================================
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-0.1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.font = '800 36px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PREVIEW STOCK FOOTAGE', 0, 0);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.lineWidth = 1;
    ctx.strokeText('PREVIEW STOCK FOOTAGE', 0, 0);
    ctx.restore();

  } else {
    // Podcast / Tech Review Vlog
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    // Studio lighting backdrop
    const grad = ctx.createRadialGradient(width * 0.4, height * 0.4, 40, width * 0.4, height * 0.4, 400);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.6, '#0f172a');
    grad.addColorStop(1, '#020617');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Animated sound wave ring around avatar
    const cx = width * 0.35;
    const cy = height * 0.5;
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 75 + Math.sin(time * 5) * 8, 0, Math.PI * 2);
    ctx.stroke();

    // Speaker avatar
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.arc(cx, cy, 70, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e0e7ff';
    ctx.font = '700 48px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎙️', cx, cy);

    // Audio frequency meter
    const eqCount = 14;
    for (let e = 0; e < eqCount; e++) {
      const eqH = 20 + Math.abs(Math.sin(time * 6 + e * 0.7)) * 80;
      const ex = width * 0.55 + e * 18;
      const ey = height * 0.5 - eqH / 2;
      ctx.fillStyle = '#818cf8';
      ctx.beginPath();
      ctx.roundRect(ex, ey, 10, eqH, 3);
      ctx.fill();
    }

    // Title
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TECH TALK DAILY PODCAST', width * 0.55, height * 0.32);

    // ==========================================
    // TOP-RIGHT CHANNEL LOGO WATERMARK
    // ==========================================
    const cW = width * 0.28;
    const cH = height * 0.08;
    const cX = width * 0.68;
    const cY = height * 0.05;

    ctx.save();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.beginPath();
    ctx.roundRect(cX, cY, cW, cH, 6);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▶ STREAM_APP_WATERMARK', cX + cW / 2, cY + cH / 2);
    ctx.restore();
  }
}
