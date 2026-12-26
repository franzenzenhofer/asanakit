import { describe, expect, test } from 'vitest';
import { FONT, REGULAR, SEMIBOLD } from './font.js';
import { FONT_WIDTHS } from './font-widths.js';
import { fitText, fitTexts, hasRoom, LINE_STEP, measureText, PARAGRAPH_GAP, wrapText, type TextRoom } from './text.js';

const CUE = 'Press the whole forearm down and lift the shoulders away from the floor';

const room = (changes: Partial<TextRoom> = {}): TextRoom => ({
  face: REGULAR,
  size: 20,
  minSize: 10,
  width: 300,
  height: 60,
  maxHeight: 200,
  ...changes,
});

const written = (paragraphs: readonly string[], inRoom: TextRoom): string[] =>
  fitText(paragraphs, inRoom).lines.map(({ text }) => text);

describe('measureText', () => {
  test('adds up the letters and grows with the size', () => {
    const one = measureText('a', REGULAR, 10);
    expect(measureText('aaa', REGULAR, 20)).toBeCloseTo(6 * one, 9);
    expect(measureText('', REGULAR, 20)).toBe(0);
  });

  test('knows that the faces differ', () => {
    expect(measureText(CUE, SEMIBOLD, 20)).toBeGreaterThan(measureText(CUE, REGULAR, 20));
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

describe('texts that belong together', () => {
  const NAMES = ['Boat', 'Pose Dedicated to the Sage Marichi'];
  const inTwoLines = room({ width: 150, lines: 2 });

  test('have the size at which the longest of them keeps to its lines', () => {
    const [short, long] = fitTexts(NAMES, inTwoLines);
    expect(long).toEqual(fitText(NAMES.slice(1), inTwoLines));
    expect(long?.lines).toHaveLength(2);
    expect(long?.size).toBeLessThan(20);
    expect(short).toMatchObject({ size: long?.size, lines: [{ text: 'Boat' }] });
  });

  test('take more lines at the minimum size, where they cannot keep to theirs', () => {
    const narrow = { ...inTwoLines, width: 60 };
    expect(fitTexts(NAMES, narrow).map(({ size, lines }) => [size, lines.length > 2])).toEqual([[10, false], [10, true]]);
    expect(hasRoom(NAMES, narrow)).toBe(false);
    expect(hasRoom(NAMES, inTwoLines)).toBe(true);
  });

  test('have no room where a word would have to be torn', () => {
    expect(hasRoom(['Pascimottanasana'], { ...inTwoLines, width: 50 })).toBe(false);
  });
});

describe('a block', () => {
  test('knows whether a word of it is torn; a hyphen of the word itself tears nothing', () => {
    const tornAt = (text: string, width: number): boolean => fitText([text], room({ size: 20, minSize: 20, width })).torn;
    expect(tornAt('Pascimottanasana A', 100)).toBe(true);
    expect(tornAt('Pascimottanasana A', 300)).toBe(false);
    expect(tornAt('Downward-Facing Dog', measureText('Downward-', REGULAR, 20) + 1)).toBe(false);
  });
});

describe('fitText', () => {
  test('keeps the normal size when the text has room', () => {
    expect(fitText(['Lift the chest'], room())).toMatchObject({ size: 20, lines: [{ text: 'Lift the chest', dy: 0 }] });
  });

  test('gets smaller until the height is kept, and not smaller than needed', () => {
    const { size, height } = fitText([CUE, CUE], room({ height: 80 }));
    expect(size).toBeLessThan(20);
    expect(size).toBeGreaterThan(10);
    expect(height).toBeLessThanOrEqual(80);
    expect(fitText([CUE, CUE], room({ height: 80, minSize: size + 0.6 })).height).toBeGreaterThan(80);
  });

  test('gets smaller before it breaks a word', () => {
    const word = 'Pascimottanasana';
    const { size, lines } = fitText([word], room({ width: 100 }));
    expect(size).toBeLessThan(20);
    expect(lines.map(({ text }) => text)).toEqual([word]);
  });

  test('at the minimum size takes more height, and breaks a word that is still too wide', () => {
    const word = 'Pascimottanasana'.repeat(4);
    const inRoom = room({ width: 100, height: 12 });
    const { size, height } = fitText([word], inRoom);
    expect(size).toBe(10);
    expect(height).toBeGreaterThan(12);
    expect(written([word], inRoom).join('').replaceAll('-', '')).toBe(word);
  });

  test('goes below the minimum size only to stay under the greatest height, and leaves nothing out', () => {
    const paragraphs = Array.from({ length: 40 }, () => CUE);
    const { size, height } = fitText(paragraphs, room());
    expect(size).toBeLessThan(10);
    expect(height).toBeLessThanOrEqual(200);
    expect(written(paragraphs, room()).join(' ')).toBe(paragraphs.join(' '));
  });

  test('puts a wider gap between paragraphs than between lines', () => {
    const { size, lines } = fitText(['one two', 'three'], room({ size: 10, width: measureText('two', REGULAR, 10) * 1.4 }));
    expect(lines.map(({ text }) => text)).toEqual(['one', 'two', 'three']);
    expect(lines.map(({ dy }) => dy / size)).toEqual([0, LINE_STEP, 2 * LINE_STEP + PARAGRAPH_GAP]);
  });

  test('says so when there is no room at all', () => {
    expect(() => fitText([CUE], room({ maxHeight: 0 }))).toThrow('no room');
  });
});
