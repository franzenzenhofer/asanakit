import { describe, expect, it } from 'vitest';
import { sheetSchema } from '../format/index.js';
import { blankSheet } from './index.js';

describe('blankSheet', () => {
  it('is a valid sheet with one empty section, and a new one every time', () => {
    expect(sheetSchema.parse(blankSheet()).sections).toEqual([{ name: 'Practice', repeat: 1, steps: [], derivedFrom: [] }]);
    expect(blankSheet()).not.toBe(blankSheet());
  });
});
