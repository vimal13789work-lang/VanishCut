import React, { useState } from 'react';
import {
  X,
  Keyboard,
  Play,
  Scissors,
  Droplet,
  Sparkles,
  Camera,
  SplitSquareVertical,
  Upload,
  Trash2,
  Undo2,
  Redo2,
  Volume2,
  Download,
  Search,
} from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutItem {
  keys: string[];
  description: string;
  category: 'Playback' | 'Editing & Trimming' | 'Erase & Overlays' | 'Project & App';
}

const SHORTCUTS: ShortcutItem[] = [
  // Playback
  { keys: ['Space'], description: 'Toggle video Play / Pause', category: 'Playback' },
  { keys: ['K'], description: 'Pause / Stop playback (Standard NLE)', category: 'Playback' },
  { keys: ['J'], description: 'Rewind / Shuttle backward 1s', category: 'Playback' },
  { keys: ['L'], description: 'Fast forward / Shuttle forward 1s', category: 'Playback' },
  { keys: ['←'], description: 'Seek backward 1 second', category: 'Playback' },
  { keys: ['→'], description: 'Seek forward 1 second', category: 'Playback' },
  { keys: ['Shift', '←'], description: 'Seek backward 5 seconds', category: 'Playback' },
  { keys: ['Shift', '→'], description: 'Seek forward 5 seconds', category: 'Playback' },
  { keys: ['Alt', '←'], description: 'Step backward 1 frame (1/30s)', category: 'Playback' },
  { keys: ['Alt', '→'], description: 'Step forward 1 frame (1/30s)', category: 'Playback' },
  { keys: ['M'], description: 'Toggle audio Mute / Unmute', category: 'Playback' },

  // Editing & Trimming
  { keys: ['S'], description: 'Split video at current playhead position', category: 'Editing & Trimming' },
  { keys: ['Ctrl', 'B'], description: 'Split video at playhead (CapCut mode)', category: 'Editing & Trimming' },
  { keys: ['I'], description: 'Set In-Point (Trim Start) to current playhead', category: 'Editing & Trimming' },
  { keys: ['O'], description: 'Set Out-Point (Trim End) to current playhead', category: 'Editing & Trimming' },
  { keys: ['Q'], description: 'Ripple trim start edge to playhead', category: 'Editing & Trimming' },
  { keys: ['W'], description: 'Ripple trim end edge to playhead', category: 'Editing & Trimming' },
  { keys: ['F'], description: 'Drop timeline chapter marker flag at playhead', category: 'Editing & Trimming' },
  { keys: ['Delete'], description: 'Delete selected watermark zone or overlay layer', category: 'Editing & Trimming' },
  { keys: ['Backspace'], description: 'Delete selected watermark zone or overlay layer', category: 'Editing & Trimming' },
  { keys: ['Ctrl', 'D'], description: 'Duplicate currently selected watermark box', category: 'Editing & Trimming' },
  { keys: ['Ctrl', 'Z'], description: 'Undo last editing action', category: 'Editing & Trimming' },
  { keys: ['Ctrl', 'Y'], description: 'Redo previously undone action', category: 'Editing & Trimming' },
  { keys: ['Ctrl', 'Shift', 'Z'], description: 'Redo previously undone action (Mac)', category: 'Editing & Trimming' },

  // Erase & Overlays
  { keys: ['N'], description: 'Add new Watermark Erase / Blur Box', category: 'Erase & Overlays' },
  { keys: ['C'], description: 'Toggle Before / After Split Compare slider', category: 'Erase & Overlays' },
  { keys: ['P'], description: 'Capture & save pristine clean frame snapshot', category: 'Erase & Overlays' },
  { keys: ['Right Click'], description: 'Open Context Menu at video location', category: 'Erase & Overlays' },

  // Project & App
  { keys: ['Ctrl', 'K'], description: 'Open Quick Command Palette (80+ 1-click actions & presets)', category: 'Project & App' },
  { keys: ['Ctrl', ','], description: 'Open Studio Preferences, 9 Themes & Offline Cache', category: 'Project & App' },
  { keys: ['Shift', 'M'], description: 'Open 1-Click Video Recipes & Macros', category: 'Project & App' },
  { keys: ['U'], description: 'Open Upload / Replace Video dialog', category: 'Project & App' },
  { keys: ['E'], description: 'Open Export Video modal', category: 'Project & App' },
  { keys: ['?'], description: 'Toggle Keyboard Shortcuts Guide', category: 'Project & App' },
  { keys: ['Esc'], description: 'Close active modal / deselect layer', category: 'Project & App' },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  if (!isOpen) return null;

  const categories = ['All', 'Playback', 'Editing & Trimming', 'Erase & Overlays', 'Project & App'];

  const filteredShortcuts = SHORTCUTS.filter((s) => {
    const matchesSearch =
      search === '' ||
      s.description.toLowerCase().includes(search.toLowerCase()) ||
      s.keys.some((k) => k.toLowerCase().includes(search.toLowerCase()));

    const matchesCategory = selectedCategory === 'All' || s.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150 text-neutral-100 max-h-[90vh] flex flex-col font-['Plus_Jakarta_Sans',sans-serif]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-800 pb-4 mb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                Studio Keyboard Shortcuts
              </h3>
              <p className="text-xs text-neutral-400">
                Speed up editing with pro NLE key bindings & quick gestures
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-white rounded-xl hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Category Filter */}
        <div className="flex flex-col sm:flex-row gap-2 mb-4 shrink-0">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shortcuts (e.g. split, seek, erase)..."
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-neutral-950 border border-neutral-800/80 text-neutral-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Shortcuts List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
          {filteredShortcuts.length === 0 ? (
            <div className="text-center py-8 text-neutral-500 text-xs">
              No shortcuts found matching &ldquo;{search}&rdquo;
            </div>
          ) : (
            filteredShortcuts.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-950/60 border border-neutral-800/70 hover:border-neutral-700 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-neutral-200">{item.description}</span>
                  <span className="text-[10px] text-neutral-500 px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800 hidden sm:inline">
                    {item.category}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {item.keys.map((key, kIdx) => (
                    <React.Fragment key={kIdx}>
                      <kbd className="px-2 py-1 text-xs font-mono font-semibold bg-neutral-900 border border-neutral-700/80 rounded-lg text-indigo-300 shadow-sm min-w-[28px] text-center">
                        {key}
                      </kbd>
                      {kIdx < item.keys.length - 1 && (
                        <span className="text-neutral-500 text-xs">+</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer tip */}
        <div className="mt-4 pt-3 border-t border-neutral-800/80 flex items-center justify-between text-[11px] text-neutral-400 shrink-0">
          <span>
            Tip: Press <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-neutral-950 border border-neutral-800 rounded text-neutral-300">?</kbd> at any time to open this guide.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-xl font-semibold transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
