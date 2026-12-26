import { Resvg } from '@resvg/resvg-js';
import { FONT, requireCharacters } from '@franzenzenhofer/asanakit-engine';
import { findFontFiles } from './fonts.js';
import { drawnTexts } from './svg-text.js';

export interface PngOptions {
  /** Output width in pixels; height follows the SVG aspect ratio. */
  readonly width?: number;
  /** Uniform scale factor, used when no width is given. */
  readonly scale?: number;
  readonly background?: string;
}

/**
 * Rasterise with resvg: a pure-Rust SVG renderer with no system libraries, no
 * browser and no font of the machine, so a PNG built on a laptop is
 * byte-identical to one built in CI. Text of any family is drawn in the bundled font.
 * A character that this font lacks is an error, because resvg leaves it out without a word.
 */
export const renderPng = (svg: string, options: PngOptions = {}): Buffer => {
  requireCharacters(drawnTexts(svg));
  const fitTo =
    options.width === undefined
      ? ({ mode: 'zoom', value: options.scale ?? 1 } as const)
      : ({ mode: 'width', value: options.width } as const);

  const resvg = new Resvg(svg, {
    fitTo,
    ...(options.background === undefined ? {} : { background: options.background }),
    font: { loadSystemFonts: false, fontFiles: findFontFiles(), defaultFontFamily: FONT.family },
  });

  return Buffer.from(resvg.render().asPng());
};

const paintOf = (shape: string): Buffer =>
  new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1">${shape}</svg>`).render().pixels;

const filled = (value: string): Buffer => paintOf(`<rect width="1" height="1" fill="${value}"/>`);
const stroked = (value: string): Buffer => paintOf(`<path d="M0 .5H1" stroke-width="2" stroke="${value}"/>`);
const graded = (value: string): Buffer =>
  paintOf(`<linearGradient id="g"><stop stop-color="${value}"/></linearGradient><rect width="1" height="1" fill="url(#g)"/>`);

/**
 * Whether the renderer knows a colour. One that it does not know it fills in black and leaves out of a line, so the two
 * differ; every other one looks the same in both. So does a paint that is no colour, a reference such as `url(#wood)`. But a
 * gradient is made of colours alone, and shows such a paint in black. `none` is a word of its own for no paint.
 */
export const isColor = (value: string): boolean =>
  /^[^<>&"]+$/.test(value) && filled(value).equals(stroked(value)) && (value === 'none' || filled(value).equals(graded(value)));
