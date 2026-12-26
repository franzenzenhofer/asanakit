/**
 * The pictures that stand for the Studio elsewhere: in a tab, on a home screen, and in a message with its link.
 *
 *   npm run studio:pictures     draw them from docs/design/tokens.css and write them into apps/studio/public
 *
 * This command is the only thing that writes them; tests/scripts/studio-pictures.test.ts draws the marks again and compares.
 */
import { readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import { FONT, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { documentOf, placedAt, type Size, type Svg } from './nested-svg.js';

export const PUBLIC_FOLDER = fileURLToPath(new URL('../apps/studio/public/', import.meta.url));

const TOKENS = readFileSync(new URL('../docs/design/tokens.css', import.meta.url), 'utf8');

const token = (name: string): string => {
  const [, value] = new RegExp(`--${name}: ([^;]+);`).exec(TOKENS) ?? [];
  if (value === undefined) throw new Error(`docs/design/tokens.css has no --${name}`);
  return value;
};

const number = (name: string): number => Number.parseFloat(token(name));

const paper = ({ width, height }: Size): Svg => `<rect width="${width}" height="${height}" fill="${token('paper')}"/>`;

interface Strokes {
  readonly height: number;
  readonly pitch: number;
  readonly pen: number;
}

/** The count of one held asana: a group of strokes that lean to the right, around the middle of the picture. */
const count = ({ height, pitch, pen }: Strokes): Svg => {
  const strokes = number('tick-group');
  const lean = Math.tan((Math.abs(number('tick-rise')) * Math.PI) / 180) * height;
  const path = Array.from({ length: strokes }, (_, index) => {
    const x = (index - (strokes - 1) / 2) * pitch;
    return `M${(x - lean / 2).toFixed(2)} ${height}L${(x + lean / 2).toFixed(2)} 0`;
  }).join('');
  return `<path d="${path}" fill="none" stroke="${token('blue')}" stroke-width="${pen}" stroke-linecap="round"/>`;
};

interface Shoulders {
  /** Of the picture, whose middle is the middle of the body. */
  readonly width: number;
  readonly top: number;
  readonly oval: number;
  readonly span: number;
  readonly pen: number;
}

/** Warrior II down to the shoulders. */
const shoulders = ({ width, top, oval, span, pen }: Shoulders): { readonly body: Svg; readonly line: number } => {
  const middle = width / 2;
  const line = top + (oval * 4) / 3;
  const arm = (to: number, color: string): Svg =>
    `<path d="M${middle} ${line}H${to}" stroke="${color}" stroke-width="${pen}" stroke-linecap="round"/>`;
  const head = `<ellipse cx="${middle}" cy="${top + oval / 2}" rx="${oval * 0.38}" ry="${oval / 2}" fill="none" stroke="${token('ink')}" stroke-width="${pen}"/>`;
  const neck = `<path d="M${middle} ${top + oval}V${line}" stroke="${token('ink')}" stroke-width="${pen}"/>`;
  return { line, body: [arm(middle + span / 2, token('soft')), arm(middle - span / 2, token('ink')), neck, head].join('\n') };
};

/** In a tab the count would be a smudge, so there the head and the arms stand alone, with a pen that sixteen pixels can show. */
const tabMark = (): Svg => {
  const size = { width: 32, height: 32 };
  return documentOf(size, [paper(size), shoulders({ width: 32, top: 6, oval: 15, span: 26, pen: 3 }).body]);
};

/** The count stands below the shoulders. The whole square is paper, because each platform cuts its own shape. */
const appIcon = (): Svg => {
  const [width, pen, oval, space, height] = [number('icon-box'), number('icon-bar'), number('icon-oval'), number('icon-space'), number('icon-height')];
  const top = (width - ((oval * 4) / 3 + space + height)) / 2;
  const { body, line } = shoulders({ width, top, oval, span: number('icon-span'), pen });
  const size = { width, height: width };
  return documentOf(size, [paper(size), body, placedAt(width / 2, line + space, [count({ height, pitch: number('icon-pitch'), pen })])]);
};

interface Words {
  readonly at: readonly [x: number, y: number];
  readonly size: number;
  readonly weight?: number;
  readonly style?: 'italic';
  readonly color?: string;
  readonly anchor?: 'end';
}

const words = (text: string, { at: [x, y], size, weight = 400, style, color = token('ink'), anchor }: Words): Svg => {
  const more = [...(style ? [`font-style="${style}"`] : []), ...(anchor ? [`text-anchor="${anchor}"`] : [])].join(' ');
  return `<text x="${x}" y="${y}" font-family="${FONT.family}" font-size="${size}" font-weight="${weight}" fill="${color}" ${more}>${text}</text>`;
};

/** The size that messengers and networks ask for. */
export const PREVIEW: Size = { width: 1200, height: 630 };

/** One teaching step as in docs/design/mockups/22-key-visual.webp: an asana, its names, and how long it is held. */
const linkPreview = (): Svg => {
  const warrior = bundledLibrary().poses.get('virabhadrasana-b');
  if (warrior === undefined) throw new Error('the library has no Warrior II');
  const figure = renderSvg(warrior, { width: 1080, height: 440, background: 'none', styleOverride: { padding: 0.02 } });
  return documentOf(PREVIEW, [
    paper(PREVIEW),
    placedAt(60, 50, [figure]),
    words('asanakit Studio', { at: [60, 75], size: 40 }),
    words(warrior.name, { at: [60, 545], size: 54 }),
    words(warrior.sanskrit ?? '', { at: [60, 590], size: 32, style: 'italic' }),
    placedAt(1065, 500, [count({ height: 44, pitch: 28, pen: 4 })]),
    words('5 breaths', { at: [1140, 590], size: 32, color: token('blue'), anchor: 'end' }),
  ]);
};

/** By the name of the file. */
export const studioMarks = (): Readonly<Record<string, Uint8Array | string>> => ({
  'favicon.svg': tabMark(),
  'icon-192.png': renderPng(appIcon(), { width: 192 }),
  'icon-512.png': renderPng(appIcon(), { width: 512 }),
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pictures = { ...studioMarks(), 'link-preview.png': renderPng(linkPreview(), { width: PREVIEW.width }) };
  for (const [name, picture] of Object.entries(pictures)) {
    await writeFile(join(PUBLIC_FOLDER, name), picture);
    console.log(`wrote apps/studio/public/${name}, ${(Buffer.byteLength(picture) / 1000).toFixed(1)} KB`);
  }
}
