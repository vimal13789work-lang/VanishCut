import React, { useRef, useState } from 'react';
import { SubtitleCue, SubtitleStyle, TextAnimationType, TextOverlayItem } from '../types/editor';
import { chunkSubtitleCues } from '../utils/advancedVideoAlgorithms';
import {
  autoPunctuateAndCapitalize,
  detectAndStripFillerWords,
  flagFastReadingSubtitles,
  generateAutoHookTitle,
} from '../utils/autoUxEngine';
import { parseSubtitleContent } from '../utils/projectPersistence';
import {
  Type,
  Plus,
  Trash2,
  Sparkles,
  FileText,
  Download,
  Upload,
  Eye,
  EyeOff,
  Mic,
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
  onQuickAddHeadline?: (headline: string) => void;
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
  onQuickAddHeadline,
  currentTime,
  duration,
}) => {
  const [subTab, setSubTab] = useState<'text' | 'subtitles'>('text');
  const [tapCaption, setTapCaption] = useState('');
  const [dictating, setDictating] = useState(false);
  const [dictateNote, setDictateNote] = useState<string | null>(null);
  const srtInputRef = useRef<HTMLInputElement>(null);
  const selectedText = texts.find((t) => t.id === selectedTextId);

  const handleVoiceDictation = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setDictateNote('Browser speech API unavailable — use Tap-to-Sync below.');
      setTimeout(() => setDictateNote(null), 2600);
      return;
    }
    try {
      const recog = new SR();
      recog.lang = 'en-US';
      recog.interimResults = false;
      setDictating(true);
      recog.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          handleAddSubtitleCue(transcript);
        }
      };
      recog.onerror = () => {
        setDictating(false);
        setDictateNote('Mic dictation unavailable or denied.');
        setTimeout(() => setDictateNote(null), 2200);
      };
      recog.onend = () => setDictating(false);
      recog.start();
    } catch {
      setDictating(false);
    }
  };

  const handleAddSubtitleCue = (customText?: string) => {
    const newCue: SubtitleCue = {
      id: `cue_${Date.now()}`,
      startTime: Math.max(0, currentTime),
      endTime: Math.min(duration, currentTime + 2.5),
      text: customText?.trim() || 'New subtitle caption',
    };
    onChangeSubtitles([...subtitles, newCue]);
  };

  const handleUpdateSubtitleCue = (id: string, updates: Partial<SubtitleCue>) => {
    onChangeSubtitles(subtitles.map((c) => (c.id === id ? { ...c, ...updates } : c)));
  };

  const handleDeleteSubtitleCue = (id: string) => {
    onChangeSubtitles(subtitles.filter((c) => c.id !== id));
  };

  const handleImportSRT = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    const parsed = parseSubtitleContent(raw);
    if (parsed.length > 0) {
      onChangeSubtitles([...subtitles, ...parsed]);
    }
    e.target.value = '';
  };

  const handleShiftSubtitles = (deltaSec: number) => {
    onChangeSubtitles(
      subtitles.map((c) => ({
        ...c,
        startTime: Math.max(0, Number((c.startTime + deltaSec).toFixed(2))),
        endTime: Math.min(duration, Math.max(0.2, Number((c.endTime + deltaSec).toFixed(2)))),
      }))
    );
  };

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
            subTab === 'text' ? 'bg-neutral-800 text-white shadow-sm' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Type className="w-3.5 h-3.5 text-indigo-400" />
          <span>Text Overlays ({texts.length})</span>
        </button>

        <button
          onClick={() => setSubTab('subtitles')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
            subTab === 'subtitles' ? 'bg-neutral-800 text-white shadow-sm' : 'text-neutral-400 hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-amber-400" />
          <span>Captions ({subtitles.length})</span>
        </button>
      </div>

      {subTab === 'text' ? (
        <div className="flex flex-col gap-4">
          <button
            onClick={onAddText}
            className="w-full py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-indigo-950/40 transition-all"
          >
            <Plus className="w-4 h-4" />
            Add Text Headline / Caption
          </button>

          {texts.length > 0 && (
            <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto pr-1">
              {texts.map((item) => {
                const isSelected = item.id === selectedTextId;
                return (
                  <div
                    key={item.id}
                    onClick={() => onSelectText(item.id)}
                    className={`flex items-center justify-between p-2 rounded-lg cursor-pointer border transition-colors ${
                      isSelected ? 'bg-indigo-950/60 border-indigo-500 text-white' : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                    }`}
                  >
                    <span className="text-xs font-medium truncate max-w-[180px]">{item.text || 'Empty Text'}</span>
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onUpdateText(item.id, { isActive: !item.isActive })}
                        className="p-1 text-neutral-400 hover:text-white"
                      >
                        {item.isActive ? <Eye className="w-3.5 h-3.5 text-indigo-400" /> : <EyeOff className="w-3.5 h-3.5 text-neutral-500" />}
                      </button>
                      <button onClick={() => onDeleteText(item.id)} className="p-1 text-neutral-400 hover:text-rose-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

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
                    onChange={(e) => onUpdateText(selectedText.id, { fontSize: Number(e.target.value) })}
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-neutral-400">Rotation</span>
                    <span className="text-white font-mono-numbers">{selectedText.rotation || 0}°</span>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    value={selectedText.rotation || 0}
                    onChange={(e) => onUpdateText(selectedText.id, { rotation: Number(e.target.value) })}
                    className="w-full accent-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-neutral-400">Letter Spacing</span>
                    <span className="text-white font-mono-numbers">{selectedText.letterSpacing || 0}px</span>
                  </div>
                  <input
                    type="range"
                    min="-2"
                    max="18"
                    value={selectedText.letterSpacing || 0}
                    onChange={(e) => onUpdateText(selectedText.id, { letterSpacing: Number(e.target.value) })}
                    className="w-full accent-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-neutral-400 block mb-1">Case Style</label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['none', 'upper', 'lower'] as const).map((c) => (
                      <button
                        key={c}
                        onClick={() => onUpdateText(selectedText.id, { caseTransform: c })}
                        className={`py-1 rounded text-[10px] font-bold border ${
                          (selectedText.caseTransform || 'none') === c
                            ? 'bg-indigo-600 text-white border-indigo-400'
                            : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                        }`}
                      >
                        {c === 'none' ? 'Aa' : c === 'upper' ? 'AA' : 'aa'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Colors: Fill, Gradient Tip, Outline, Neon Glow */}
              <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                <div>
                  <label className="text-neutral-400 block mb-1">Fill</label>
                  <input
                    type="color"
                    value={selectedText.color.startsWith('#') ? selectedText.color : '#ffffff'}
                    onChange={(e) => onUpdateText(selectedText.id, { color: e.target.value })}
                    className="w-full h-7 rounded border border-neutral-800 bg-transparent cursor-pointer"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Gradient</label>
                  <input
                    type="color"
                    value={selectedText.gradientColor?.startsWith('#') ? selectedText.gradientColor : selectedText.color}
                    onChange={(e) => onUpdateText(selectedText.id, { gradientColor: e.target.value })}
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
                  <label className="text-neutral-400 block mb-1">Glow</label>
                  <input
                    type="color"
                    value={selectedText.glowColor?.startsWith('#') ? selectedText.glowColor : '#6366f1'}
                    onChange={(e) => onUpdateText(selectedText.id, { glowColor: e.target.value, glowBlur: 14 })}
                    className="w-full h-7 rounded border border-neutral-800 bg-transparent cursor-pointer"
                  />
                </div>
              </div>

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

              {/* Curved Text Arc, Drop Shadow Preset & Rich Word Coloring */}
              <div className="pt-2 border-t border-neutral-800/70 space-y-2 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-neutral-400">Curved Arc Path Radius</span>
                    <span className="font-mono-numbers text-neutral-200">
                      {selectedText.curvedRadius ? `${selectedText.curvedRadius}px` : 'Straight'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="280"
                    step="20"
                    value={selectedText.curvedRadius || 0}
                    onChange={(e) => onUpdateText(selectedText.id, { curvedRadius: Number(e.target.value) })}
                    className="w-full accent-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-400">Shadow Style</span>
                  <div className="flex gap-1">
                    {(['none', 'soft', 'hard', 'neon'] as const).map((sp) => (
                      <button
                        key={sp}
                        onClick={() => onUpdateText(selectedText.id, { shadowPreset: sp })}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize border ${
                          (selectedText.shadowPreset || 'none') === sp
                            ? 'bg-indigo-600 text-white border-indigo-400'
                            : 'bg-neutral-950 text-neutral-400 border-neutral-800'
                        }`}
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between cursor-pointer text-[11px] text-neutral-300">
                  <span>Rich Multi-Word Accent Colors</span>
                  <input
                    type="checkbox"
                    checked={Boolean(selectedText.richColors)}
                    onChange={(e) => onUpdateText(selectedText.id, { richColors: e.target.checked })}
                    className="w-3.5 h-3.5 accent-amber-500"
                  />
                </label>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        /* Subtitles & Captions Tab */
        <div className="flex flex-col gap-3.5">
          <div className="bg-neutral-900/60 border border-neutral-800 p-3 rounded-xl flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-200">Display Captions On Video</span>
              <input
                type="checkbox"
                checked={subtitleStyle.enabled}
                onChange={(e) => onChangeSubtitleStyle({ ...subtitleStyle, enabled: e.target.checked })}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </div>

            <div>
              <label className="text-xs text-neutral-400 block mb-1.5">Caption Preset Style</label>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'mrbeast', label: 'MrBeast Yellow' },
                  { id: 'karaoke', label: 'Karaoke Indigo' },
                  { id: 'clean', label: 'Clean Capsule' },
                  { id: 'cinema', label: 'Cinema Classic' },
                ].map((s) => (
                  <button
                    key={s.id}
                    onClick={() =>
                      onChangeSubtitleStyle({
                        ...subtitleStyle,
                        stylePreset: s.id as SubtitleStyle['stylePreset'],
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
                  onChange={(e) => onChangeSubtitleStyle({ ...subtitleStyle, fontSize: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
              {(
                [
                  { key: 'wordByWord', label: 'Word-by-Word Pop' },
                  { key: 'emojiDecorate', label: 'Auto Keyword Emoji' },
                  { key: 'speakerColors', label: 'Speaker Colors' },
                  { key: 'progressBar', label: 'Progress Fill Bar' },
                  { key: 'keywordEmphasis', label: 'Emphasis Pop Scale' },
                  { key: 'profanityMask', label: 'Auto Profanity Mask' },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-center justify-between px-2 py-1 rounded bg-neutral-950 border border-neutral-800 cursor-pointer text-neutral-300"
                >
                  <span className="truncate">{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(subtitleStyle[opt.key])}
                    onChange={(e) => onChangeSubtitleStyle({ ...subtitleStyle, [opt.key]: e.target.checked })}
                    className="w-3.5 h-3.5 accent-amber-500 shrink-0"
                  />
                </label>
              ))}
              <label className="flex items-center justify-between px-2 py-1 rounded bg-neutral-950 border border-neutral-800 cursor-pointer text-neutral-300 col-span-2">
                <span>Smart 2-Line Caption Wrap (22 chars)</span>
                <input
                  type="checkbox"
                  checked={Boolean(subtitleStyle.autoWrapChars && subtitleStyle.autoWrapChars > 0)}
                  onChange={(e) => onChangeSubtitleStyle({ ...subtitleStyle, autoWrapChars: e.target.checked ? 22 : 0 })}
                  className="w-3.5 h-3.5 accent-amber-500 shrink-0"
                />
              </label>
            </div>
          </div>

          {/* Tap-to-Sync Fast Caption Entry */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (tapCaption.trim()) {
                handleAddSubtitleCue(tapCaption);
                setTapCaption('');
              }
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={tapCaption}
              onChange={(e) => setTapCaption(e.target.value)}
              placeholder={`Tap-to-Sync at ${currentTime.toFixed(1)}s + Enter`}
              className="flex-1 bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              className="py-2 px-3 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl shrink-0"
            >
              Stamp
            </button>
          </form>

          {/* Import / Export / Dictation / Punchy Chunk */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => handleAddSubtitleCue()}
              className="flex-1 py-2 px-2.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-amber-300 text-xs font-semibold rounded-xl flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              + Cue
            </button>
            <button
              onClick={handleVoiceDictation}
              className={`py-2 px-2.5 border text-xs font-semibold rounded-xl flex items-center gap-1 ${
                dictating
                  ? 'bg-rose-600 border-rose-400 text-white'
                  : 'bg-neutral-900 hover:bg-neutral-800 border-neutral-800 text-rose-300'
              }`}
              title="Voice dictation via Web Speech API"
            >
              <Mic className="w-3.5 h-3.5" />
              {dictating ? 'Listening...' : 'Dictate'}
            </button>
            <button
              onClick={() => onChangeSubtitles(chunkSubtitleCues(subtitles, 3))}
              disabled={subtitles.length === 0}
              className="py-2 px-2.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-indigo-300 text-xs font-semibold rounded-xl disabled:opacity-40"
              title="Split long lines into crisp 3-word captions"
            >
              3-Word Chunk
            </button>
            <button
              onClick={() => srtInputRef.current?.click()}
              className="py-2 px-2.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-cyan-300 text-xs font-semibold rounded-xl flex items-center gap-1"
              title="Import .SRT or .VTT subtitle file"
            >
              <Upload className="w-3.5 h-3.5" />
              Import SRT
            </button>
            <input ref={srtInputRef} type="file" accept=".srt,.vtt" onChange={handleImportSRT} className="hidden" />
            <button
              onClick={handleExportSRT}
              disabled={subtitles.length === 0}
              className="py-2 px-2.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 text-xs font-semibold rounded-xl flex items-center gap-1 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              SRT
            </button>
          </div>

          {dictateNote && (
            <p className="text-[11px] text-amber-300">{dictateNote}</p>
          )}

          {subtitles.length > 0 && (
            <div className="flex flex-col gap-1.5 text-[11px] bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => {
                    const { cleaned } = detectAndStripFillerWords(subtitles);
                    onChangeSubtitles(
                      cleaned.map((c) => ({ ...c, text: autoPunctuateAndCapitalize(c.text) }))
                    );
                    setDictateNote('Cleaned fillers & auto-capitalized cues.');
                    setTimeout(() => setDictateNote(null), 2000);
                  }}
                  className="px-2 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-emerald-300 font-semibold"
                >
                  Clean Fillers & Case
                </button>
                {onQuickAddHeadline && (
                  <button
                    onClick={() => {
                      const title = generateAutoHookTitle(subtitles);
                      onQuickAddHeadline(title);
                      setDictateNote(`Added hook headline: "${title}"`);
                      setTimeout(() => setDictateNote(null), 2000);
                    }}
                    className="px-2 py-1 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-indigo-300 font-semibold"
                  >
                    Auto Hook Title
                  </button>
                )}
              </div>

              {(() => {
                const fastCueIds = flagFastReadingSubtitles(subtitles);
                return fastCueIds.length > 0 ? (
                  <div className="text-[11px] text-amber-300 font-mono tabular-nums">
                    Reading speed notice: {fastCueIds.length} cue(s) exceed 20 chars/sec.
                  </div>
                ) : null;
              })()}

              <div className="flex items-center justify-between pt-1 border-t border-neutral-800/80">
                <span className="text-neutral-400">Batch Shift All Cues:</span>
                <div className="flex gap-1">
                  <button
                    onClick={() => handleShiftSubtitles(-0.5)}
                    className="px-2 py-0.5 bg-neutral-800 hover:bg-neutral-700 rounded text-white font-mono"
                  >
                    -0.5s
                  </button>
                  <button
                    onClick={() => handleShiftSubtitles(0.5)}
                    className="px-2 py-0.5 bg-neutral-800 hover:bg-neutral-700 rounded text-white font-mono"
                  >
                    +0.5s
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 max-h-52 overflow-y-auto pr-1">
            {subtitles.map((cue, idx) => (
              <div key={cue.id} className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-2.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-amber-400 font-mono-numbers font-semibold">
                    #{idx + 1} ({cue.startTime.toFixed(1)}s – {cue.endTime.toFixed(1)}s)
                  </span>
                  <button onClick={() => handleDeleteSubtitleCue(cue.id)} className="text-neutral-500 hover:text-rose-400">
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
