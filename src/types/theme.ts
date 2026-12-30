export type StudioTheme =
  | 'dark'
  | 'light'
  | 'obsidian'
  | 'neon'
  | 'sunset'
  | 'catppuccin'
  | 'nord'
  | 'emerald'
  | 'neutral_grade';

export interface ThemeConfig {
  id: StudioTheme;
  name: string;
  badge: string;
  isLight?: boolean;
  bgClass: string;
  surfaceClass: string;
  borderClass: string;
  textClass: string;
  accentClass: string;
  cssVars: {
    '--vc-bg': string;
    '--vc-surface': string;
    '--vc-surface-2': string;
    '--vc-border': string;
    '--vc-text': string;
    '--vc-muted': string;
  };
}

export const THEMES: Record<StudioTheme, ThemeConfig> = {
  dark: {
    id: 'dark',
    name: 'Cyber Midnight',
    badge: 'Dark',
    bgClass: 'bg-neutral-950 text-neutral-100',
    surfaceClass: 'bg-neutral-900/75',
    borderClass: 'border-neutral-800',
    textClass: 'text-neutral-100',
    accentClass: 'text-indigo-400 bg-indigo-600',
    cssVars: {
      '--vc-bg': '#0a0a0a',
      '--vc-surface': '#141416',
      '--vc-surface-2': '#1e1e24',
      '--vc-border': '#26262c',
      '--vc-text': '#f5f5f5',
      '--vc-muted': '#a3a3a3',
    },
  },
  obsidian: {
    id: 'obsidian',
    name: 'OLED Obsidian',
    badge: 'OLED',
    bgClass: 'bg-black text-neutral-100',
    surfaceClass: 'bg-neutral-950',
    borderClass: 'border-neutral-900',
    textClass: 'text-neutral-100',
    accentClass: 'text-cyan-400 bg-cyan-600',
    cssVars: {
      '--vc-bg': '#000000',
      '--vc-surface': '#09090b',
      '--vc-surface-2': '#131317',
      '--vc-border': '#1c1c21',
      '--vc-text': '#fafafa',
      '--vc-muted': '#8a8a93',
    },
  },
  neutral_grade: {
    id: 'neutral_grade',
    name: 'Colorist Neutral Grey',
    badge: 'Colorist',
    bgClass: 'bg-[#181818] text-neutral-100',
    surfaceClass: 'bg-[#202020]',
    borderClass: 'border-[#303030]',
    textClass: 'text-neutral-100',
    accentClass: 'text-amber-400 bg-amber-600',
    cssVars: {
      '--vc-bg': '#181818',
      '--vc-surface': '#202020',
      '--vc-surface-2': '#2a2a2a',
      '--vc-border': '#343434',
      '--vc-text': '#ededed',
      '--vc-muted': '#9e9e9e',
    },
  },
  neon: {
    id: 'neon',
    name: 'Tokyo Synthwave',
    badge: 'Neon',
    bgClass: 'bg-slate-950 text-slate-100',
    surfaceClass: 'bg-slate-900/80',
    borderClass: 'border-fuchsia-900/40',
    textClass: 'text-fuchsia-50',
    accentClass: 'text-fuchsia-400 bg-fuchsia-600',
    cssVars: {
      '--vc-bg': '#070614',
      '--vc-surface': '#0f0c24',
      '--vc-surface-2': '#191438',
      '--vc-border': '#3b1d5e',
      '--vc-text': '#f5f0ff',
      '--vc-muted': '#a59ec9',
    },
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset Gold',
    badge: 'Sunset',
    bgClass: 'bg-stone-950 text-amber-50',
    surfaceClass: 'bg-stone-900/75',
    borderClass: 'border-stone-800',
    textClass: 'text-amber-50',
    accentClass: 'text-amber-400 bg-amber-600',
    cssVars: {
      '--vc-bg': '#0e0a08',
      '--vc-surface': '#19130f',
      '--vc-surface-2': '#251c16',
      '--vc-border': '#3b2c22',
      '--vc-text': '#fff8eb',
      '--vc-muted': '#b89f8d',
    },
  },
  catppuccin: {
    id: 'catppuccin',
    name: 'Catppuccin Mocha',
    badge: 'Mocha',
    bgClass: 'bg-[#1e1e2e] text-[#cdd6f4]',
    surfaceClass: 'bg-[#181825]',
    borderClass: 'border-[#313244]',
    textClass: 'text-[#cdd6f4]',
    accentClass: 'text-[#cba6f7] bg-[#89b4fa]',
    cssVars: {
      '--vc-bg': '#1e1e2e',
      '--vc-surface': '#181825',
      '--vc-surface-2': '#242538',
      '--vc-border': '#313244',
      '--vc-text': '#cdd6f4',
      '--vc-muted': '#a6adc8',
    },
  },
  nord: {
    id: 'nord',
    name: 'Nord Frost',
    badge: 'Nord',
    bgClass: 'bg-[#2e3440] text-[#eceff4]',
    surfaceClass: 'bg-[#242933]',
    borderClass: 'border-[#3b4252]',
    textClass: 'text-[#eceff4]',
    accentClass: 'text-[#88c0d0] bg-[#5e81ac]',
    cssVars: {
      '--vc-bg': '#242933',
      '--vc-surface': '#2e3440',
      '--vc-surface-2': '#3b4252',
      '--vc-border': '#434c5e',
      '--vc-text': '#eceff4',
      '--vc-muted': '#d8dee9',
    },
  },
  emerald: {
    id: 'emerald',
    name: 'Matrix Emerald',
    badge: 'Emerald',
    bgClass: 'bg-[#04100a] text-emerald-50',
    surfaceClass: 'bg-[#081b12]',
    borderClass: 'border-emerald-900/50',
    textClass: 'text-emerald-50',
    accentClass: 'text-emerald-400 bg-emerald-600',
    cssVars: {
      '--vc-bg': '#04100a',
      '--vc-surface': '#081b12',
      '--vc-surface-2': '#0d291b',
      '--vc-border': '#134e32',
      '--vc-text': '#ecfdf5',
      '--vc-muted': '#86efac',
    },
  },
  light: {
    id: 'light',
    name: 'Clean Studio Light',
    badge: 'Light',
    isLight: true,
    bgClass: 'bg-slate-100 text-slate-900',
    surfaceClass: 'bg-white',
    borderClass: 'border-slate-200',
    textClass: 'text-slate-900',
    accentClass: 'text-indigo-600 bg-indigo-600 text-white',
    cssVars: {
      '--vc-bg': '#f1f5f9',
      '--vc-surface': '#ffffff',
      '--vc-surface-2': '#e2e8f0',
      '--vc-border': '#cbd5e1',
      '--vc-text': '#0f172a',
      '--vc-muted': '#475569',
    },
  },
};
