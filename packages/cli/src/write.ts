import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { svgToPdf } from '@franzenzenhofer/asanakit-pdf';
import type { DrawingOptions } from './drawing-options.js';
import { readFontFile } from './fonts.js';
import type { OutputFormat } from './output-plan.js';
import { parseIntOption } from './option-values.js';
import { renderPng } from './raster.js';

const isFolder = async (path: string): Promise<boolean> => {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
};

/** Asked for all files of an output before the first is written, so that a print is there whole or not at all. */
export const refuseFolders = async (paths: readonly string[]): Promise<void> => {
  for (const path of paths) {
    if (await isFolder(path)) throw new Error(`--out: ${path} is a folder. Choose another name for the file.`);
  }
};

/** Writes one file, makes its folder if there is none, and prints the path for the next program in the pipe. */
export const writeOutput = async (path: string, body: string | Uint8Array): Promise<void> => {
  await refuseFolders([path]);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, body);
  process.stdout.write(`${path}\n`);
};

/** Writes pictures as the pages of one PDF. */
export const writePdf = async (path: string, pages: readonly string[], title: string): Promise<void> =>
  writeOutput(path, await svgToPdf(pages, { title, readFont: readFontFile }));

/** Data for the next program in the pipe. */
export const printJson = (value: unknown): void => {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
};

/** The last step from the engine's SVG to the body of a file. */
export const pictureEncoder = (
  format: OutputFormat,
  options: Pick<DrawingOptions, 'scale'>,
): ((svg: string) => string | Uint8Array) => {
  if (format !== 'png') return (svg) => svg;
  const size = options.scale === undefined ? {} : { width: parseIntOption(options.scale, 'scale') };
  return (svg) => renderPng(svg, size);
};
