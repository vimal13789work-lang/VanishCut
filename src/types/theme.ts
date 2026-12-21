export type StudioTheme = 'dark' | 'light' | 'neon' | 'obsidian' | 'sunset';

export interface ThemeConfig {
  id: StudioTheme;
  name: string;
  badge: string;
  bgClass: string;
  surfaceClass: string;
  borderClass: string;
  textClass: string;
  accentClass: string;
}

export const THEMES: Record<StudioTheme, ThemeConfig> = {
  dark: {
    id: 'dark',
    name: 'Cyber Midnight',
    badge: '🌙 Dark',
    bgClass: 'bg-neutral-950 text-neutral-100',
    surfaceClass: 'bg-neutral-900/60',
    borderClass: 'border-neutral-800',
    textClass: 'text-neutral-100',
    accentClass: 'text-indigo-400 bg-indigo-600',
  },
  obsidian: {
    id: 'obsidian',
    name: 'OLED Obsidian',
    badge: '🖤 OLED',
    bgClass: 'bg-black text-neutral-100',
    surfaceClass: 'bg-neutral-950',
    borderClass: 'border-neutral-900',
    textClass: 'text-neutral-100',
    accentClass: 'text-cyan-400 bg-cyan-600',
  },
  neon: {
    id: 'neon',
    name: 'Tokyo Synthwave',
    badge: '⚡ Neon',
    bgClass: 'bg-slate-950 text-slate-100',
    surfaceClass: 'bg-slate-900/70',
    borderClass: 'border-fuchsia-900/40',
    textClass: 'text-fuchsia-100',
    accentClass: 'text-fuchsia-400 bg-fuchsia-600',
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset Gold',
    badge: '🌅 Sunset',
    bgClass: 'bg-stone-950 text-amber-50',
    surfaceClass: 'bg-stone-900/60',
    borderClass: 'border-stone-800',
    textClass: 'text-amber-100',
    accentClass: 'text-amber-400 bg-amber-600',
  },
  light: {
    id: 'light',
    name: 'Clean Studio Light',
    badge: '☀️ Light',
    bgClass: 'bg-neutral-100 text-neutral-900',
    surfaceClass: 'bg-white',
    borderClass: 'border-neutral-200',
    textClass: 'text-neutral-900',
    accentClass: 'text-indigo-600 bg-indigo-600 text-white',
  },
};
