import { describe, expect, it } from 'vitest';
import { fileName } from './file-name.js';

describe('the name of a file', () => {
  it('is the name the teacher gave, with its umlauts and Sanskrit letters', () => {
    expect(fileName('Übung für Śavāsana', 'pdf')).toBe('Übung für Śavāsana.pdf');
    // Letters in one piece: a Mac may give them in two, and Windows would show another name beside the same one.
    expect(fileName('Vi\u0304rabhadra\u0304sana', 'pdf')).toBe('V\u012Brabhadr\u0101sana.pdf');
  });

  it('has no character that Windows or macOS refuses', () => {
    expect(fileName('Tuesday 18:00 / "hips" <easy>?*|\\', 'pdf')).toBe('Tuesday 18 00 hips easy.pdf');
    expect(fileName('one\n\ttwo\u200B\u202Ethree', 'pdf')).toBe('one two three.pdf');
  });

  it('does not begin with a dot, which hides a file, and has no dot or space before the ending', () => {
    expect(fileName(' ..notes.. ', 'pdf')).toBe('notes.pdf');
  });

  it('is no device of Windows', () => {
    expect(['con', 'Aux', 'LPT1', 'nul.old'].map((name) => fileName(name, 'yaml'))).toEqual(['con_.yaml', 'Aux_.yaml', 'LPT1_.yaml', 'nul_.old.yaml']);
    expect(fileName('Constance', 'pdf')).toBe('Constance.pdf');
  });

  it('is short enough for every disk, and no letter is cut in two', () => {
    const name = fileName('ṭ'.repeat(400), 'sheet.yaml');
    expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(255);
    expect(name).toMatch(/^ṭ+\.sheet\.yaml$/);
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
    expect(fileName(family.repeat(30), 'pdf').replaceAll(family, '')).toBe('.pdf');
  });

  it('is there even when nothing of the name can stay', () => {
    expect(fileName('???', 'pdf')).toBe('asanakit.pdf');
  });
});
