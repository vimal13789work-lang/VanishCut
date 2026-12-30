import { describe, it, expect } from 'vitest';
import { THEMES, StudioTheme } from '../../types/theme';
import { FilterPreset } from '../../types/editor';
import { createDefaultEditorState } from '../automationPipeline';
import { buildCanvasFilterString } from '../videoEngine';

const ALL_PRESETS: FilterPreset[] = [
  'normal',
  'cyberpunk',
  'vintage',
  'warm',
  'noir',
  'vivid',
  'teal_orange',
  'sunset',
  'y2k',
  'anime',
  'glitch',
  'cold_steel',
];

describe('themes and canvas color grading filters', () => {
  it('defines all 9 workspace themes with required CSS variables and light/dark parity', () => {
    const keys = Object.keys(THEMES) as StudioTheme[];
    expect(keys.length).toBeGreaterThanOrEqual(9);
    expect(THEMES.light.isLight).toBe(true);
    expect(THEMES.dark.isLight).toBeFalsy();

    for (const key of keys) {
      const t = THEMES[key];
      expect(t.id).toBe(key);
      expect(t.cssVars['--vc-bg']).toMatch(/^#/);
      expect(t.cssVars['--vc-surface']).toMatch(/^#/);
      expect(t.cssVars['--vc-text']).toMatch(/^#/);
    }
  });

  it('generates valid Canvas 2D CSS filter strings across all presets and effect flags', () => {
    const base = createDefaultEditorState(10);

    for (const preset of ALL_PRESETS) {
      const str = buildCanvasFilterString(
        { ...base.filters, preset, exposure: 10, sharpen: 25, vibrance: 15 },
        base.effects
      );
      expect(str).toContain('brightness(');
      expect(str).toContain('contrast(');
      expect(str).toContain('saturate(');
    }

    const inverted = buildCanvasFilterString(base.filters, {
      ...base.effects,
      invert: true,
    });
    expect(inverted).toContain('invert(100%)');

    const sketch = buildCanvasFilterString(base.filters, {
      ...base.effects,
      sketch: true,
    });
    expect(sketch).toContain('saturate(0%)');
  });
});
