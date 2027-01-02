/** Where green results are remembered: a folder with one file for each state of the source, one line for each result. */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

/** So many states of the source are kept. Going back to an earlier one costs nothing then. */
const STATES = 30;

export interface Store {
  readonly has: (key: string) => boolean;
  /** Lines are added and never changed, so two sweeps can write at the same time. */
  readonly add: (keys: readonly string[]) => void;
}

const dropOldStates = (folder: string): void => {
  const byAge = readdirSync(folder).map((name) => join(folder, name)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  for (const path of byAge.slice(STATES)) unlinkSync(path);
};

export const openStore = (folder: string, source: string): Store => {
  mkdirSync(folder, { recursive: true });
  const path = join(folder, source);
  const known = new Set(existsSync(path) ? readFileSync(path, 'utf8').split('\n') : []);
  return {
    has: (key) => known.has(key),
    add: (keys) => {
      appendFileSync(path, keys.map((key) => `${key}\n`).join(''));
      dropOldStates(folder);
    },
  };
};
