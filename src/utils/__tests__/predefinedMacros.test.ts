import { describe, it, expect } from 'vitest';
import { PREDEFINED_MACROS } from '../predefinedMacros';
import {
  applyEditorOperation,
  createDefaultEditorState,
  sanitizeEditorState,
} from '../automationPipeline';

describe('predefinedMacros', () => {
  it('contains rich macro recipes with unique IDs and metadata', () => {
    expect(PREDEFINED_MACROS.length).toBeGreaterThanOrEqual(15);
    const seen = new Set<string>();
    for (const macro of PREDEFINED_MACROS) {
      expect(macro.id.trim().length).toBeGreaterThan(0);
      expect(seen.has(macro.id)).toBe(false);
      seen.add(macro.id);
      expect(macro.name.length).toBeGreaterThan(2);
      expect(macro.actionsSummary.length).toBeGreaterThan(0);
    }
  });

  it('produces valid, bounded edits across 16:9, 9:16, and 1:1 dimensions via automationPipeline', () => {
    const dimensions = [
      { duration: 12, videoWidth: 1920, videoHeight: 1080 },
      { duration: 8, videoWidth: 1080, videoHeight: 1920 },
      { duration: 5, videoWidth: 1080, videoHeight: 1080 },
    ];

    for (const dim of dimensions) {
      for (const macro of PREDEFINED_MACROS) {
        const ctx = { ...dim, currentTime: 0 };
        const initial = createDefaultEditorState(dim.duration);
        const { nextState } = applyEditorOperation(
          initial,
          { type: 'apply_macro', macroId: macro.id },
          ctx
        );
        const sanitized = sanitizeEditorState(nextState, dim.duration);

        expect(sanitized.crop.x).toBeGreaterThanOrEqual(0);
        expect(sanitized.crop.x + sanitized.crop.width).toBeLessThanOrEqual(100.01);
        expect(sanitized.crop.y + sanitized.crop.height).toBeLessThanOrEqual(100.01);
        expect(sanitized.settings.playbackRate).toBeGreaterThanOrEqual(0.25);
        expect(sanitized.settings.playbackRate).toBeLessThanOrEqual(4);
      }
    }
  });
});
