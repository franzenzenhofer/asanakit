/**
 * The pictures that stand for the Studio elsewhere: in a tab, on a home screen, and in a message with its link.
 *
 *   npm run studio:pictures     draw them from docs/design/tokens.css and write them into apps/studio/public
 *
 * This command is the only thing that writes them; tests/scripts/studio-pictures.test.ts draws the marks again and compares.
 */
import { readFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import { renderSvg } from '@franzenzenhofer/asanakit-engine';
import { create, type Font } from 'fontkit';
import { documentOf, placedAt, type Size, type Svg } from './nested-svg.js';
import { MARK_BOX, markPath } from './studio-mark.js';

export const PUBLIC_FOLDER = fileURLToPath(new URL('../apps/studio/public/', import.meta.url));

const TOKENS = readFileSync(new URL('../docs/design/tokens.css', import.meta.url), 'utf8');

const token = (name: string): string => {
  const [, value] = new RegExp(`--${name}: ([^;]+);`).exec(TOKENS) ?? [];
  if (value === undefined) throw new Error(`docs/design/tokens.css has no --${name}`);
  return value;
};

const paper = ({ width, height }: Size): Svg => `<rect width="${width}" height="${height}" fill="${token('paper')}"/>`;

/** The mark in the middle of a square, with this much air around it, in units of its own square. */
const markIn = (size: number, air: number): Svg => {
  const scale = size / (MARK_BOX + 2 * air);
  return `<path transform="scale(${scale}) translate(${air} ${air})" d="${markPath()}" fill="${token('ink')}"/>`;
};

const squareOf = (width: number, air: number): Svg => documentOf({ width, height: width }, [paper({ width, height: width }), markIn(width, air)]);

/** In a tab every pixel counts, so the mark goes to the edges. */
const tabMark = (): Svg => squareOf(32, 2);

/** The whole square is paper, because each platform cuts its own shape. */
const appIcon = (): Svg => squareOf(512, 22);

interface Words {
  readonly at: readonly [x: number, y: number];
  readonly size: number;
  readonly face?: 'Regular' | 'Italic';
  readonly color?: string;
}

const bookFont = async (face: string): Promise<Font> =>
  create(await readFile(new URL(`../apps/studio/fonts/EBGaramond-${face}.ttf`, import.meta.url))) as Font;

/** Words in the serif of the Studio, as outlines: pictures are drawn with the font of the engine, which is another one. */
const bookWords = async (text: string, { at: [x, y], size, face = 'Regular', color = token('ink') }: Words): Promise<Svg> => {
  const font = await bookFont(face);
  const { glyphs, positions } = font.layout(text);
  let end = 0;
  const paths = glyphs.map((glyph, index) => {
    const { xAdvance = 0, xOffset = 0, yOffset = 0 } = positions[index] ?? {};
    const path = glyph.path.translate(end + xOffset, yOffset).toSVG();
    end += xAdvance;
    return path;
  });
  const scale = size / font.unitsPerEm;
  return `<path transform="translate(${x} ${y}) scale(${scale} ${-scale})" d="${paths.join('')}" fill="${color}"/>`;
};

/** The size that messengers and networks ask for. */
export const PREVIEW: Size = { width: 1200, height: 630 };

/** The logo, and an asana with its two names. */
const linkPreview = async (): Promise<Svg> => {
  const warrior = bundledLibrary().poses.get('virabhadrasana-b');
  if (warrior === undefined) throw new Error('the library has no Warrior II');
  const figure = renderSvg(warrior, { width: 1080, height: 440, background: 'none', styleOverride: { padding: 0.02 } });
  return documentOf(PREVIEW, [
    paper(PREVIEW),
    placedAt(60, 50, [figure]),
    placedAt(60, 34, [markIn(84, 0)]),
    await bookWords('asanakit', { at: [160, 102], size: 68 }),
    await bookWords(warrior.name, { at: [60, 545], size: 64 }),
    await bookWords(warrior.sanskrit ?? '', { at: [60, 594], size: 40, face: 'Italic', color: token('soft') }),
  ]);
};

/** By the name of the file. */
export const studioMarks = (): Readonly<Record<string, Uint8Array | string>> => ({
  'favicon.svg': tabMark(),
  'icon-192.png': renderPng(appIcon(), { width: 192 }),
  'icon-512.png': renderPng(appIcon(), { width: 512 }),
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pictures = { ...studioMarks(), 'link-preview.png': renderPng(await linkPreview(), { width: PREVIEW.width }) };
  for (const [name, picture] of Object.entries(pictures)) {
    await writeFile(join(PUBLIC_FOLDER, name), picture);
    console.log(`wrote apps/studio/public/${name}, ${(Buffer.byteLength(picture) / 1000).toFixed(1)} KB`);
  }
}
