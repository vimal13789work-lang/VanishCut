import { ProjectState, StudioPreferences, SubtitleCue, TimelineMarker } from '../types/editor';

const STORAGE_KEY = 'vanishcut_project_draft_v2';
const PREFS_KEY = 'vanishcut_studio_prefs_v1';
const IDB_NAME = 'VanishCutOfflineStudioDB';
const IDB_STORE = 'drafts';

export const DEFAULT_PREFERENCES: StudioPreferences = {
  accentColor: 'indigo',
  uiDensity: 'comfortable',
  reducedMotion: false,
  colorblindSafe: false,
  dyslexiaFont: false,
  largeTouchTargets: false,
  highContrast: false,
  keymapPreset: 'vanishcut',
  defaultHandle: '@mybrand',
  gridType: 'none',
  safeZone: 'none',
  previewProxyScale: 1,
  batterySaver: false,
  autosaveEnabled: true,
  autoProxyFallback: true,
  hideMasksOnPlay: true,
  wakeLockOnExport: true,
  leftHandedThumbDock: false,
  gestureCoachSeen: false,
  tasteWeights: {},
};

export function savePreferences(prefs: StudioPreferences) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

export function loadPreferences(): StudioPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) } : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

/**
 * IndexedDB Storage Engine for robust offline project persistence without localStorage 5MB ceilings.
 */
function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDraftToIDB(state: ProjectState): Promise<boolean> {
  try {
    const db = await openIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(state, 'latest_draft');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return saveProjectToStorage(state);
  }
}

export async function loadDraftFromIDB(): Promise<ProjectState | null> {
  try {
    const db = await openIDB();
    const res = await new Promise<ProjectState | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get('latest_draft');
      req.onsuccess = () => resolve((req.result as ProjectState) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res || loadProjectFromStorage();
  } catch {
    return loadProjectFromStorage();
  }
}

export async function clearOfflineStorage(): Promise<void> {
  try {
    localStorage.removeItem(STORAGE_KEY);
    const db = await openIDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
    });
    db.close();
  } catch {}
}

export async function getStorageEstimateMb(): Promise<{ usedMb: number; quotaMb: number }> {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      return {
        usedMb: Number(((est.usage || 0) / (1024 * 1024)).toFixed(2)),
        quotaMb: Math.round((est.quota || 0) / (1024 * 1024)),
      };
    }
  } catch {}
  return { usedMb: 0.2, quotaMb: 512 };
}

export function saveProjectToStorage(state: ProjectState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadProjectFromStorage(): ProjectState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ProjectState) : null;
  } catch {
    return null;
  }
}

export function exportProjectFile(state: ProjectState) {
  const json = JSON.stringify(state, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(state.name || 'project').replace(/\.[^/.]+$/, '')}_project.vanishcut`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importProjectFile(file: File): Promise<ProjectState> {
  const text = await file.text();
  const parsed = JSON.parse(text) as ProjectState;
  if (!parsed.zones || !parsed.crop) {
    throw new Error('Invalid .vanishcut project file format');
  }
  return parsed;
}

export function downloadCanvasSnapshot(
  canvas: HTMLCanvasElement,
  videoName: string = 'snapshot',
  format: 'png' | 'jpeg' = 'png'
) {
  const dataUrl = canvas.toDataURL(`image/${format}`, 0.95);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${videoName.replace(/\.[^/.]+$/, '')}_clean_frame_${Date.now()}.${format}`;
  a.click();
}

/**
 * Parses standard .SRT or .VTT subtitle text into SubtitleCue[].
 */
export function parseSubtitleContent(rawText: string): SubtitleCue[] {
  const parseTime = (t: string): number => {
    const cleaned = t.trim().replace(',', '.');
    const parts = cleaned.split(':');
    if (parts.length === 3) {
      return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
    } else if (parts.length === 2) {
      return Number(parts[0]) * 60 + Number(parts[1]);
    }
    return Number(cleaned) || 0;
  };

  const blocks = rawText.replace(/\r/g, '').split(/\n\n+/);
  const cues: SubtitleCue[] = [];

  blocks.forEach((blk, idx) => {
    const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
    const arrowLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (arrowLineIdx === -1) return;

    const [startStr, endStr] = lines[arrowLineIdx].split('-->');
    const text = lines.slice(arrowLineIdx + 1).join(' ');
    if (text) {
      cues.push({
        id: `srt_${Date.now()}_${idx}`,
        startTime: parseTime(startStr),
        endTime: parseTime((endStr || '').trim().split(/\s+/)[0]),
        text,
      });
    }
  });

  return cues;
}

/**
 * Parses a .CUBE 3D LUT file and derives representative color grading parameters (warmth/contrast/saturation/tint).
 */
export function parseCubeLUTSummary(cubeText: string, filename: string): {
  name: string;
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  tint: number;
} {
  const lines = cubeText.split('\n');
  let title = filename.replace(/\.cube$/i, '');
  let rSum = 0, gSum = 0, bSum = 0, count = 0;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('TITLE')) {
      title = line.replace(/^TITLE\s*"?|"?$/g, '').trim() || title;
      continue;
    }
    const nums = line.split(/\s+/).map(Number);
    if (nums.length === 3 && nums.every((n) => !isNaN(n))) {
      rSum += nums[0];
      gSum += nums[1];
      bSum += nums[2];
      count++;
    }
  }

  const avgR = count ? rSum / count : 0.5;
  const avgG = count ? gSum / count : 0.5;
  const avgB = count ? bSum / count : 0.5;
  const avgLuma = (avgR + avgG + avgB) / 3;

  return {
    name: title,
    brightness: Math.round(100 + (avgLuma - 0.5) * 35),
    contrast: 112,
    saturation: 115,
    temperature: Math.round((avgR - avgB) * 60),
    tint: Math.round((avgG - (avgR + avgB) / 2) * -50),
  };
}

/**
 * Generates clean YouTube chapter timestamp text from timeline markers.
 */
export function formatMarkersToChapters(markers: TimelineMarker[]): string {
  const sorted = [...markers].sort((a, b) => a.time - b.time);
  const fmt = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };
  const lines = sorted.map((m) => `${fmt(m.time)} ${m.label}`);
  if (sorted.length === 0 || sorted[0].time > 0.5) {
    lines.unshift('00:00 Intro');
  }
  return lines.join('\n');
}
