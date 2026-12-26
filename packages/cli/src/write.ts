import { mkdir, readlink, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { svgToPdf } from '@franzenzenhofer/asanakit-pdf';
import type { DrawingOptions } from './drawing-options.js';
import { readFontFile } from './fonts.js';
import { inputs } from './inputs.js';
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

const refuseFolders = async (paths: readonly string[]): Promise<void> => {
  for (const path of paths) {
    if (await isFolder(path)) throw new Error(`--out: ${path} is a folder. Choose another name for the file.`);
  }
};

const nullIfMissing = (error: NodeJS.ErrnoException): null => {
  if (error.code === 'ENOENT') return null;
  throw error;
};

/** What is written to through this name: a file on the disk, whatever its names are, or the place where a new one will be. */
const fileBehind = async (path: string): Promise<string> => {
  const found = await stat(path, { bigint: true }).catch(nullIfMissing);
  if (found !== null) return `${found.dev}:${found.ino}`;
  // A link to a file that is not there yet. Whoever writes to it makes the file.
  const target = await readlink(path).catch(nullIfMissing);
  return target === null ? resolve(path) : fileBehind(resolve(dirname(path), target));
};

/** Through a link one page of a print would be written over another. */
const refuseSameFile = async (paths: readonly string[]): Promise<void> => {
  const written = new Map<string, string>();
  for (const path of paths) {
    const file = await fileBehind(path);
    const other = written.get(file);
    if (other !== undefined) throw new Error(`--out: ${other} and ${path} are one file through a link. Choose another name.`);
    written.set(file, path);
  }
};

/** What a command reads is never written to, also when the name of the output is a link to it or a second name of it. */
export const refuseInputs = async (paths: readonly string[]): Promise<void> => {
  const read = new Map(await Promise.all(inputs().map(async (path) => [await fileBehind(path), path] as const)));
  for (const path of paths) {
    const input = read.get(await fileBehind(path));
    if (input !== undefined) throw new Error(`--out: ${path} is the file ${input}, which this command reads. Choose another name.`);
  }
};

export interface OutputFile {
  readonly path: string;
  readonly body: string | Uint8Array;
}

/**
 * Writes the files of one output, makes a folder that is not there, and prints each path for the next program in the pipe.
 * Every name is checked before the first file is written, so an output is there whole or not at all.
 */
export const writeOutputs = async (files: readonly OutputFile[]): Promise<void> => {
  const paths = files.map(({ path }) => path);
  await refuseFolders(paths);
  await refuseSameFile(paths);
  await refuseInputs(paths);
  for (const { path, body } of files) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
    process.stdout.write(`${path}\n`);
  }
};

export const writeOutput = (path: string, body: OutputFile['body']): Promise<void> => writeOutputs([{ path, body }]);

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
