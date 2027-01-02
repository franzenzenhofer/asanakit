/**
 * Whether the Studio of two commits looks the same, to the last pixel:
 *
 *   npm run compare -- main HEAD                 every state of the table of screens and every building block
 *   npm run compare -- main HEAD --workers 2     with fewer browsers side by side than the computer has cores
 *   npm run compare -- main HEAD --new "library, a new state, phone"     a picture that only one of them has, and may have
 *
 * Each commit is installed and built in a folder of its own, and goes through its own table of screens. States are compared by their
 * names. Nothing is stored but the pictures that differ, in `out/pictures`. It fails when there is one.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { findDifferences } from './picture-differences.js';
import { reportFailure, run, runQuietly } from './step.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIFFERENT = join(ROOT, 'out', 'pictures');
const CONFIG = 'vitest.pictures.config.ts';

const commitOf = (name: string): string => execFileSync('git', ['rev-parse', '--verify', `${name}^{commit}`], { cwd: ROOT, encoding: 'utf8' }).trim();

interface Side {
  readonly commit: string;
  /** For the files of this side alone. */
  readonly folder: string;
}

/** Gives back the folder with the pictures. */
const takePictures = ({ commit, folder }: Side, workers: number): string => {
  const [tree, pictures] = [join(folder, 'tree'), join(folder, 'pictures')];
  mkdirSync(pictures, { recursive: true });
  runQuietly(ROOT, { command: ['git', 'clone', '--quiet', '--shared', '--no-checkout', ROOT, tree], refusal: 'Git could not copy the repository.' });
  runQuietly(tree, { command: ['git', 'checkout', '--quiet', commit], refusal: `Git could not check out ${commit}.` });
  const studio = join(tree, 'apps', 'studio');
  if (!existsSync(join(studio, CONFIG))) throw new Error(`${commit} is older than this tool. Merge main into it first.`);
  runQuietly(tree, { command: ['npm', 'ci', '--prefer-offline', '--no-audit', '--no-fund'], refusal: `npm could not install ${commit}.` });
  process.env['PICTURES_TO'] = pictures;
  process.env['PICTURE_SHARES'] = String(workers);
  run(studio, {
    command: ['npx', 'vitest', 'run', '--config', CONFIG, '--reporter=dot'],
    refusal: `Not every state of ${commit} could be reached, so there is nothing to compare.`,
  });
  return pictures;
};

interface Options {
  readonly workers: number;
  readonly known: readonly string[];
}

const compareCommits = ([before, after]: readonly [string, string], { workers, known }: Options): void => {
  const work = mkdtempSync(join(tmpdir(), 'asanakit-pictures-'));
  try {
    const [one, other] = [before, after].map((commit, i) => {
      console.log(`${i === 0 ? 'Before' : 'After'}: ${commit}`);
      return takePictures({ commit, folder: join(work, String(i)) }, workers);
    }) as [string, string];
    rmSync(DIFFERENT, { recursive: true, force: true });
    const found = findDifferences({ before: one, after: other, into: DIFFERENT, known });
    if (found.length === 0) console.log('No pixel is different.');
    else throw new Error(`${found.map(({ name, what }) => `${name}: ${what}`).join('\n')}\n\n${found.length} pictures are different. See ${DIFFERENT}.`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
};

const main = (): void => {
  const { values, positionals: [before, after, ...rest] } = parseArgs({ allowPositionals: true, options: { workers: { type: 'string' }, new: { type: 'string', multiple: true } } });
  if (before === undefined || after === undefined || rest.length > 0) throw new Error('Name two commits: npm run compare -- main HEAD');
  const workers = Number(values.workers ?? availableParallelism());
  if (!Number.isInteger(workers) || workers < 1) throw new Error(`"${values.workers}" is no number of workers.`);
  compareCommits([commitOf(before), commitOf(after)], { workers, known: values.new ?? [] });
};

try {
  main();
} catch (error) {
  reportFailure(error);
}
