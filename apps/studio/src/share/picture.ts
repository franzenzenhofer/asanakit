/** Turns a picture of the engine into a PNG. */
import { requireCharacters } from '../engine/letters.js';
import { FAMILY } from '../engine/typeface.js';

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** One text, everything in pixels of the PNG. */
interface Words {
  readonly text: string;
  readonly font: string;
  readonly color: string;
  readonly align: CanvasTextAlign;
  readonly x: number;
  readonly y: number;
}

const attribute = (element: Element, name: string): string => {
  const value = element.getAttribute(name);
  if (value === null) throw new Error(`<${element.localName}> of a picture has no ${name}`);
  return value;
};

const TRANSLATE = /^translate\((-?[\d.]+)[ ,]+(-?[\d.]+)\)$/;

/** How far the groups around an element move it. The picture itself is the one element without a parent. */
const movedBy = (element: Element): readonly [x: number, y: number] => {
  let [x, y] = [0, 0];
  for (let group = element.parentElement; group?.parentElement; group = group.parentElement) {
    const transform = group.getAttribute('transform');
    if (transform === null && group.localName === 'g') continue;
    const [, right, down] = TRANSLATE.exec(transform ?? '') ?? [];
    if (right === undefined) throw new Error(`a text inside <${group.localName} transform="${transform ?? ''}"> cannot be painted`);
    x += Number(right);
    y += Number(down);
  }
  return [x, y];
};

const ALIGN: Readonly<Record<string, CanvasTextAlign>> = { start: 'left', middle: 'center', end: 'right' };

const fontOf = (element: Element, scale: number): string => {
  const weight = element.getAttribute('font-weight') ?? '400';
  const style = element.getAttribute('font-style') ?? 'normal';
  return `${style} ${weight} ${Number(attribute(element, 'font-size')) * scale}px "${FAMILY}"`;
};

/**
 * In their final size, not painted small on an enlarged canvas: a browser rounds the width of a letter to whole pixels of the
 * size it was asked for, and a letter of 4 pixels then stands far from its neighbour.
 */
const wordsOf = (element: Element, scale: number): Words => {
  const [right, down] = movedBy(element);
  return {
    text: (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
    font: fontOf(element, scale),
    color: attribute(element, 'fill'),
    align: ALIGN[element.getAttribute('text-anchor') ?? 'start'] ?? 'left',
    x: (Number(element.getAttribute('x')) + right) * scale,
    y: (Number(element.getAttribute('y')) + down) * scale,
  };
};

interface Parts {
  /** The picture without its words. */
  readonly shapes: string;
  readonly words: readonly Words[];
}

const partsOf = (svg: string, { width, height }: Size): Parts => {
  const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
  const texts = [...root.querySelectorAll('text')];
  const unitsAcross = Number(attribute(root, 'viewBox').split(/[\s,]+/)[2]);
  const words = texts.map((text) => wordsOf(text, width / unitsAcross));
  texts.forEach((text) => text.remove());
  root.setAttribute('width', String(width));
  root.setAttribute('height', String(height));
  return { shapes: new XMLSerializer().serializeToString(root), words };
};

const loadImage = async (svg: string): Promise<HTMLImageElement> => {
  const address = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(address);
  }
};

const PAPER = '#ffffff';

/**
 * A canvas in this size, all white. Undefined when it is more than this browser gives: some say so, and others hand out one
 * that stays empty whatever is painted on it. So its last pixel is asked whether it has become white.
 */
const whiteCanvas = ({ width, height }: Size): CanvasRenderingContext2D | undefined => {
  const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
  if (context === null) return undefined;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, width, height);
  try {
    return context.getImageData(width - 1, height - 1, 1, 1).data[0] === 255 ? context : undefined;
  } catch {
    return undefined;
  }
};

/** A canvas does not wait for a face and takes another one. So all of them are loaded before, and one that does not come is an error. */
const loadFaces = async (words: readonly Words[]): Promise<void> => {
  const fonts = [...new Set(words.map(({ font }) => font))];
  await Promise.all(fonts.map((font) => document.fonts.load(font)));
};

const paintWords = (context: CanvasRenderingContext2D, words: readonly Words[]): void => {
  // Letters stand where their widths say, not on whole pixels.
  context.textRendering = 'geometricPrecision';
  for (const { text, font, color, align, x, y } of words) {
    Object.assign(context, { font, fillStyle: color, textAlign: align });
    context.fillText(text, x, y);
  }
};

/**
 * `size` is in pixels and has the proportions of the picture. Undefined when the picture is too large for this device.
 *
 * The words are painted by themselves, with the faces of the page. An SVG that is an image sees no font but one it carries,
 * and Safari may paint before it has read that one, so the words would stand there in another font.
 */
export const pngOf = async (svg: string, size: Size): Promise<Blob | undefined> => {
  const context = whiteCanvas(size);
  if (context === undefined) return undefined;
  const parts = partsOf(svg, size);
  requireCharacters(parts.words.map(({ text }) => text));
  await loadFaces(parts.words);
  context.drawImage(await loadImage(parts.shapes), 0, 0, size.width, size.height);
  paintWords(context, parts.words);
  const png = await new Promise<Blob | null>((done) => context.canvas.toBlob(done, 'image/png'));
  // Safari keeps the memory of a canvas until much later. Without a size it has none.
  Object.assign(context.canvas, { width: 0, height: 0 });
  return png ?? undefined;
};
