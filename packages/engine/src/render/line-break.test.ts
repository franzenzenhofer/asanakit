import { describe, expect, test } from 'vitest';
import { REGULAR } from './font.js';
import { wrapText } from './line-break.js';
import { measureText } from './text-width.js';

const CUE = 'Press the whole forearm down and lift the shoulders away from the floor';

describe('wrapText', () => {
  test('breaks at spaces, keeps every word and stays inside', () => {
    const lines = wrapText(CUE, REGULAR, 20, 200);
    expect(lines.length).toBeGreaterThan(2);
    expect(lines.join(' ')).toBe(CUE);
    for (const line of lines) expect(measureText(line, REGULAR, 20)).toBeLessThanOrEqual(200);
  });

  test('leaves a text alone that fits', () => {
    expect(wrapText(CUE, REGULAR, 20, 2000)).toEqual([CUE]);
  });

  test('breaks a word between letters that is too wide on its own, and keeps accents with their letter', () => {
    const word = 'a\u0304'.repeat(40);
    const lines = wrapText(`to ${word} up`, REGULAR, 20, 100);
    expect(lines.join('').replaceAll(/[ -]/g, '')).toBe(`to${word}up`);
    for (const line of lines) {
      expect(measureText(line, REGULAR, 20)).toBeLessThanOrEqual(100);
      expect(line).not.toMatch(/^\p{M}/u);
    }
  });

  test('breaks such a word after a hyphen first', () => {
    const width = measureText('Downward-Fac', REGULAR, 20);
    expect(wrapText('The Downward-Facing Dog', REGULAR, 20, width)).toEqual(['The', 'Downward-', 'Facing Dog']);
    expect(wrapText('Downward-Facing Dog', REGULAR, 20, 2000)).toEqual(['Downward-Facing Dog']);
  });

  test('gives a word that is torn between letters a hyphen, and leaves no single letter behind', () => {
    const lines = wrapText('Handgelenksentlastung', REGULAR, 20, 100);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.slice(0, -1).every((line) => /\p{L}-$/u.test(line))).toBe(true);
    expect(lines.map((line) => line.replace(/-$/, '')).join('')).toBe('Handgelenksentlastung');
    for (const line of lines) expect(measureText(line, REGULAR, 20)).toBeLessThanOrEqual(100);
    const almost = measureText('Handgelenksentlastung', REGULAR, 20) - 0.1;
    expect(wrapText('Handgelenksentlastung', REGULAR, 20, almost).at(-1)?.length).toBeGreaterThanOrEqual(3);
  });

  test('tears the name of an asana before "āsana", with accents or without', () => {
    const almost = (word: string): number => measureText(word, REGULAR, 20) - 0.1;
    expect(wrapText('Supta Pādāṅguṣṭhāsana', REGULAR, 20, almost('Pādāṅguṣṭhāsana'))).toEqual(['Supta', 'Pādāṅguṣṭh-', 'āsana']);
    expect(wrapText('Paścimottānāsana A', REGULAR, 20, almost('Paścimottānāsana'))).toEqual(['Paścimottān-', 'āsana A']);
    expect(wrapText('Paschimottanasana', REGULAR, 20, almost('Paschimottanasana'))).toEqual(['Paschimottan-', 'asana']);
  });

  test('puts no hyphen into a number or an address', () => {
    expect(wrapText('1234567890', REGULAR, 20, 50).join('')).toBe('1234567890');
  });

  test('has no line for a text without words', () => {
    expect(wrapText('  ', REGULAR, 20, 100)).toEqual([]);
  });
});
