import { describe, it, expect } from 'vitest';
import {
  FEATURE_REGISTRY,
  FeatureDomain,
  getAutomationEligibleOps,
  getFeatureRegistry,
  getFeatureRegistryStats,
} from '../featureRegistry';

const ALL_DOMAINS: FeatureDomain[] = [
  'watermark',
  'crop_frame',
  'color_grade',
  'visual_fx',
  'audio_dsp',
  'text_subtitles',
  'stickers_badges',
  'video_layers',
  'timeline_nle',
  'multi_clip_tools',
  'mobile_gesture_ux',
  'workspace_pwa',
];

describe('featureRegistry (1,000+ Feature/UI/UX & Automation Catalog)', () => {
  it('registers at least 1,000 documented features, UI, UX, and automation ops', () => {
    const registry = getFeatureRegistry();
    expect(registry.length).toBeGreaterThanOrEqual(1000);
    expect(FEATURE_REGISTRY.length).toBe(registry.length);
  });

  it('assigns unique non-empty IDs, titles, and descriptions to every entry', () => {
    const seenIds = new Set<string>();
    for (const item of FEATURE_REGISTRY) {
      expect(item.id.trim().length).toBeGreaterThan(0);
      expect(item.title.trim().length).toBeGreaterThan(3);
      expect(item.description.trim().length).toBeGreaterThan(10);
      expect(seenIds.has(item.id)).toBe(false);
      seenIds.add(item.id);
    }
  });

  it('covers all 12 core editor and workspace domains with consistent stats', () => {
    const stats = getFeatureRegistryStats();
    expect(stats.total).toBe(FEATURE_REGISTRY.length);
    expect(stats.implementedCount + stats.plannedCount).toBe(stats.total);
    expect(stats.implementedCount).toBeGreaterThan(800);
    expect(stats.automationSafeCount).toBeGreaterThan(500);

    for (const domain of ALL_DOMAINS) {
      expect(stats.byDomain[domain]).toBeGreaterThan(20);
    }
  });

  it('ensures every automation-eligible op maps cleanly to a concrete EditorOperationType', () => {
    const ops = getAutomationEligibleOps();
    expect(ops.length).toBeGreaterThan(500);

    for (const op of ops) {
      expect(op.implemented).toBe(true);
      expect(op.automationSafe).toBe(true);
      expect(typeof op.automationOpType).toBe('string');
      expect((op.automationOpType || '').length).toBeGreaterThan(0);
    }
  });
});
