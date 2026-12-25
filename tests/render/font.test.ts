import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { create, type Font } from 'fontkit';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { FONT, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { files } from '@franzenzenhofer/asanakit-library';
import { beforeAll, describe, expect, test } from 'vitest';
import { galleryExamples } from '../../scripts/gallery.js';
import { sequencePages } from '../../scripts/sequence-pages.js';
import { OUTLINES_FILE, typefaceOutlinesSource } from '../../scripts/typeface-notice.js';

/** The letters that Sanskrit in Latin script has beyond English. */
const IAST = [...'āīūṛṝḷṅñṭḍṇśṣṃḥ'].flatMap((letter) => [letter, letter.toUpperCase()]);

const { resolve } = createRequire(import.meta.url);

const readFace = async (file: string): Promise<Font> => {
  const font = create(await readFile(resolve(`@franzenzenhofer/asanakit-engine/fonts/${file}`)));
  if (!('characterSet' in font)) throw new Error(`${file} holds more than one font`);
  return font;
};

const missingIn = (font: Font, characters: Iterable<string>): string[] =>
  [...new Set(characters)].filter((character) => !font.hasGlyphForCodePoint(character.codePointAt(0) ?? 0));

/** Titles, Sanskrit names, cues, annotations, whole pages: every kind of text the engine draws. */
const pictures = (): string[] => {
  const library = bundledLibrary();
  return [
    ...[...library.poses.values()].map((pose) => renderSvg(pose, { title: true })),
    ...[...library.sequences.values()].flatMap((sequence) => sequencePages(sequence, library)),
    ...galleryExamples(library).map(({ svg }) => svg),
  ];
};

/** What is written in a picture, with the signs the engine adds itself, such as the marks for the breath. */
const writtenIn = (svg: string): string => [...svg.matchAll(/<text[^>]*>([^<]*)</g)].map(([, text = '']) => text).join('');

/** Only the titles of the Studio ask for it, so the engine's list of faces does not have it. */
const MEDIUM = { file: 'SourceSans3-Medium.ttf', weight: 500, style: 'normal' } as const;

describe.each([...FONT.faces, MEDIUM])('$file', ({ file, weight, style }) => {
  let font: Font;

  beforeAll(async () => {
    font = await readFace(file);
  });

  test('is the weight and style the engine says it is', () => {
    expect(font['OS/2'].usWeightClass).toBe(weight);
    expect(font.italicAngle !== 0).toBe(style === 'italic');
  });

  test('has the letters of Sanskrit in Latin script, small and capital', () => {
    expect(IAST).toHaveLength(30);
    expect(missingIn(font, IAST)).toEqual([]);
  });

  test('has every character of the bundled poses and sequences', () => {
    const written = files.flatMap(({ text }) => [...text]).filter((character) => character !== '\n');
    expect(missingIn(font, written)).toEqual([]);
  });

  test('has every character that pictures show', () => {
    expect(missingIn(font, pictures().map(writtenIn).join(''))).toEqual([]);
  });
});

const attribute = (tag: string, name: string): string | undefined => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];

const askedBy = (tag: string): string =>
  [attribute(tag, 'font-family'), attribute(tag, 'font-weight') ?? 400, attribute(tag, 'font-style') ?? 'normal'].join(' | ');

test('pictures ask for the bundled font only, and for every face that is bundled', () => {
  const asked = pictures().flatMap((svg) => [...svg.matchAll(/<text[^>]*>/g)].map(([tag]) => askedBy(tag)));
  const bundled = FONT.faces.map(({ weight, style }) => [FONT.cssFamily, weight, style].join(' | '));
  expect([...new Set(asked)].sort()).toEqual(bundled.sort());
});

test('the notice of the Studio that its typeface is missing is drawn from these files', async () => {
  expect(await readFile(OUTLINES_FILE, 'utf8'), 'run `npm run font:notice`').toBe(await typefaceOutlinesSource());
});

test('the list of files in fonts/README.md has every file with its SHA-256', async () => {
  const folder = dirname(resolve('@franzenzenhofer/asanakit-engine/fonts/README.md'));
  const names = (await readdir(folder)).filter((name) => name.endsWith('.ttf')).sort();
  const sums = await Promise.all(names.map(async (name) => createHash('sha256').update(await readFile(join(folder, name))).digest('hex')));
  const listed = [...(await readFile(join(folder, 'README.md'), 'utf8')).matchAll(/^\| `(.+\.ttf)` \|.*\| `([\da-f]{64})` \|$/gm)];
  expect(listed.map(([, name, sum]) => [name, sum]).sort()).toEqual(names.map((name, index) => [name, sums[index]]));
});
