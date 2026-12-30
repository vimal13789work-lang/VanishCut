import React, { useEffect, useState } from 'react';
import {
  CanvasGridType,
  ProjectState,
  SafeZonePlatform,
  StudioPreferences,
} from '../types/editor';
import { StudioTheme, THEMES } from '../types/theme';
import {
  clearOfflineStorage,
  getStorageEstimateMb,
} from '../utils/projectPersistence';
import {
  X,
  Sliders,
  Palette,
  Eye,
  Keyboard,
  ShieldCheck,
  HardDrive,
  Trash2,
  Download,
  Upload,
  Cpu,
  Smartphone,
  Sparkles,
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  themeId: StudioTheme;
  onChangeTheme: (id: StudioTheme) => void;
  preferences: StudioPreferences;
  onChangePreferences: (prefs: StudioPreferences) => void;
  onExportProject?: () => void;
  onImportProjectFile?: (file: File) => void;
  pwaInstall?: {
    isInstallable: boolean;
    isInstalled: boolean;
    isIOS: boolean;
    install: () => Promise<boolean>;
  };
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  themeId,
  onChangeTheme,
  preferences,
  onChangePreferences,
  onExportProject,
  onImportProjectFile,
  pwaInstall,
}) => {
  const [storageInfo, setStorageInfo] = useState({ usedMb: 0.1, quotaMb: 512 });
  const [wipedToast, setWipedToast] = useState(false);

  useEffect(() => {
    if (isOpen) {
      getStorageEstimateMb().then(setStorageInfo);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const updatePref = <K extends keyof StudioPreferences>(key: K, val: StudioPreferences[K]) => {
    onChangePreferences({ ...preferences, [key]: val });
  };

  const handleWipeStorage = async () => {
    await clearOfflineStorage();
    const updated = await getStorageEstimateMb();
    setStorageInfo(updated);
    setWipedToast(true);
    setTimeout(() => setWipedToast(false), 2000);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800 bg-neutral-950/60">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-indigo-400" />
            <div>
              <h2 className="text-base font-bold text-white">Studio Preferences & Offline Storage</h2>
              <p className="text-xs text-neutral-400">Themes, accessibility, keymaps, safe-zones & local device cache</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
            title="Close Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-5 text-xs">
          {/* 1. 9 Studio Themes */}
          <section className="flex flex-col gap-2.5">
            <div className="font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-indigo-400" />
              Workspace Color Theme (Light & Dark Parity)
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {Object.values(THEMES).map((t) => {
                const active = themeId === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => onChangeTheme(t.id)}
                    className={`p-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                      active
                        ? 'border-indigo-500 bg-indigo-950/40 ring-1 ring-indigo-500/50 text-white'
                        : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:bg-neutral-800/60'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-white/20 shrink-0"
                      style={{ background: t.cssVars['--vc-bg'] }}
                    />
                    <span className="truncate font-semibold">{t.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Accessibility & Mobile Ergonomics */}
          <section className="bg-neutral-950/70 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-2.5">
            <div className="font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-emerald-400" />
              Accessibility & Ergonomics
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  { key: 'reducedMotion', label: 'Reduced Motion (Disable Animations)' },
                  { key: 'highContrast', label: 'High Contrast Borders' },
                  { key: 'dyslexiaFont', label: 'OpenDyslexic / Clear Mono Readability' },
                  { key: 'largeTouchTargets', label: '48px+ Large Mobile Touch Controls' },
                  { key: 'colorblindSafe', label: 'Colorblind-Safe Track Labels' },
                  { key: 'autosaveEnabled', label: 'IndexedDB Offline Auto-Save' },
                  { key: 'hideMasksOnPlay', label: 'Auto-Hide Zone Outlines on Play' },
                  { key: 'autoProxyFallback', label: 'Auto 0.5x Proxy on Heavy Playback' },
                  { key: 'wakeLockOnExport', label: 'Keep Screen Awake During Exports' },
                  { key: 'leftHandedThumbDock', label: 'Left-Handed Mobile Thumb Dock' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-2 rounded-lg bg-neutral-900 border border-neutral-800/80 cursor-pointer hover:border-neutral-700"
                >
                  <span className="text-neutral-200 font-medium">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(preferences[item.key])}
                    onChange={(e) => updatePref(item.key, e.target.checked)}
                    className="w-4 h-4 accent-indigo-500 cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* 3. Keymaps, Default Brand Handle, Canvas Grid & Safe Zone */}
          <section className="bg-neutral-950/70 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
            <div className="font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5 text-amber-400" />
              Workflow & Canvas Defaults
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-neutral-400 block mb-1">Keyboard Shortcut Preset</label>
                <select
                  value={preferences.keymapPreset}
                  onChange={(e) => updatePref('keymapPreset', e.target.value as StudioPreferences['keymapPreset'])}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-2 text-white"
                >
                  <option value="vanishcut">VanishCut Default (Space / J-K-L / S / M)</option>
                  <option value="premiere">Premiere Pro Style (I / O / C / V)</option>
                  <option value="capcut">CapCut Mobile/Web (Ctrl+B Split / Space)</option>
                </select>
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">Default Watermark / Creator @Handle</label>
                <input
                  type="text"
                  value={preferences.defaultHandle}
                  onChange={(e) => updatePref('defaultHandle', e.target.value)}
                  placeholder="@mychannel"
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-2 text-white"
                />
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">Composition Overlay Grid</label>
                <select
                  value={preferences.gridType}
                  onChange={(e) => updatePref('gridType', e.target.value as CanvasGridType)}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-2 text-white"
                >
                  <option value="none">Off</option>
                  <option value="thirds">Rule of Thirds (3×3)</option>
                  <option value="golden">Golden Ratio (Phi)</option>
                  <option value="crosshair">Center Crosshair</option>
                </select>
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">Social Safe-Zone Guide</label>
                <select
                  value={preferences.safeZone}
                  onChange={(e) => updatePref('safeZone', e.target.value as SafeZonePlatform)}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 py-2 text-white"
                >
                  <option value="none">Off</option>
                  <option value="tiktok">TikTok UI Safe Area</option>
                  <option value="reels">Instagram Reels Safe Area</option>
                  <option value="shorts">YouTube Shorts Safe Area</option>
                  <option value="broadcast">TV Broadcast 90% Safe</option>
                </select>
              </div>
            </div>
          </section>

          {/* 4. Performance & Proxy Scale */}
          <section className="bg-neutral-950/70 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-2.5">
            <div className="font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-cyan-400" />
              Live Preview Performance & Battery
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => updatePref('previewProxyScale', 1)}
                className={`p-2 rounded-lg border font-semibold ${
                  preferences.previewProxyScale === 1
                    ? 'bg-cyan-950/50 border-cyan-500 text-white'
                    : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                }`}
              >
                Full Crisp 1:1 Preview
              </button>
              <button
                onClick={() => updatePref('previewProxyScale', 0.5)}
                className={`p-2 rounded-lg border font-semibold ${
                  preferences.previewProxyScale === 0.5
                    ? 'bg-cyan-950/50 border-cyan-500 text-white'
                    : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                }`}
              >
                Fast 0.5x Mobile Proxy (Export stays Full HD)
              </button>
            </div>
          </section>

          {/* 5. Offline Privacy, PWA Install & Project Backup */}
          <section className="bg-neutral-950/70 border border-neutral-800 rounded-xl p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                100% Zero-Upload Offline Studio
              </div>
              <span className="text-[11px] font-mono text-neutral-400 flex items-center gap-1">
                <HardDrive className="w-3.5 h-3.5" />
                {storageInfo.usedMb} MB / {storageInfo.quotaMb} MB IDB
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {onExportProject && (
                <button
                  onClick={onExportProject}
                  className="px-3 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 rounded-lg text-white font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-400" />
                  Save .vanishcut Project
                </button>
              )}

              {onImportProjectFile && (
                <label className="px-3 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 rounded-lg text-white font-semibold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  Open .vanishcut File
                  <input
                    type="file"
                    accept=".vanishcut,.json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onImportProjectFile(f);
                    }}
                  />
                </label>
              )}

              {pwaInstall && !pwaInstall.isInstalled && (pwaInstall.isInstallable || pwaInstall.isIOS) && (
                <button
                  onClick={() => pwaInstall.install()}
                  className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white font-semibold flex items-center gap-1.5"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Install Offline App
                </button>
              )}

              <button
                onClick={handleWipeStorage}
                className="px-3 py-2 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-800/60 rounded-lg text-rose-300 font-semibold flex items-center gap-1.5 ml-auto"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {wipedToast ? 'Cleared!' : 'Clear Cache'}
              </button>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-neutral-800 bg-neutral-950/60 flex items-center justify-between">
          <span className="text-[11px] text-neutral-500 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-indigo-400" />
            Preferences saved locally to your browser
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
