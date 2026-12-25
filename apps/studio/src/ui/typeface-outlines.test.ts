import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NOTICE, OUTLINE_HEIGHT, RETRY, type Outline } from './typeface-outlines.js';

const DESIGN = readFileSync(new URL('../../../../docs/design/README.md', import.meta.url), 'utf8');

const sentenceOf = (outlines: readonly Outline[]): string => outlines.map(({ word }) => word).join(' ');

describe('the notice that the typeface is missing', () => {
  it('says what the design says', () => {
    expect(DESIGN).toContain(`show “${sentenceOf(NOTICE)}” and ${sentenceOf(RETRY)}.`);
  });

  it('has a drawing for every word that stays inside its line', () => {
    for (const { word, path } of [...NOTICE, ...RETRY]) {
      const heights = [...path.matchAll(/[\d.-]+ ([\d.-]+)(?=[A-Z]|$)/g)].map(([, y]) => Number(y));
      expect(heights.length, word).toBeGreaterThan(0);
      expect(Math.min(...heights), word).toBeGreaterThanOrEqual(0);
      expect(Math.max(...heights), word).toBeLessThanOrEqual(OUTLINE_HEIGHT);
    }
  });
});
