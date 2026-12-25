import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const POSES_FOLDER = fileURLToPath(new URL('../poses', import.meta.url));

const isHidden = (name: string): boolean => name.startsWith('.');

/**
 * Every file below a folder, with its path from there. The order is that of the
 * code units, the same on every machine. The name of a file is not judged here:
 * one that is neither a pose nor a sequence must be reported, not left out.
 */
export const readFiles = (folder: string = POSES_FOLDER): { readonly path: string; readonly text: string }[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !isHidden(entry.name))
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort()
    .map((path) => ({ path, text: readFileSync(join(folder, path), 'utf8') }));
