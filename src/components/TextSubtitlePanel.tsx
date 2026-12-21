import React, { useState } from 'react';
import { SubtitleCue, SubtitleStyle, TextAnimationType, TextOverlayItem } from '../types/editor';
import {
  Type,
  Plus,
  Trash2,
  Sparkles,
  Layers,
  FileText,
  Download,
  Upload,
  Clock,
  Palette,
  Eye,
  EyeOff,
} from 'lucide-react';

interface TextSubtitlePanelProps {
  texts: TextOverlayItem[];
  onAddText: () => void;
  onUpdateText: (id: string, updates: Partial<TextOverlayItem>) => void;
  onDeleteText: (id: string) => void;
  selectedTextId: string | null;
  onSelectText: (id: string | null) => void;
  subtitles: SubtitleCue[];
  onChangeSubtitles: (cues: SubtitleCue[]) => void;
  subtitleStyle: SubtitleStyle;
  onChangeSubtitleStyle: (style: SubtitleStyle) => void;
  currentTime: number;
  duration: number;
}

const FONTS = [
  { id: '"Plus Jakarta Sans", sans-serif', label: 'Plus Jakarta Sans (Modern)' },
  { id: 'Anton, sans-serif', label: 'Anton (Impact Bold)' },
  { id: '"Bebas Neue", sans-serif', label: 'Bebas Neue (Condensed)' },
  { id: 'Montserrat, sans-serif', label: 'Montserrat (Geometric)' },
  { id: 'Oswald, sans-serif', label: 'Oswald (Clean Athletic)' },
  { id: 'Orbitron, sans-serif', label: 'Orbitron (Futuristic Sci-Fi)' },
  { id: 'Pacifico, cursive', label: 'Pacifico (Retro Brush)' },
  { id: '"Permanent Marker", cursive', label: 'Permanent Marker (Graffiti)' },
  { id: '"JetBrains Mono", monospace', label: 'JetBrains Mono (Coding Tech)' },
];

const ANIMATIONS: Array<{ id: TextAnimationType; label: string }> = [
  { id: 'none', label: 'Static' },
  { id: 'pop_bounce', label: 'Pop Bounce' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'pulse', label: 'Pulse Glow' },
  { id: 'slide_up', label: 'Slide Up' },
  { id: 'neon_glow', label: 'Neon Flicker' },
];

export const TextSubtitlePanel: React.FC<TextSubtitlePanelProps> = ({
  texts,
  onAddText,
  onUpdateText,
  onDeleteText,
  selectedTextId,
  onSelectText,
  subtitles,
  onChangeSubtitles,
  subtitleStyle,
  onChangeSubtitleStyle,
  currentTime,
  duration,
}) => {
  const [subTab, setSubTab] = useState<'text' | 'subtitles'>('text');
  const selectedText = texts.find((t) => t.id === selectedTextId);

  // Subtitle cue operations
  const handleAddSubtitleCue = () => {
    const newCue: SubtitleCue = {
      id: `cue_${Date.now()}`,
      startTime: Math.max(0, currentTime),
      endTime: Math.min(duration, currentTime + 2.5),
      text: 'New subtitle caption',
    };
    onChangeSubtitles([...subtitles, newCue]);
  };

  const handleUpdateSubtitleCue = (id: string, updates: Partial<SubtitleCue>) => {
    onChangeSubtitles(subtitles.map((c) => (c.id === id ? { ...c, ...updates } : c)));
  };

  const handleDeleteSubtitleCue = (id: string) => {
    onChangeSubtitles(subtitles.filter((c) => c.id !== id));
  };

  // Export SRT
  const handleExportSRT = () => {
    const formatSRTTime = (sec: number) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = Math.floor(sec % 60);
      const ms = Math.floor((sec % 1) * 1000);
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s
        .toString()
        .padStart(2, '0')},${ms.toString().padStart(3, '0')}`;
    };

    let srtContent = '';
    const sorted = [...subtitles].sort((a, b) => a.startTime - b.startTime);
    sorted.forEach((c, idx) => {
      srtContent += `${idx + 1}\n`;
      srtContent += `${formatSRTTime(c.startTime)} --> ${formatSRTTime(c.endTime)}\n`;
      srtContent += `${c.text}\n\n`;
    });

    const blob = new Blob([srtContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'captions.srt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* Sub-tab Navigation */}
      <div className="flex items-center gap-1 bg-neutral-900 p-1 rounded-xl border border-neutral-800">
        <button
          onClick={() => setSubTab('text')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
            subTab === 'text'
              ? 'bg-neutral-800 text-white shadow-sm'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Type className="w-3.5 h-3.5 text-indigo-400" />
          <span>Text Overlays ({texts.length})</span>
        </button>

        <button
          onClick={() => setSubTab('subtitles')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
            subTab === 'subtitles'
              ? 'bg-neutral-800 text-white shadow-sm'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-amber-400" />
          <span>Subtitles & Captions ({subtitles.length})</span>
        </button>
      </div>

      {subTab === 'text' ? (
        <div className="flex flex-col gap-4">
          {/* Add Text CTA */}
          <button
            onClick={onAddText}
            className="w-full py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-indigo-950/40 transition-all hover:scale-[1.01]"
          >
            <Plus className="w-4 h-4" />
            Add Text Headline / Caption
          </button>

          {/* Texts List */}
          {texts.length > 0 && (
            <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto pr-1">
              {texts.map((item) => {
                const isSelected = item.id === selectedTextId;
                return (
                  <div
                    key={item.id}
                    onClick={() => onSelectText(item.id)}
                    className={`flex items-center justify-between p-2 rounded-lg cursor-pointer border transition-colors ${
                      isSelected
                        ? 'bg-indigo-950/60 border-indigo-500 text-white'
                        : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                    }`}
                  >
                    <span className="text-xs font-medium truncate max-w-[180px]">
                      {item.text || 'Empty Text'}
                    </span>
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onUpdateText(item.id, { isActive: !item.isActive })}
                        className="p-1 text-neutral-400 hover:text-white"
                      >
                        {item.isActive ? (
                          <Eye className="w-3.5 h-3.5 text-indigo-400" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-neutral-500" />
                        )}
                      </button>
                      <button
                        onClick={() => onDeleteText(item.id)}
                        className="p-1 text-neutral-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Selected Text Inspector */}
          {selectedText ? (
            <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
              <div>
                <label className="text-xs text-neutral-400 block mb-1">Text Message</label>
                <textarea
                  value={selectedText.text}
                  onChange={(e) => onUpdateText(selectedText.id, { text: e.target.value })}
                  rows={2}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Typography Font Family */}
              <div>
                <label className="text-xs text-neutral-400 block mb-1">Font Family</label>
                <select
                  value={selectedText.fontFamily}
                  onChange={(e) => onUpdateText(selectedText.id, { fontFamily: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-white"
                >
                  {FONTS.map((f) => (
                    <option key={f.id} value={f.id} style={{ fontFamily: f.id }}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Font Size & Weight */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-neutral-400">Font Size</span>
                    <span className="text-white font-mono-numbers">{selectedText.fontSize}</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="60"
                    value={selectedText.fontSize}
                    onChange={(e) =>
                      onUpdateText(selectedText.id, { fontSize: Number(e.target.value) })
                    }
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Style Weight</label>
                  <select
                    value={selectedText.fontWeight}
                    onChange={(e) =>
                      onUpdateText(selectedText.id, {
                        fontWeight: e.target.value as 'normal' | 'bold' | '900',
                      })
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-white"
                  >
                    <option value="normal">Normal 400</option>
                    <option value="bold">Bold 700</option>
                    <option value="900">Black Heavy 900</option>
                  </select>
                </div>
              </div>

              {/* Colors: Text, Stroke, Glow */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="text-neutral-400 block mb-1">Color</label>
                  <input
                    type="color"
                    value={selectedText.color.startsWith('#') ? selectedText.color : '#ffffff'}
                    onChange={(e) => onUpdateText(selectedText.id, { color: e.target.value })}
                    className="w-full h-7 rounded border border-neutral-800 bg-transparent cursor-pointer"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Outline</label>
                  <input
                    type="color"
                    value={selectedText.strokeColor?.startsWith('#') ? selectedText.strokeColor : '#000000'}
                    onChange={(e) =>
                      onUpdateText(selectedText.id, {
                        strokeColor: e.target.value,
                        strokeWidth: selectedText.strokeWidth || 4,
                      })
                    }
                    className="w-full h-7 rounded border border-neutral-800 bg-transparent cursor-pointer"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Neon Glow</label>
                  <input
                    type="color"
                    value={selectedText.glowColor?.startsWith('#') ? selectedText.glowColor : '#6366f1'}
                    onChange={(e) =>
                      onUpdateText(selectedText.id, {
                        glowColor: e.target.value,
                        glowBlur: 14,
                      })
                    }
                    className="w-full h-7 rounded border border-neutral-800 bg-transparent cursor-pointer"
                  />
                </div>
              </div>

              {/* Animations */}
              <div>
                <label className="text-xs text-neutral-400 block mb-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-indigo-400" />
                  Motion Animation
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {ANIMATIONS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => onUpdateText(selectedText.id, { animation: a.id })}
                      className={`py-1 text-[11px] rounded transition-colors ${
                        selectedText.animation === a.id
                          ? 'bg-indigo-600 text-white font-semibold'
                          : 'bg-neutral-950 text-neutral-400 border border-neutral-800'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        /* Subtitles & Captions Tab */
        <div className="flex flex-col gap-4">
          {/* Subtitle Enable & Preset */}
          <div className="bg-neutral-900/60 border border-neutral-800 p-3 rounded-xl flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-200">
                Display Captions On Video
              </span>
              <input
                type="checkbox"
                checked={subtitleStyle.enabled}
                onChange={(e) =>
                  onChangeSubtitleStyle({ ...subtitleStyle, enabled: e.target.checked })
                }
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </div>

            <div>
              <label className="text-xs text-neutral-400 block mb-1.5">Caption Preset Style</label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'mrbeast', label: 'MrBeast Yellow' },
                  { id: 'clean', label: 'Clean Capsule' },
                  { id: 'cinema', label: 'Cinema Classic' },
                ].map((s) => (
                  <button
                    key={s.id}
                    onClick={() =>
                      onChangeSubtitleStyle({
                        ...subtitleStyle,
                        stylePreset: s.id as 'mrbeast' | 'clean' | 'cinema',
                      })
                    }
                    className={`py-1.5 text-xs rounded-lg transition-colors border ${
                      subtitleStyle.stylePreset === s.id
                        ? 'bg-amber-950/60 border-amber-500 text-amber-300 font-semibold'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-neutral-400 block mb-1">Position</label>
                <select
                  value={subtitleStyle.position}
                  onChange={(e) =>
                    onChangeSubtitleStyle({
                      ...subtitleStyle,
                      position: e.target.value as 'bottom' | 'top' | 'middle',
                    })
                  }
                  className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-white"
                >
                  <option value="bottom">Bottom Screen</option>
                  <option value="middle">Center Screen</option>
                  <option value="top">Top Header</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-neutral-400">Size</span>
                  <span className="text-white font-mono-numbers">{subtitleStyle.fontSize}</span>
                </div>
                <input
                  type="range"
                  min="12"
                  max="40"
                  value={subtitleStyle.fontSize}
                  onChange={(e) =>
                    onChangeSubtitleStyle({
                      ...subtitleStyle,
                      fontSize: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Subtitle Cue List & Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleAddSubtitleCue}
              className="flex-1 py-2 px-3 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Cue at Current Time
            </button>
            <button
              onClick={handleExportSRT}
              disabled={subtitles.length === 0}
              className="py-2 px-3 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 text-xs font-medium rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-40"
              title="Download SRT file"
            >
              <Download className="w-3.5 h-3.5" />
              SRT
            </button>
          </div>

          <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
            {subtitles.map((cue, idx) => (
              <div
                key={cue.id}
                className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-2.5 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="text-amber-400 font-mono-numbers font-semibold">
                    #{idx + 1} ({cue.startTime.toFixed(1)}s - {cue.endTime.toFixed(1)}s)
                  </span>
                  <button
                    onClick={() => handleDeleteSubtitleCue(cue.id)}
                    className="text-neutral-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <input
                  type="text"
                  value={cue.text}
                  onChange={(e) => handleUpdateSubtitleCue(cue.id, { text: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-xs text-white"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
