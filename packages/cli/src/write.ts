import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { DrawingOptions } from './drawing-options.js';
import type { OutputFormat } from './output-plan.js';
import { renderPng } from './raster.js';
import { parseIntOption } from './resolve.js';

/** Writes one file, makes its folder if there is none, and prints the path for the next program in the pipe. */
export const writeOutput = async (path: string, body: string | Uint8Array): Promise<void> => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, body);
  process.stdout.write(`${path}\n`);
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
