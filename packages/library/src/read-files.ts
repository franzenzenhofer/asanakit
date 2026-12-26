import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const POSES_FOLDER = fileURLToPath(new URL('../poses', import.meta.url));

const isHidden = (name: string): boolean => name.startsWith('.');

/** The name of a file up to its first dot. In the library it is the id. */
const idOf = (path: string): string => basename(path).replace(/\..*$/, '');

const compareText = (one: string, other: string): number => Number(one > other) - Number(one < other);

/** By id, so that moving a file to another folder changes no list and no search. */
const byId = (one: string, other: string): number => compareText(idOf(one), idOf(other)) || compareText(one, other);

/**
 * Every file below a folder, with its path from there, in the order of the ids. It is
 * that of the code units, the same on every machine. The name of a file is not judged here:
 * one that is neither a pose nor a sheet must be reported, not left out.
 */
export const readFiles = (folder: string = POSES_FOLDER): { readonly path: string; readonly text: string }[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !isHidden(entry.name))
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort(byId)
    .map((path) => ({ path, text: readFileSync(join(folder, path), 'utf8') }));
