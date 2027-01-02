/** What a page of an SVG and a page of a PDF paint, read back from both so that a test can compare them. */
import { getDocumentProxy, getResolvedPDFJS } from 'unpdf';

const { OPS } = await getResolvedPDFJS();

/** What a page paints, in its order: how each shape is painted, and the lines of text. */
export interface Painted {
  readonly shapes: readonly string[];
  readonly texts: readonly string[];
}

const paintOf = ({ fill = '#000000', stroke = 'none' }: Record<string, string>): string => {
  if (fill === 'none') return stroke === 'none' ? 'nothing' : 'stroke';
  return stroke === 'none' ? 'fill' : 'fill and stroke';
};

/** The no-break space is the same glyph as the space, so a PDF knows one of them only, and a search finds it. */
const unescaped = (text: string): string =>
  text.replaceAll('\u00a0', ' ').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');

/** Read from the SVG without the reader of the package, which could be blind to the same things. */
export const paintedInSvg = (svg: string): Painted => {
  const shapes = [...svg.matchAll(/<(path|rect|line|circle)\b([^>]*)>/g)].flatMap(([, name, written = '']) => {
    const attributes = Object.fromEntries([...written.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key = '', value = '']) => [key, value]));
    const paint = paintOf(name === 'line' ? { ...attributes, fill: 'none' } : attributes);
    return paint === 'nothing' || attributes['d'] === '' ? [] : [paint];
  });
  return { shapes, texts: [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(([, text = '']) => unescaped(text)) };
};

const PAINT_NAMES = new Map([[OPS.fill, 'fill'], [OPS.stroke, 'stroke'], [OPS.fillStroke, 'fill and stroke']]);

interface Glyph {
  readonly unicode: string;
}

const textOf = (glyphs: readonly (Glyph | number)[]): string =>
  glyphs.map((glyph) => (typeof glyph === 'number' ? '' : glyph.unicode)).join('');

/** pdf.js puts the way a path is painted into the first argument of the path. */
export const paintedInPdf = async (bytes: Uint8Array): Promise<Painted[]> => {
  const document = await getDocumentProxy(bytes.slice());
  return Promise.all(Array.from({ length: document.numPages }, async (_, i) => {
    const { fnArray, argsArray } = await (await document.getPage(i + 1)).getOperatorList();
    const args = argsArray as readonly (readonly unknown[] | null)[];
    return {
      shapes: fnArray.flatMap((name, at) => (name === OPS.constructPath ? PAINT_NAMES.get(args[at]?.[0] as number) ?? [] : [])),
      texts: fnArray.flatMap((name, at) => (name === OPS.showText ? textOf(args[at]?.[0] as Glyph[]) : [])),
    };
  }));
};
