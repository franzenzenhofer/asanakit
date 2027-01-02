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
import { type Difference, findDifferences, wasOnceEqual } from './picture-differences.js';
import { reportFailure, run, runQuietly } from './step.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIFFERENT = join(ROOT, 'out', 'pictures');
const STUDIO = join('apps', 'studio');
const CONFIG = 'vitest.pictures.config.ts';

const commitOf = (name: string): string => execFileSync('git', ['rev-parse', '--verify', `${name}^{commit}`], { cwd: ROOT, encoding: 'utf8' }).trim();

/** One of the two commits, installed in a folder of its own. */
interface Side {
  readonly commit: string;
  readonly folder: string;
  /** Where the pictures of each round are. */
  readonly rounds: string[];
}

const install = (commit: string, folder: string): Side => {
  console.log(`${commit} is installed.`);
  const tree = join(folder, 'tree');
  runQuietly(ROOT, { command: ['git', 'clone', '--quiet', '--shared', '--no-checkout', ROOT, tree], refusal: 'Git could not copy the repository.' });
  runQuietly(tree, { command: ['git', 'checkout', '--quiet', commit], refusal: `Git could not check out ${commit}.` });
  if (!existsSync(join(tree, STUDIO, CONFIG))) throw new Error(`${commit} is older than this tool. Merge main into it first.`);
  runQuietly(tree, { command: ['npm', 'ci', '--prefer-offline', '--no-audit', '--no-fund'], refusal: `npm could not install ${commit}.` });
  return { commit, folder, rounds: [] };
};

/** Takes the pictures with these names, or all of them, and gives back their folder. */
const takePictures = ({ commit, folder, rounds }: Side, workers: number, only?: readonly string[]): string => {
  const pictures = join(folder, `pictures-${rounds.length + 1}`);
  mkdirSync(pictures);
  Object.assign(process.env, { PICTURES_TO: pictures, PICTURE_SHARES: String(workers), ...(only === undefined ? {} : { PICTURES_ONLY: JSON.stringify(only) }) });
  run(join(folder, 'tree', STUDIO), {
    command: ['npx', 'vitest', 'run', '--config', CONFIG, '--reporter=dot'],
    refusal: `Not every state of ${commit} could be reached, so there is nothing to compare.`,
  });
  rounds.push(pictures);
  return pictures;
};

/** More than these are no chance, and nobody waits for them twice. */
const MOST_AGAIN = 20;
const ROUNDS_AGAIN = 2;

/**
 * About one picture in a thousand has the words of a bar one pixel lower, as Chromium happened to build its layers. So what differs is
 * taken again on both sides, by one worker, because a worker without a picture is an error. It counts as equal only when two pictures are equal to the last pixel, and its name is said.
 */
const confirmed = (found: readonly Difference[], [one, other]: readonly [Side, Side]): readonly Difference[] => {
  let open = found;
  for (let round = 0; round < ROUNDS_AGAIN && open.length > 0 && open.length <= MOST_AGAIN; round += 1) {
    const names = open.map(({ name }) => name);
    for (const side of [one, other]) takePictures(side, 1, names);
    open = open.filter(({ name }) => !wasOnceEqual(one.rounds, other.rounds, name));
  }
  const chance = found.filter((one) => !open.includes(one));
  if (chance.length > 0) console.log(`Different at first, and equal when taken again: ${chance.map(({ name }) => name).join('; ')}`);
  return open;
};

interface Options {
  readonly workers: number;
  readonly known: readonly string[];
}

const compareCommits = (commits: readonly [string, string], { workers, known }: Options): void => {
  const work = mkdtempSync(join(tmpdir(), 'asanakit-pictures-'));
  try {
    const sides = commits.map((commit, i) => {
      mkdirSync(join(work, String(i)));
      return install(commit, join(work, String(i)));
    }) as [Side, Side];
    const [before, after] = sides.map((side) => takePictures(side, workers)) as [string, string];
    rmSync(DIFFERENT, { recursive: true, force: true });
    const found = confirmed(findDifferences({ before, after, into: DIFFERENT, known }), sides);
    if (found.length > 0) throw new Error(`${found.map(({ name, what }) => `${name}: ${what}`).join('\n')}\n\n${found.length} pictures are different. See ${DIFFERENT}.`);
    console.log('No pixel is different.');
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
