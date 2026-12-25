import { readFile } from 'node:fs/promises';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { FONT, projectLandmarks, renderSvg, type PoseSpec, type RenderOptions } from '@franzenzenhofer/asanakit-engine';
import { files } from '@franzenzenhofer/asanakit-library';
import type { Font } from 'fontkit';
import { beforeAll, describe, expect, test } from 'vitest';
import { fontWidthsSource, readFont, WIDTHS_FILE } from '../../scripts/font-widths.js';
import { sequencePages } from '../../scripts/sequence-pages.js';

/** The share of the picture that a line of text may be wide. */
const WIDEST_LINE = 0.9;

/** No bundled text is smaller than these shares of the picture height. */
const SMALLEST_TITLE = 0.045;
const SMALLEST_SANSKRIT = 0.0247;
const SMALLEST_CUE = 0.0252;

interface Line {
  readonly layer: string;
  readonly text: string;
  readonly y: number;
  readonly size: number;
  /** Measured with the font file itself, kerning included. */
  readonly width: number;
}

const fonts = new Map<string, Font>();

beforeAll(async () => {
  for (const { file, weight, style } of FONT.faces) fonts.set(`${weight} ${style}`, await readFont(file));
});

const attribute = (tag: string, name: string): string | undefined => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];

const unescape = (text: string): string => text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');

const realWidth = (tag: string, text: string, size: number): number => {
  const face = `${attribute(tag, 'font-weight') ?? '400'} ${attribute(tag, 'font-style') ?? 'normal'}`;
  const font = fonts.get(face);
  if (font === undefined) throw new Error(`no bundled face is ${face}`);
  return (font.layout(text).advanceWidth * size) / font.unitsPerEm;
};

const linesIn = (svg: string): Line[] =>
  [...svg.matchAll(/<g data-layer="(title|caption)">(.*?)<\/g>/gs)].flatMap(([, layer = '', content = '']) =>
    [...content.matchAll(/(<text[^>]*>)([^<]*)</g)].map(([, tag = '', escaped = '']) => {
      const text = unescape(escaped);
      const size = Number(attribute(tag, 'font-size'));
      const kind = attribute(tag, 'font-style') === 'italic' ? 'sanskrit' : layer;
      return { layer: kind, text, y: Number(attribute(tag, 'y')), size, width: realWidth(tag, text, size) };
    }),
  );

const poses = [...bundledLibrary().poses.values()];

const WORDS: RenderOptions = { title: true, caption: true };

const textOf = (lines: readonly Line[], layer: string): string =>
  lines.filter((line) => line.layer === layer).map(({ text }) => text).join(' ');

const smallest = (lines: readonly Line[], layer: string): number =>
  Math.min(...lines.filter((line) => line.layer === layer).map(({ size }) => size));

const SIZES = [
  { width: 600, height: 800 },
  { width: 390, height: 390 },
  { width: 900, height: 300 },
];

describe.each(SIZES)('every bundled pose with title and cues, $width x $height', ({ width, height }) => {
  const drawn = (): { pose: PoseSpec; lines: Line[] }[] =>
    poses.map((pose) => ({ pose, lines: linesIn(renderSvg(pose, { ...WORDS, width, height })) }));

  test('no line of text is wider than 0.9 of the picture', () => {
    const lines = drawn().flatMap((picture) => picture.lines);
    expect(lines.length).toBeGreaterThan(poses.length * 3);
    expect(lines.filter((line) => line.width > WIDEST_LINE * width)).toEqual([]);
  });

  test('every word is there', () => {
    for (const { pose, lines } of drawn()) {
      expect(textOf(lines, 'title')).toBe(pose.name);
      expect(textOf(lines, 'sanskrit')).toBe(pose.sanskrit ?? '');
      expect(textOf(lines, 'caption')).toBe(pose.cues.join(' '));
    }
  });

  test('no text is smaller than the minimum', () => {
    const lines = drawn().flatMap((picture) => picture.lines);
    expect(smallest(lines, 'title') / height).toBeGreaterThanOrEqual(SMALLEST_TITLE - 1e-5);
    expect(smallest(lines, 'sanskrit') / height).toBeGreaterThanOrEqual(SMALLEST_SANSKRIT);
    expect(smallest(lines, 'caption') / height).toBeGreaterThanOrEqual(SMALLEST_CUE - 1e-5);
  });

  test('text keeps clear of the figure, of other lines and of the edges', () => {
    for (const { pose, lines } of drawn()) {
      const body = Object.values(projectLandmarks(pose, { ...WORDS, width, height })).map(({ y }) => y);
      const names = lines.filter(({ layer }) => layer !== 'caption');
      const cues = lines.filter(({ layer }) => layer === 'caption');
      expect(Math.min(...lines.map(({ y, size }) => y - size))).toBeGreaterThanOrEqual(0);
      expect(Math.max(...lines.map(({ y, size }) => y + size / 3))).toBeLessThanOrEqual(height);
      expect(Math.max(...names.map(({ y, size }) => y + size / 3))).toBeLessThan(Math.min(...body));
      if (cues.length > 0) expect(Math.min(...cues.map(({ y, size }) => y - size))).toBeGreaterThan(Math.max(...body));
      lines.slice(1).forEach((line, i) => expect(line.y - (lines[i]?.y ?? 0)).toBeGreaterThanOrEqual(line.size));
    }
  });
});

test('very long words and texts stay in the picture and leave a fifth of it to the figure', () => {
  const [pose] = poses;
  if (pose === undefined) throw new Error('the library is empty');
  const long = { ...pose, name: 'Name'.repeat(200), sanskrit: 'Nāma '.repeat(200), cues: Array(60).fill('Breathe & '.repeat(12)) as string[] };
  const lines = linesIn(renderSvg(long, WORDS));
  const top = Math.max(...lines.filter(({ layer }) => layer !== 'caption').map(({ y }) => y));
  const bottom = Math.min(...lines.filter(({ layer }) => layer === 'caption').map(({ y, size }) => y - size));
  expect(lines.filter((line) => line.width > WIDEST_LINE * 600)).toEqual([]);
  expect(Math.max(...lines.map(({ y }) => y))).toBeLessThan(800);
  expect(bottom - top).toBeGreaterThan(800 / 5);
});

describe('the letter widths of the engine', () => {
  test('are the ones of the font files', async () => {
    expect(await readFile(WIDTHS_FILE, 'utf8'), 'run `npm run font:widths`').toBe(await fontWidthsSource());
  });

  test('cover every character of the bundled poses, sequences and sheets', async () => {
    const library = bundledLibrary();
    const pages = [...library.sequences.values()].flatMap((sequence) => sequencePages(sequence, library));
    const printed = pages.flatMap((svg) => [...svg.matchAll(/<text[^>]*>([^<]*)</g)].map(([, text = '']) => text));
    const table = await readFile(WIDTHS_FILE, 'utf8');
    const known = new Set([...table.replace(/\\u([0-9a-f]{4})/g, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))]);
    const characters = new Set([...files.map(({ text }) => text), ...printed].join('').replaceAll('\n', ''));
    expect([...characters].filter((character) => !known.has(character))).toEqual([]);
  });
});
