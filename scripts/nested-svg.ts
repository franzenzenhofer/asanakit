/** Finished pictures inside a larger one. An SVG may stand in another SVG, so they are put together as text. */

/** The text of an SVG element, or of a whole document. */
export type Svg = string;

export interface Size {
  readonly width: number;
  readonly height: number;
}

const inside = (element: Svg): Svg =>
  element
    .trimEnd()
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');

export const placedAt = (x: number, y: number, elements: readonly Svg[]): Svg =>
  [`<g transform="translate(${x} ${y})">`, ...elements.map(inside), '</g>'].join('\n');

/** The whole picture, ready to be written into a file. */
export const documentOf = ({ width, height }: Size, elements: readonly Svg[]): Svg => {
  const size = `viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"`;
  return [`<svg xmlns="http://www.w3.org/2000/svg" ${size}>`, ...elements.map(inside), '</svg>', ''].join('\n');
};
