import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Droplet,
  Sparkles,
  Grid3X3,
  Square,
  Crop,
  Sliders,
  Wand2,
  Volume2,
  VolumeX,
  Gauge,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Scissors,
  Camera,
  SplitSquareVertical,
  Maximize,
  Film,
  Zap,
  Bookmark,
  ChevronRight,
  Shield,
  Download,
  Clock,
  Palette,
  X,
  ArrowUp,
  ArrowDown,
  CornerDownLeft,
} from 'lucide-react';

export interface CommandAction {
  id: string;
  title: string;
  subtitle?: string;
  category:
    | 'Erase & Watermarks'
    | 'Aspect Ratios'
    | 'Color Grades'
    | 'Visual FX'
    | 'Audio & EQ'
    | 'Speed & Time'
    | 'Transforms'
    | 'Canvas Backdrop'
    | 'Tools & Export';
  keywords: string[];
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
  execute: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  actions: CommandAction[];
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  actions,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((act) => {
      const inTitle = act.title.toLowerCase().includes(q);
      const inSub = act.subtitle ? act.subtitle.toLowerCase().includes(q) : false;
      const inCat = act.category.toLowerCase().includes(q);
      const inKey = act.keywords.some((k) => k.toLowerCase().includes(q));
      return inTitle || inSub || inCat || inKey;
    });
  }, [actions, query]);

  // Keep selected index within bounds
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredActions.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredActions.length) % Math.max(1, filteredActions.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredActions[selectedIndex]) {
        filteredActions[selectedIndex].execute();
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  // Scroll active item into view
  useEffect(() => {
    if (!listRef.current) return;
    const selectedEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`) as HTMLElement;
    if (selectedEl) {
      selectedEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-start justify-center p-3 sm:p-6 pt-[8vh] sm:pt-[12vh] animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-neutral-900 border border-neutral-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-neutral-100 font-['Plus_Jakarta_Sans',sans-serif] animate-in zoom-in-95 duration-100"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3 border-b border-neutral-800 bg-neutral-950/70 gap-3">
          <Search className="w-5 h-5 text-indigo-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type any command (e.g., 'blur', '9:16', 'vocal', 'teal', 'split', 'censor')..."
            className="w-full bg-transparent text-sm sm:text-base text-white placeholder-neutral-500 focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 text-neutral-500 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-neutral-800 text-neutral-400 rounded border border-neutral-700">
            Esc
          </kbd>
        </div>

        {/* Action Results List */}
        <div
          ref={listRef}
          className="max-h-[55vh] sm:max-h-[60vh] overflow-y-auto p-2 space-y-1 custom-scrollbar"
        >
          {filteredActions.length === 0 ? (
            <div className="text-center py-10 text-neutral-500 text-xs sm:text-sm">
              No actions found matching &ldquo;{query}&rdquo;
            </div>
          ) : (
            filteredActions.map((action, idx) => {
              const isSelected = idx === selectedIndex;
              const Icon = action.icon;

              return (
                <div
                  key={action.id}
                  data-index={idx}
                  onClick={() => {
                    action.execute();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'hover:bg-neutral-800/80 text-neutral-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-1.5 rounded-lg shrink-0 ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-neutral-950 text-indigo-400 border border-neutral-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <div className="text-xs sm:text-sm font-semibold truncate flex items-center gap-2">
                        <span>{action.title}</span>
                        {action.subtitle && (
                          <span
                            className={`text-[11px] truncate hidden sm:inline ${
                              isSelected ? 'text-indigo-200' : 'text-neutral-500'
                            }`}
                          >
                            · {action.subtitle}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] uppercase font-bold tracking-wider ${
                          isSelected ? 'text-indigo-200' : 'text-neutral-500'
                        }`}
                      >
                        {action.category}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    {action.shortcut && (
                      <kbd
                        className={`px-1.5 py-0.5 text-[10px] font-mono rounded border ${
                          isSelected
                            ? 'bg-white/20 border-white/30 text-white'
                            : 'bg-neutral-950 border-neutral-800 text-neutral-400'
                        }`}
                      >
                        {action.shortcut}
                      </kbd>
                    )}
                    {isSelected && (
                      <CornerDownLeft className="w-3.5 h-3.5 text-white opacity-80" />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Navigation Tip */}
        <div className="px-4 py-2 border-t border-neutral-800 bg-neutral-950/70 flex items-center justify-between text-[11px] text-neutral-500">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1 py-0.2 bg-neutral-800 rounded font-mono text-[9px] text-neutral-400">↑</kbd>
              <kbd className="px-1 py-0.2 bg-neutral-800 rounded font-mono text-[9px] text-neutral-400">↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.2 bg-neutral-800 rounded font-mono text-[9px] text-neutral-400">↵</kbd>
              Execute in 1 click
            </span>
          </div>
          <span className="font-mono text-neutral-400">
            {filteredActions.length} Actions Available
          </span>
        </div>
      </div>
    </div>
  );
};
