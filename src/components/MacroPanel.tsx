import React, { useState, useMemo } from 'react';
import {
  Zap,
  Smartphone,
  Maximize,
  Film,
  Shield,
  Volume2,
  Camera,
  Minimize2,
  Split,
  Plus,
  Trash2,
  Check,
  Sparkles,
  Sliders,
  Bookmark,
  ChevronRight,
  Play,
  RotateCcw,
  Sun,
  Flame,
  Radio,
  Tv,
  Scissors,
  Search,
  X,
} from 'lucide-react';
import { CustomMacro, MacroCategory, MacroRecipe } from '../types/editor';
import { PREDEFINED_MACROS } from '../utils/predefinedMacros';

interface MacroPanelProps {
  onApplyMacro: (macro: MacroRecipe) => void;
  onApplyCustomMacro: (macro: CustomMacro) => void;
  onSaveCurrentAsMacro: (name: string, description: string) => void;
  customMacros: CustomMacro[];
  onDeleteCustomMacro: (id: string) => void;
  currentTime: number;
  duration: number;
}

const CATEGORY_TABS: { id: MacroCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All Recipes' },
  { id: 'social', label: 'Social & Shorts' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'creative', label: 'Retro & FX' },
  { id: 'audio', label: 'Audio EQ' },
  { id: 'utility', label: 'Quick Utility' },
];

function getCategoryIcon(iconName: string) {
  switch (iconName) {
    case 'Smartphone':
      return Smartphone;
    case 'Maximize':
      return Maximize;
    case 'Film':
      return Film;
    case 'Shield':
      return Shield;
    case 'Volume2':
      return Volume2;
    case 'Camera':
      return Camera;
    case 'Minimize2':
      return Minimize2;
    case 'Split':
      return Split;
    case 'Sun':
      return Sun;
    case 'Flame':
      return Flame;
    case 'Radio':
      return Radio;
    case 'Tv':
      return Tv;
    case 'Scissors':
      return Scissors;
    case 'Sparkles':
      return Sparkles;
    case 'Zap':
    default:
      return Zap;
  }
}

export const MacroPanel: React.FC<MacroPanelProps> = ({
  onApplyMacro,
  onApplyCustomMacro,
  onSaveCurrentAsMacro,
  customMacros,
  onDeleteCustomMacro,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<MacroCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [justAppliedId, setJustAppliedId] = useState<string | null>(null);
  const [isCreatingCustom, setIsCreatingCustom] = useState<boolean>(false);
  const [customMacroName, setCustomMacroName] = useState<string>('');
  const [customMacroDesc, setCustomMacroDesc] = useState<string>('');

  // Pre-calculate category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: PREDEFINED_MACROS.length };
    PREDEFINED_MACROS.forEach((m) => {
      counts[m.category] = (counts[m.category] || 0) + 1;
    });
    return counts;
  }, []);

  const filteredMacros = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return PREDEFINED_MACROS.filter((macro) => {
      const matchesCategory =
        selectedCategory === 'all' || macro.category === selectedCategory;
      if (!matchesCategory) return false;

      if (!query) return true;
      const inName = macro.name.toLowerCase().includes(query);
      const inTagline = macro.tagline.toLowerCase().includes(query);
      const inDesc = macro.description.toLowerCase().includes(query);
      const inActions = macro.actionsSummary.some((a) => a.toLowerCase().includes(query));
      return inName || inTagline || inDesc || inActions;
    });
  }, [selectedCategory, searchQuery]);

  const handleRunMacro = (macro: MacroRecipe) => {
    setJustAppliedId(macro.id);
    onApplyMacro(macro);
    setTimeout(() => {
      setJustAppliedId(null);
    }, 1800);
  };

  const handleRunCustom = (macro: CustomMacro) => {
    setJustAppliedId(macro.id);
    onApplyCustomMacro(macro);
    setTimeout(() => {
      setJustAppliedId(null);
    }, 1800);
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customMacroName.trim()) return;
    onSaveCurrentAsMacro(
      customMacroName.trim(),
      customMacroDesc.trim() || 'Custom workflow saved from current video session'
    );
    setCustomMacroName('');
    setCustomMacroDesc('');
    setIsCreatingCustom(false);
  };

  return (
    <div className="space-y-4 text-neutral-200">
      {/* Header Banner */}
      <div className="p-4 bg-gradient-to-r from-amber-950/40 via-indigo-950/40 to-neutral-900 rounded-xl border border-amber-500/30">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/20 text-amber-400 rounded-lg border border-amber-500/30">
              <Zap className="w-5 h-5 fill-amber-400/20" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white tracking-wide">
                  1-Click Video Recipes & Macros
                </h3>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  {PREDEFINED_MACROS.length} Presets
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Automate multi-step compound workflows in 1 tap: crop, watermark covers, EQ & color grade.
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsCreatingCustom(!isCreatingCustom)}
            className="text-xs px-2.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-lg border border-neutral-700 flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Save Custom</span>
          </button>
        </div>

        {/* Custom Macro Creator Form */}
        {isCreatingCustom && (
          <form
            onSubmit={handleCreateCustom}
            className="mt-3.5 pt-3.5 border-t border-neutral-800/80 space-y-2.5"
          >
            <div className="text-xs font-semibold text-neutral-300">
              Snapshot Current Canvas & Settings into Custom Macro
            </div>
            <input
              type="text"
              placeholder="Macro Name (e.g., My Twitch Highlight Preset)"
              value={customMacroName}
              onChange={(e) => setCustomMacroName(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-neutral-950 border border-neutral-700 rounded-lg text-white focus:outline-none focus:border-amber-400"
              autoFocus
            />
            <input
              type="text"
              placeholder="Short Description / Tagline (optional)"
              value={customMacroDesc}
              onChange={(e) => setCustomMacroDesc(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-neutral-950 border border-neutral-700 rounded-lg text-white focus:outline-none focus:border-amber-400"
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsCreatingCustom(false)}
                className="px-2.5 py-1 text-xs text-neutral-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!customMacroName.trim()}
                className="px-3 py-1 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-neutral-950 rounded-lg disabled:opacity-50"
              >
                Save Preset
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Fast Search & Filter Input */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search recipes (e.g., tiktok, 9:16, grain, blur, vocal, anime)..."
          className="w-full bg-neutral-950 border border-neutral-800 rounded-xl pl-8 pr-8 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-500 transition-colors"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white p-0.5"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Category Filter Chips with Dynamic Count Badges */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {CATEGORY_TABS.map((cat) => {
          const isActive = selectedCategory === cat.id;
          const count = categoryCounts[cat.id] || 0;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-all flex items-center gap-1.5 ${
                isActive
                  ? 'bg-amber-500 text-neutral-950 shadow-md font-bold'
                  : 'bg-neutral-900 text-neutral-400 hover:text-white hover:bg-neutral-800 border border-neutral-800'
              }`}
            >
              <span>{cat.label}</span>
              <span
                className={`text-[10px] font-mono px-1 py-0.2 rounded ${
                  isActive ? 'bg-neutral-950/30 text-neutral-950' : 'bg-neutral-800 text-neutral-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Empty Search State */}
      {filteredMacros.length === 0 && (
        <div className="p-8 text-center bg-neutral-950/60 rounded-xl border border-neutral-800/80">
          <p className="text-xs text-neutral-400 mb-2">
            No recipes matching &ldquo;{searchQuery}&rdquo;
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
            }}
            className="text-xs text-amber-400 hover:underline font-semibold"
          >
            Show all {PREDEFINED_MACROS.length} macros
          </button>
        </div>
      )}

      {/* Predefined Macro Cards Grid */}
      <div className="space-y-3">
        {filteredMacros.map((macro) => {
          const Icon = getCategoryIcon(macro.iconName);
          const isJustApplied = justAppliedId === macro.id;

          return (
            <div
              key={macro.id}
              className={`p-3.5 rounded-xl border transition-all ${
                isJustApplied
                  ? 'bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-400'
                  : 'bg-neutral-900/80 hover:bg-neutral-900 border-neutral-800 hover:border-neutral-700'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-lg border shrink-0 mt-0.5 ${
                      macro.badgeColor || 'text-amber-400 bg-amber-950/40 border-amber-500/30'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-xs font-bold text-white tracking-wide">
                        {macro.name}
                      </h4>
                      <span className="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400 border border-neutral-700">
                        {macro.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-300/80 font-medium mt-0.5">
                      {macro.tagline}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => handleRunMacro(macro)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg shrink-0 flex items-center gap-1.5 transition-all shadow-md active:scale-95 ${
                    isJustApplied
                      ? 'bg-emerald-500 text-neutral-950'
                      : 'bg-amber-500 hover:bg-amber-400 text-neutral-950 hover:shadow-amber-500/20'
                  }`}
                  title="Run this compound macro"
                >
                  {isJustApplied ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Applied!</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Run</span>
                    </>
                  )}
                </button>
              </div>

              {/* Description */}
              <p className="text-[11px] text-neutral-400 mt-2 leading-relaxed">
                {macro.description}
              </p>

              {/* Action Bullets Checklist */}
              <div className="mt-3 pt-2.5 border-t border-neutral-800/80 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] text-neutral-300">
                {macro.actionsSummary.map((action, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-amber-400 shrink-0" />
                    <span className="truncate">{action}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* User Custom Saved Macros */}
      {customMacros.length > 0 && (
        <div className="pt-4 border-t border-neutral-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-cyan-400" />
              <h4 className="text-xs font-bold text-white tracking-wide uppercase">
                Your Custom Macros ({customMacros.length})
              </h4>
            </div>
          </div>

          <div className="space-y-2">
            {customMacros.map((macro) => {
              const isJustApplied = justAppliedId === macro.id;
              return (
                <div
                  key={macro.id}
                  className="p-3 bg-neutral-900 border border-neutral-800 hover:border-neutral-700 rounded-xl flex items-center justify-between gap-3"
                >
                  <div>
                    <h5 className="text-xs font-bold text-white">{macro.name}</h5>
                    <p className="text-[10px] text-neutral-400">{macro.description}</p>
                    <span className="text-[9px] text-neutral-500">
                      Saved {new Date(macro.timestamp).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleRunCustom(macro)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1 transition-all ${
                        isJustApplied
                          ? 'bg-emerald-500 text-neutral-950'
                          : 'bg-cyan-500 hover:bg-cyan-400 text-neutral-950'
                      }`}
                    >
                      {isJustApplied ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Applied</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Apply</span>
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => onDeleteCustomMacro(macro.id)}
                      className="p-1.5 text-neutral-500 hover:text-rose-400 hover:bg-neutral-800 rounded-lg transition-colors"
                      title="Delete custom macro"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
