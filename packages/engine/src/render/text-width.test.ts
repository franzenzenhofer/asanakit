import { describe, expect, test } from 'vitest';
import { FONT, REGULAR, SEMIBOLD } from './font.js';
import { FONT_WIDTHS } from './font-widths.js';
import { measureText } from './text-width.js';

describe('measureText', () => {
  test('adds up the letters and grows with the size', () => {
    const one = measureText('a', REGULAR, 10);
    expect(measureText('aaa', REGULAR, 20)).toBeCloseTo(6 * one, 9);
    expect(measureText('', REGULAR, 20)).toBe(0);
  });

  test('knows that the faces differ', () => {
    expect(measureText('Lift the chest', SEMIBOLD, 20)).toBeGreaterThan(measureText('Lift the chest', REGULAR, 20));
  });

  test('counts a character outside the table as the widest one of the face', () => {
    for (const face of FONT.faces) {
      const widest = Math.max(...Object.keys(FONT_WIDTHS[face.file] ?? {}).map(Number));
      expect(measureText('瑜', face, 1000)).toBe(widest);
      expect(measureText('🧘', face, 1000)).toBe(widest);
    }
  });

  test('takes a letter with a separate accent for the one letter it is', () => {
    expect(measureText('a\u0304', REGULAR, 20)).toBe(measureText('ā', REGULAR, 20));
  });

  test('refuses a font file it has no widths for', () => {
    expect(() => measureText('a', { ...REGULAR, file: 'Other.ttf' }, 20)).toThrow('Other.ttf');
  });
});
