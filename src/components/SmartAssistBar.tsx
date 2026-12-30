import React, { useState } from 'react';
import {
  AspectRatioOption,
  CropRegion,
  FilterPreset,
  VideoFilters,
} from '../types/editor';
import { FrameTelemetry } from '../utils/autoVideoAnalyzer';
import {
  inspectMediaFileMetadata,
  suggestSceneCategoryGrades,
} from '../utils/autoUxEngine';
import { Sparkles, Wand2, Scissors, Send, SlidersHorizontal } from 'lucide-react';

interface SmartAssistBarProps {
  videoName: string;
  videoWidth: number;
  videoHeight: number;
  duration: number;
  crop: CropRegion;
  telemetry: FrameTelemetry | null;
  onApplyQuickOrientationFlip: (target: AspectRatioOption) => void;
  onApplySceneGrade: (partial: Partial<VideoFilters>, label: string) => void;
  onAutoSceneCutMarkers: () => void;
  onRunNaturalLanguagePrompt: (prompt: string) => void;
  onDismissOrientationNotice?: () => void;
}

export const SmartAssistBar: React.FC<SmartAssistBarProps> = ({
  videoName,
  videoWidth,
  videoHeight,
  duration,
  crop,
  telemetry,
  onApplyQuickOrientationFlip,
  onApplySceneGrade,
  onAutoSceneCutMarkers,
  onRunNaturalLanguagePrompt,
}) => {
  const [promptInput, setPromptInput] = useState('');
  const [dismissMismatch, setDismissMismatch] = useState(false);

  const inspection = inspectMediaFileMetadata(
    videoName,
    videoWidth,
    videoHeight,
    duration,
    crop.aspectRatio
  );

  const presetLabelMap: Record<FilterPreset, string> = {
    normal: 'Neutral Studio',
    vivid: 'Vivid Social Pop',
    warm: 'Golden Warm',
    teal_orange: 'Teal & Orange',
    cyberpunk: 'Neon Cyber',
    vintage: 'Retro Analog',
    noir: 'Noir Monochrome',
    sunset: 'Sunset Glow',
    y2k: 'Y2K Crisp',
    anime: 'Anime Cel',
    glitch: 'Glitch Pop',
    cold_steel: 'Cold Steel',
  };

  const gradeSuggestion = telemetry ? suggestSceneCategoryGrades(telemetry) : null;
  const sceneGrades = gradeSuggestion
    ? gradeSuggestion.recommendedPresets.map((preset) => ({
        id: preset,
        label: presetLabelMap[preset] || preset,
        reason: gradeSuggestion.reason,
        filters: {
          preset,
          ...(gradeSuggestion.nightRecoverySuggested ? { brightness: 112, lift: 12 } : {}),
          ...(gradeSuggestion.highlightRollOffSuggested ? { hdrRollOff: 35 } : {}),
        } as Partial<VideoFilters>,
      }))
    : [];
  const recommendedTarget: AspectRatioOption = inspection.isPortrait ? '9:16' : '16:9';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = promptInput.trim();
    if (!clean) return;
    onRunNaturalLanguagePrompt(clean);
    setPromptInput('');
  };

  return (
    <div className="w-full px-2 sm:px-3 pt-2 pb-1 shrink-0 z-20">
      <div className="bg-neutral-900/75 border border-neutral-800 rounded-xl px-2.5 py-2 flex flex-col xl:flex-row xl:items-center gap-2 text-xs">
        {/* Contextual Auto-Suggestions */}
        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
          <span className="text-[11px] font-semibold text-neutral-400 flex items-center gap-1 shrink-0 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            Smart Assist
          </span>

          {inspection.orientationMismatchPrompt && !dismissMismatch && (
            <div className="flex items-center gap-1.5 bg-neutral-950 border border-indigo-500/40 rounded-lg px-2 py-1 text-[11px] text-indigo-200">
              <span className="truncate max-w-[230px]">{inspection.orientationMismatchPrompt}</span>
              <button
                onClick={() => {
                  onApplyQuickOrientationFlip(recommendedTarget);
                  setDismissMismatch(true);
                }}
                className="px-1.5 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shrink-0"
              >
                Switch {recommendedTarget}
              </button>
              <button
                onClick={() => setDismissMismatch(true)}
                className="text-neutral-500 hover:text-neutral-200 px-1"
                title="Dismiss"
              >
                x
              </button>
            </div>
          )}

          {inspection.vfrRiskWarning && (
            <span className="text-[11px] text-amber-300/90 font-medium truncate max-w-[260px]">
              {inspection.vfrRiskWarning}
            </span>
          )}

          {sceneGrades.slice(0, 2).map((grade) => (
            <button
              key={grade.id}
              onClick={() => onApplySceneGrade(grade.filters, grade.label)}
              className="px-2 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-[11px] font-medium flex items-center gap-1 transition-colors"
              title={grade.reason}
            >
              <SlidersHorizontal className="w-3 h-3 text-emerald-400" />
              {grade.label}
            </button>
          ))}

          <button
            onClick={onAutoSceneCutMarkers}
            className="px-2 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-[11px] font-medium flex items-center gap-1 transition-colors"
            title="Scan clip for luminance scene cuts and stamp chapter markers"
          >
            <Scissors className="w-3 h-3 text-cyan-400" />
            Auto Scene Markers
          </button>
        </div>

        {/* Offline Natural-Language Recipe Compiler */}
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5 xl:w-[340px] shrink-0">
          <div className="relative flex-1">
            <Wand2 className="w-3.5 h-3.5 text-indigo-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder='Try: "moody 9:16 vocal boost under 8mb 15s"'
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-indigo-500 rounded-lg pl-8 pr-2.5 py-1.5 text-[11px] text-white placeholder:text-neutral-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!promptInput.trim()}
            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0"
            title="Compile prompt offline into instant timeline edits"
          >
            <Send className="w-3 h-3" />
            Run
          </button>
        </form>
      </div>
    </div>
  );
};
