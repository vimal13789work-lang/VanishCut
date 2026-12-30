import { describe, it, expect } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  formatMarkersToChapters,
  importProjectFile,
  parseCubeLUTSummary,
  parseSubtitleContent,
} from '../projectPersistence';

describe('projectPersistence', () => {
  it('parses standard .SRT and WebVTT subtitle files accurately', () => {
    const srt = `1
00:00:01,500 --> 00:00:04,000
Hello world!

2
00:01:02,250 --> 00:01:05,750
Second line
with wrap`;

    const cues = parseSubtitleContent(srt);
    expect(cues).toHaveLength(2);
    expect(cues[0].startTime).toBeCloseTo(1.5, 2);
    expect(cues[0].endTime).toBeCloseTo(4.0, 2);
    expect(cues[0].text).toBe('Hello world!');
    expect(cues[1].startTime).toBeCloseTo(62.25, 2);
    expect(cues[1].text).toBe('Second line with wrap');

    const vtt = `WEBVTT

00:05.500 --> 00:08.000 align:middle
Short timestamp cue`;
    const vttCues = parseSubtitleContent(vtt);
    expect(vttCues).toHaveLength(1);
    expect(vttCues[0].startTime).toBeCloseTo(5.5, 2);
    expect(vttCues[0].endTime).toBeCloseTo(8.0, 2);
  });

  it('derives representative grade stats from .CUBE 3D LUT text', () => {
    const cube = `# Sample Warm LUT
TITLE "Golden Studio"
LUT_3D_SIZE 2
0.20 0.10 0.05
0.95 0.85 0.70`;

    const summary = parseCubeLUTSummary(cube, 'fallback.cube');
    expect(summary.name).toBe('Golden Studio');
    expect(summary.temperature).toBeGreaterThan(0);
    expect(summary.brightness).toBeGreaterThan(90);
    expect(summary.contrast).toBe(112);
  });

  it('formats timeline markers into sorted YouTube chapter timestamps with 00:00 Intro', () => {
    const text = formatMarkersToChapters([
      { id: 'm2', time: 65, label: 'Deep Dive', color: '#22d3ee' },
      { id: 'm1', time: 12, label: 'Main Topic', color: '#f59e0b' },
    ]);

    expect(text.split('\n')).toEqual([
      '00:00 Intro',
      '00:12 Main Topic',
      '01:05 Deep Dive',
    ]);
  });

  it('validates imported .vanishcut project JSON structure', async () => {
    const badFile = {
      text: async () => JSON.stringify({ hello: 'world' }),
    } as unknown as File;

    await expect(importProjectFile(badFile)).rejects.toThrow('Invalid .vanishcut project file format');
    expect(DEFAULT_PREFERENCES.autosaveEnabled).toBe(true);
    expect(DEFAULT_PREFERENCES.keymapPreset).toBe('vanishcut');
  });
});
