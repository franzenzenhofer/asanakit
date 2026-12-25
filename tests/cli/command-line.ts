/** Starts the command line as somebody else would: in a process of its own, from the source. */
import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** By its address, because Node looks for a bare name from the folder it is started in. */
const TSX = pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href;

export const COMMAND: readonly [string, ...string[]] = [
  process.execPath, '--conditions=asanakit-source', '--import', TSX, resolve('packages/cli/src/bin.ts'),
];

/** Without its cache tsx leaves nothing in the temp folder, which the suite checks at the end. */
export const ENVIRONMENT = { ...process.env, TSX_DISABLE_CACHE: '1' };

interface Surroundings {
  readonly cwd?: string;
  readonly env?: NodeJS.ProcessEnv;
}

export const asanakitIn = ({ cwd, env }: Surroundings, ...args: string[]): SpawnSyncReturns<string> => {
  const [program, ...own] = COMMAND;
  return spawnSync(program, [...own, ...args], { cwd, encoding: 'utf8', env: { ...ENVIRONMENT, ...env } });
};

export const asanakit = (...args: string[]): SpawnSyncReturns<string> => asanakitIn({}, ...args);
