import { describe, expect, test } from 'vitest';
import { REGULAR } from './font.js';
import { fitText, fitTexts, hasRoom, LINE_STEP, PARAGRAPH_GAP, type TextRoom } from './text.js';
import { measureText } from './text-width.js';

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

/** Only a guard against work that grows with the square of the length, so a busy machine passes: this takes milliseconds. */
const LONG_ENOUGH = 4000;

test.each([['one word', 'W'], ['a word with a place to break at every turn', 'asana'], ['many words', 'a ']])(
  'a text that never ends does not stall the picture: %s', (_, part) => {
    const text = part.repeat(20_000 / part.length);
    const start = performance.now();
    const { lines } = fitText([text], room({ maxHeight: Infinity }));
    expect(performance.now() - start).toBeLessThan(LONG_ENOUGH);
    expect(lines.map((line) => line.text).join('').replaceAll(/[ -]/g, '')).toBe(text.replaceAll(' ', ''));
  });
