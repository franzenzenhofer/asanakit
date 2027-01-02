import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const STUDIO = fileURLToPath(new URL('../', import.meta.url));

export interface BuiltStudio {
  /** Every file of the site, by its path. */
  readonly files: readonly string[];
  /** Those in assets/. */
  readonly names: readonly string[];
  readonly read: (path: string) => Promise<Buffer>;
  readonly text: (path: string) => Promise<string>;
  /** All files in assets/ with this ending, as one text. */
  readonly all: (ending: string) => Promise<string>;
  readonly discard: () => Promise<void>;
}

/** What `npm run studio:build` makes, in a folder of its own. */
export const buildSite = async (): Promise<BuiltStudio> => {
  const folder = await mkdtemp(join(tmpdir(), 'studio-'));
  const out = join(folder, 'out');
  execFileSync('npx', ['vite', 'build', '--outDir', out], {
    cwd: STUDIO,
    stdio: 'pipe',
    // The build tools keep caches in the temp folder; this way they leave with ours. Vitest calls the environment "test", and Vite would
    // build a page for developers, which is larger than what is deployed.
    env: { ...process.env, TMPDIR: folder, NODE_ENV: 'production' },
  });
  const names = await readdir(join(out, 'assets'));
  const text = (path: string): Promise<string> => readFile(join(out, path), 'utf8');
  return {
    files: await readdir(out, { recursive: true }),
    names,
    read: (path) => readFile(join(out, path)),
    text,
    all: async (ending) => (await Promise.all(names.filter((name) => name.endsWith(ending)).map((name) => text(`assets/${name}`)))).join('\n'),
    discard: () => rm(folder, { recursive: true, force: true }),
  };
};
