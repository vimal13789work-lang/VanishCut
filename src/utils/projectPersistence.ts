import { ProjectState } from '../types/editor';

const STORAGE_KEY = 'vanishcut_project_draft_v1';

/**
 * Saves current editor state to browser localStorage.
 */
export function saveProjectToStorage(state: ProjectState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    console.warn('Failed to save to localStorage:', e);
    return false;
  }
}

/**
 * Loads project state from browser localStorage.
 */
export function loadProjectFromStorage(): ProjectState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ProjectState;
  } catch (e) {
    console.warn('Failed to load from localStorage:', e);
    return null;
  }
}

/**
 * Exports project as a downloadable .vanishcut JSON file.
 */
export function exportProjectFile(state: ProjectState) {
  const json = JSON.stringify(state, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.name.replace(/\.[^/.]+$/, '')}_project.vanishcut`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Imports project from a chosen .vanishcut JSON file.
 */
export async function importProjectFile(file: File): Promise<ProjectState> {
  const text = await file.text();
  const parsed = JSON.parse(text) as ProjectState;
  if (!parsed.zones || !parsed.crop) {
    throw new Error('Invalid .vanishcut project file format');
  }
  return parsed;
}

/**
 * Downloads a high-res still image snapshot from the canvas.
 */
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
