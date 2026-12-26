/** The faces of the bundled font: which one a text asks for, and its bytes. */
import { FONT, type FontFace, requireCharacters } from '@franzenzenhofer/asanakit-engine';
import { create } from 'fontkit';
import type { ReadFont } from './options.js';
import { numberOf, type SvgElement, wordOf } from './svg-tree.js';

/** The bytes of the faces, by the names of their files. */
export type Faces = ReadonlyMap<string, Uint8Array>;

export const faceOf = (element: SvgElement): FontFace => {
  const { text, attributes: { 'font-family': family = 'none' } } = element;
  if (family !== FONT.cssFamily) throw new Error(`The PDF has the font ${FONT.cssFamily} and no other, but "${text}" asks for ${family}`);
  const weight = numberOf(element, 'font-weight', 400);
  const style = wordOf(element, 'font-style', ['normal', 'italic']);
  const face = FONT.faces.find((known) => known.weight === weight && known.style === style);
  if (face !== undefined) return face;
  throw new Error(`The font ${FONT.family} has no face of weight ${weight}, ${style}, for "${text}"`);
};

const checkFont = (file: string, bytes: Uint8Array): void => {
  let font: ReturnType<typeof create>;
  try {
    font = create(bytes);
  } catch (cause) {
    throw new Error(`What was read for ${file} is not a font`, { cause });
  }
  if ('postscriptName' in font && `${font.postscriptName}.ttf` === file) return;
  throw new Error(`What was read for ${file} is another font`);
};

/** Reads the faces that these texts ask for. A character that its face lacks is an error: a reader would see an empty box. */
export const readFaces = async (elements: readonly SvgElement[], readFont: ReadFont): Promise<Faces> => {
  const needed = [...new Set(elements.map(faceOf))];
  requireCharacters(elements.map(({ text }) => text));
  const read = needed.map(async (face) => {
    const bytes = await readFont(face.file);
    checkFont(face.file, bytes);
    return [face.file, bytes] as const;
  });
  return new Map(await Promise.all(read));
};
