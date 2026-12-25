/**
 * Runs once around the whole suite, before any worker starts.
 *
 * It builds the viewer bundle that several test files read, so parallel workers
 * never write the same file at once. It also hands the suite a private temp
 * folder and fails the run if a test leaves anything in it. A private folder,
 * not a before/after listing of the machine's temp folder: other processes
 * (other runs of this very suite included) create entries there at any time.
 */
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const assertEmptied = async (folder: string): Promise<void> => {
  const left = await readdir(folder);
  await rm(folder, { recursive: true, force: true });
  if (left.length === 0) return;
  // Vitest only logs a teardown error, so the exit code has to be set by hand.
  process.exitCode = 1;
  throw new Error(`The test run left entries in its temp folder: ${left.join(', ')}`);
};

export const setup = async (): Promise<() => Promise<void>> => {
  execFileSync('npm', ['run', '-s', 'bundle', '-w', 'packages/three'], { stdio: ['ignore', 'ignore', 'inherit'] });
  const folder = await mkdtemp(join(tmpdir(), 'asanakit-test-'));
  // Workers inherit the environment, so their os.tmpdir() is this folder.
  process.env['TMPDIR'] = folder;
  return () => assertEmptied(folder);
};
