export type SystemTier = 'low' | 'mid' | 'high' | 'ultra';

export interface CodecSupport {
  mp4Avc: boolean;
  webmVp9: boolean;
  webmVp8: boolean;
  opusAudio: boolean;
  aacAudio: boolean;
}

export interface SystemSpecs {
  cpuCores: number;
  ramGb: number;
  gpuRenderer: string;
  codecs: CodecSupport;
  benchmarkFps: number;
  tier: SystemTier;
  recommendedResolution: '720p' | '1080p' | '2k' | '4k';
  recommendedFps: 24 | 30 | 60;
  maxRecommendedMergeClips: number;
  suggestions: string[];
}

export interface UserSystemOverride {
  forceTier?: SystemTier;
  targetMaxMemoryMb?: number;
  preferredCodec?: 'mp4' | 'webm';
  enableHighFps?: boolean;
}

export interface VideoClipItem {
  id: string;
  name: string;
  url: string;
  duration: number;
  width: number;
  height: number;
  sizeBytes?: number;
  trimStart: number;
  trimEnd: number;
  transition: 'none' | 'crossfade' | 'fade_black';
  transitionDuration: number; // 0.5s to 2s
}

export interface SplitSegment {
  id: string;
  name: string;
  startTime: number;
  endTime: number;
  duration: number;
}

export interface ActiveTaskProgress {
  taskType: 'export' | 'merge' | 'split' | 'compress' | 'resize';
  taskTitle: string;
  isProcessing: boolean;
  progress: number; // 0 to 100
  elapsedSeconds: number;
  etaSeconds: number;
  currentStepMessage: string;
  currentFrame?: number;
  totalFrames?: number;
  outputBlob?: Blob;
  outputUrl?: string;
  outputFilename?: string;
  outputParts?: Array<{ url: string; filename: string; duration: number; sizeBytes?: number }>;
  originalSizeBytes?: number;
  finalSizeBytes?: number;
  error?: string;
}
