import React, { useState } from 'react';
import { SAMPLE_OPTIONS, SampleVideoOption, generateSampleVideoBlob } from '../utils/sampleVideos';
import { Sparkles, Loader2, Play, Check } from 'lucide-react';
import { WatermarkZone } from '../types/editor';

interface SampleClipsPanelProps {
  onLoadVideo: (data: {
    url: string;
    name: string;
    width: number;
    height: number;
    duration: number;
    presetZones?: WatermarkZone[];
  }) => void;
}

export const SampleClipsPanel: React.FC<SampleClipsPanelProps> = ({ onLoadVideo }) => {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);

  const handleSelect = async (sample: SampleVideoOption) => {
    try {
      setLoadingId(sample.id);
      setLoadProgress(10);

      const res = await generateSampleVideoBlob(sample.id, (p) => {
        setLoadProgress(p);
      });

      const presetZones: WatermarkZone[] = sample.recommendedWatermarkZones.map((z, idx) => ({
        id: `wm_preset_${Date.now()}_${idx}`,
        name: z.name,
        type: z.type,
        x: z.x,
        y: z.y,
        width: z.width,
        height: z.height,
        blurStrength: 20,
        mosaicSize: 14,
        inpaintDirection: 'auto',
        solidColor: '#000000',
        solidOpacity: 0.9,
        solidRadius: 8,
        text: z.text || '@mybrand',
        textColor: '#ffffff',
        textBgColor: '#000000',
        fontSize: 16,
        fontWeight: 'bold',
        fontFamily: '"Plus Jakarta Sans", sans-serif',
        startTime: 0,
        endTime: res.duration,
        isActive: true,
      }));

      onLoadVideo({
        url: res.url,
        name: `${sample.title}.webm`,
        width: res.width,
        height: res.height,
        duration: res.duration,
        presetZones,
      });
    } catch (err) {
      console.error('Error generating sample video:', err);
    } finally {
      setLoadingId(null);
      setLoadProgress(0);
    }
  };

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="bg-gradient-to-r from-indigo-950/60 to-violet-950/60 border border-indigo-500/30 rounded-xl p-3">
        <div className="flex items-center gap-2 mb-1 text-indigo-300 font-semibold text-xs">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Instant Watermark Test Clips</span>
        </div>
        <p className="text-xs text-neutral-400">
          Click any clip below to instantly generate and load a video with real watermarks and pre-aligned removal boxes!
        </p>
      </div>

      <div className="flex flex-col gap-2.5">
        {SAMPLE_OPTIONS.map((sample) => {
          const isLoading = loadingId === sample.id;
          return (
            <div
              key={sample.id}
              className="bg-neutral-900/60 hover:bg-neutral-800/60 border border-neutral-800/80 rounded-xl p-3 transition-all flex flex-col gap-2"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white mb-0.5">{sample.title}</h4>
                  <div className="flex items-center gap-2 text-[11px] text-neutral-400">
                    <span className="text-indigo-400 font-medium">{sample.category}</span>
                    <span>·</span>
                    <span>{sample.recommendedWatermarkZones.length} watermarks included</span>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-neutral-400 leading-relaxed bg-neutral-950/40 p-2 rounded-lg border border-neutral-800/40">
                <span className="text-neutral-500 font-medium">Watermark: </span>
                {sample.watermarkDescription}
              </p>

              <button
                onClick={() => handleSelect(sample)}
                disabled={isLoading}
                className="w-full py-2 px-3 rounded-lg bg-neutral-800 hover:bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-300" />
                    <span>Synthesizing Video ({loadProgress}%)...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Load & Auto-Erase Watermarks</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
