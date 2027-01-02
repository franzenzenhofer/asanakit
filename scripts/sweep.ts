/**
 * Every check of the pictures on every asana of the library.
 *
 *   npm run sweep                       only what is not known to be green for exactly this source, check and asana
 *   npm run sweep -- --all              everything
 *   npm run sweep -- --share 3/8        the third of eight shares of the library, for machines that work side by side
 *   npm run sweep -- contour head       only the test files with one of these words in their name
 *   npm run sweep -- --share 3/8 --proof folder/3     writes down what is green, for the machine that looks at all shares
 *   npm run sweep -- --proven folder    runs nothing, and fails unless every result of the library is written down there
 *
 * The green results are stored beside the history of git, so all worktrees of a repository share them.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import type { PoseSpec } from '@franzenzenhofer/asanakit-engine';
import { defaultServerConditions } from 'vite';
import { startVitest, type TestModule, type Vitest } from 'vitest/node';
import { setup } from '../tests/global-setup.js';
import { reportFailure } from './step.js';
import { checkHash, resultKey, sourceHash } from './sweep/key.js';
import { type Asanas, partsOf, shareOf } from './sweep/plan.js';
import { assertProven, type Result, writeProof } from './sweep/proof.js';
import { openStore } from './sweep/store.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** A test file belongs to the sweep when it gets its asanas from `tests/sample.ts`. */
export const sweptFiles = (root: string): string[] =>
  readdirSync(join(root, 'tests'), { recursive: true, encoding: 'utf8' }).map((path) => `tests/${path.replaceAll('\\', '/')}`)
    .filter((path) => path.endsWith('.test.ts') && readFileSync(join(root, path), 'utf8').includes('asanasFor(import.meta.url')).sort();

const runParts = (parts: readonly Asanas[]): Promise<Vitest> => startVitest('test', [], {
  config: false,
  root: ROOT,
  watch: false,
  projects: parts.map((asanas, i) => ({
    ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
    test: { name: `part ${i + 1}`, include: Object.keys(asanas), environment: 'node' as const, provide: { asanas }, setupFiles: ['tests/pause.ts'] },
  })),
});

/** The results of the modules that are green. A file that was not run at all has none. */
const greenIn = (modules: readonly TestModule[], parts: readonly Asanas[], results: readonly Result[]): Result[] =>
  parts.flatMap((asanas, i) => Object.entries(asanas).flatMap(([file, ids]) => {
    const own = modules.find(({ project, moduleId }) => project.name === `part ${i + 1}` && moduleId === join(ROOT, file));
    return own?.state() === 'passed' ? results.filter((result) => result.file === file && ids.includes(result.id)) : [];
  }));

interface Wanted {
  readonly files: readonly string[];
  readonly poses: readonly PoseSpec[];
  readonly isAll: boolean;
  /** Where the green results are written down. */
  readonly proof: string | undefined;
  /** The folder with what all shares have written down. */
  readonly proven: string | undefined;
}

/** Every result that is wanted, with the key it has now. */
const resultsOf = ({ files, poses }: Wanted, source: string): Result[] => files.flatMap((file) => {
  const check = checkHash(ROOT, file);
  return poses.map((pose) => ({ file, id: pose.id, key: resultKey(source, check, pose) }));
});

/** Runs what is to do. Returns what is green of it, or nothing if something failed outside the tests. */
const compute = async (results: readonly Result[], files: readonly string[]): Promise<Result[]> => {
  const parts = partsOf(Object.fromEntries(files.map((file) => [file, results.filter((result) => result.file === file).map(({ id }) => id)])));
  const cleanUp = await setup();
  const vitest = await runParts(parts);
  const green = greenIn(vitest.state.getTestModules(), parts, results);
  const isSound = vitest.state.getUnhandledErrors().length === 0;
  await vitest.close();
  await cleanUp();
  return isSound ? green : [];
};

const storeFolder = (): string =>
  resolve(ROOT, execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }).trim(), 'asanakit-sweep');

const sweep = async (wanted: Wanted): Promise<void> => {
  const source = sourceHash(ROOT);
  const results = resultsOf(wanted, source);
  if (wanted.proven !== undefined) {
    assertProven(wanted.proven, results);
    return console.log(`All ${results.length} results are proven: ${wanted.files.length} checks of ${wanted.poses.length} asanas.`);
  }
  const store = openStore(storeFolder(), source);
  const stored = wanted.isAll ? [] : results.filter(({ key }) => store.has(key));
  const work = results.filter((result) => !stored.includes(result));
  console.log(`${wanted.files.length} checks of ${wanted.poses.length} asanas: ${stored.length} results from the store, ${work.length} to compute.`);
  const green = work.length === 0 ? [] : await compute(work, wanted.files);
  // A file that was changed meanwhile was perhaps read before, perhaps after: then nobody knows what these results are about.
  const after = resultsOf(wanted, sourceHash(ROOT));
  if (after.some(({ key }, i) => key !== results[i]?.key)) throw new Error('The source changed while the sweep ran: nothing is stored, start it again.');
  store.add(green.map(({ key }) => key));
  if (wanted.proof !== undefined) writeProof(wanted.proof, [...stored, ...green]);
  if (work.length > 0) console.log(`${green.length} of ${work.length} results are green and stored.`);
  if (green.length < work.length) process.exitCode = 1;
};

const OPTIONS = { all: { type: 'boolean' }, share: { type: 'string' }, proof: { type: 'string' }, proven: { type: 'string' } } as const;

const wantedIn = (args: readonly string[]): Wanted => {
  const { values, positionals } = parseArgs({ args: [...args], allowPositionals: true, options: OPTIONS });
  const files = sweptFiles(ROOT).filter((file) => positionals.length === 0 || positionals.some((word) => file.includes(word)));
  if (files.length === 0) throw new Error(`No check of the pictures has ${positionals.join(' or ')} in its name.`);
  const { poses } = bundledLibrary();
  const ids = values.share === undefined ? [...poses.keys()] : shareOf([...poses.keys()], values.share);
  return { files, poses: ids.map((id) => poses.get(id) as PoseSpec), isAll: values.all === true, proof: values.proof, proven: values.proven };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await sweep(wantedIn(process.argv.slice(2)));
  } catch (error) {
    reportFailure(error);
  }
}
