/**
 * The key under which a green result is remembered. A result counts only for exactly the same asana, test, drawing and machine, so everything
 * that could change it is in the key, and nothing is left out because it probably does not matter: a stale green is worse than a slow run.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const sha256 = (...parts: readonly (string | Uint8Array)[]): string => {
  const hash = createHash('sha256');
  // The length of each part is in the hash too, so that no two lists of parts are one text.
  for (const part of parts) hash.update(`${part.length}:`).update(part);
  return hash.digest('hex');
};

const filesIn = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));

/** What says how a package is found and how its source is read: every `package.json` and `tsconfig.json` of the workspace. */
const settingsIn = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isFile() && /^(package|tsconfig.*)\.json$/.test(entry.name)).map((entry) => join(folder, entry.name));

/** The source, the fonts and the settings of every package, the helpers of the tests, the scripts some of them call, and what npm has installed. */
const sharedFiles = (root: string): string[] => {
  const packages = readdirSync(join(root, 'packages')).map((name) => join(root, 'packages', name));
  const sources = packages.flatMap((folder) => ['src', 'fonts'].map((name) => join(folder, name)));
  const settings = [root, ...packages].flatMap(settingsIn);
  const folders = [...sources.filter((folder) => existsSync(folder)), join(root, 'scripts')].flatMap(filesIn);
  const helpers = filesIn(join(root, 'tests')).filter((path) => !path.endsWith('.test.ts'));
  return [...folders, ...helpers, ...settings, join(root, 'package-lock.json'), join(root, 'node_modules/.package-lock.json')].sort();
};

/** What every check depends on. */
export const sourceHash = (root: string): string =>
  sha256(process.version, process.platform, process.arch, ...sharedFiles(root).flatMap((path) => [relative(root, path).split(sep).join('/'), readFileSync(path)]));

export const checkHash = (root: string, file: string): string => sha256(file, readFileSync(join(root, file)));

/** `item` is all that a test is handed of an asana or a sheet, so a change of what it extends or shows counts as a change of its own. */
export const resultKey = (source: string, check: string, item: object): string => sha256(source, check, JSON.stringify(item));
