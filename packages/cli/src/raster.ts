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

  checkSize(resvg, options);
  return Buffer.from(resvg.render().asPng());
};

/**
 * More than an A0 poster at 400 dots for an inch has, which is 248 million. Such a picture takes about 2 GB of memory while
 * it is made. Without a limit the renderer counts on from 0 behind 2 to the power of 32, or ends the whole program.
 */
const MOST_PIXELS = 250_000_000;

/** The size of the picture that comes out, before a pixel of it is drawn. */
const checkSize = ({ width, height }: Resvg, { width: wanted, scale = 1 }: PngOptions): void => {
  const factor = wanted === undefined ? scale : wanted / width;
  const [across, down] = [Math.round(width * factor), Math.round(height * factor)];
  if (across >= 1 && down >= 1 && across * down <= MOST_PIXELS) return;
  throw new Error(`A PNG has from 1 to ${MOST_PIXELS / 1e6} million pixels, and this one would be ${across} x ${down}. Ask for another width.`);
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
