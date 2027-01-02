/**
 * Every check of the pictures on every asana and every sheet of the library.
 *
 *   npm run sweep                       only what is not known to be green for exactly this source, check and asana or sheet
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
import { resolveSheet } from '@franzenzenhofer/asanakit-engine';
import { defaultServerConditions } from 'vite';
import { startVitest, type TestModule, type Vitest } from 'vitest/node';
import { setup } from '../tests/global-setup.js';
import { reportFailure } from './step.js';
import { checkHash, resultKey, sourceHash } from './sweep/key.js';
import { type Swept, partsOf, shareOf } from './sweep/plan.js';
import { assertProven, type Result, writeProof } from './sweep/proof.js';
import { openStore } from './sweep/store.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** What a test file asks `tests/sample.ts` for says what it is swept with. */
const KINDS = { asanas: 'asanasFor(import.meta.url', sheets: 'sheetsFor(import.meta.url' } as const;
type Kind = keyof typeof KINDS;

const kindsOf = (root: string, path: string): Kind[] => {
  const text = readFileSync(join(root, path), 'utf8');
  const kinds = (Object.keys(KINDS) as Kind[]).filter((kind) => text.includes(KINDS[kind]));
  if (kinds.length > 1) throw new Error(`${path} asks for asanas and for sheets. Make two files of it, because the sweep hands each file one list.`);
  return kinds;
};

/** The test files that belong to the sweep, each with what it looks at. */
export const sweptFiles = (root: string): ReadonlyMap<string, Kind> =>
  new Map(readdirSync(join(root, 'tests'), { recursive: true, encoding: 'utf8' }).map((path) => `tests/${path.replaceAll('\\', '/')}`)
    .filter((path) => path.endsWith('.test.ts')).sort().flatMap((path) => kindsOf(root, path).map((kind) => [path, kind] as const)));

const runParts = (parts: readonly Swept[]): Promise<Vitest> => startVitest('test', [], {
  config: false,
  root: ROOT,
  watch: false,
  projects: parts.map((swept, i) => ({
    ssr: { resolve: { conditions: ['asanakit-source', ...defaultServerConditions] } },
    test: { name: `part ${i + 1}`, include: Object.keys(swept), environment: 'node' as const, provide: { swept }, setupFiles: ['tests/pause.ts'] },
  })),
});

/** The results of the modules that are green. A file that was not run at all has none. */
const greenIn = (modules: readonly TestModule[], parts: readonly Swept[], results: readonly Result[]): Result[] =>
  parts.flatMap((swept, i) => Object.entries(swept).flatMap(([file, ids]) => {
    const own = modules.find(({ project, moduleId }) => project.name === `part ${i + 1}` && moduleId === join(ROOT, file));
    return own?.state() === 'passed' ? results.filter((result) => result.file === file && ids.includes(result.id)) : [];
  }));

interface Wanted {
  readonly files: ReadonlyMap<string, Kind>;
  /** All that a test is handed of each asana and of each sheet, by its id. */
  readonly items: Readonly<Record<Kind, ReadonlyMap<string, object>>>;
  readonly isAll: boolean;
  /** Where the green results are written down. */
  readonly proof: string | undefined;
  /** The folder with what all shares have written down. */
  readonly proven: string | undefined;
}

/** Every result that is wanted, with the key it has now. */
const resultsOf = ({ files, items }: Wanted, source: string): Result[] => [...files].flatMap(([file, kind]) => {
  const check = checkHash(ROOT, file);
  return [...items[kind]].map(([id, item]) => ({ file, id, key: resultKey(source, check, item) }));
});

const nameOf = ({ files, items }: Wanted): string => `${files.size} checks of ${items.asanas.size} asanas and ${items.sheets.size} sheets`;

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
    return console.log(`All ${results.length} results are proven: ${nameOf(wanted)}.`);
  }
  const store = openStore(storeFolder(), source);
  const stored = wanted.isAll ? [] : results.filter(({ key }) => store.has(key));
  const work = results.filter((result) => !stored.includes(result));
  console.log(`${nameOf(wanted)}: ${stored.length} results from the store, ${work.length} to compute.`);
  const green = work.length === 0 ? [] : await compute(work, [...wanted.files.keys()]);
  // A file that was changed meanwhile was perhaps read before, perhaps after: then nobody knows what these results are about.
  const after = resultsOf(wanted, sourceHash(ROOT));
  if (after.some(({ key }, i) => key !== results[i]?.key)) throw new Error('The source changed while the sweep ran: nothing is stored, start it again.');
  store.add(green.map(({ key }) => key));
  if (wanted.proof !== undefined) writeProof(wanted.proof, [...stored, ...green]);
  if (work.length > 0) console.log(`${green.length} of ${work.length} results are green and stored.`);
  if (green.length < work.length) process.exitCode = 1;
};

const OPTIONS = { all: { type: 'boolean' }, share: { type: 'string' }, proof: { type: 'string' }, proven: { type: 'string' } } as const;

/** The asanas and sheets of one share, or all. A sheet is known with the asanas it shows. */
const itemsIn = async (share: string | undefined): Promise<Wanted['items']> => {
  const library = bundledLibrary();
  const own = (all: ReadonlyMap<string, object>): Set<string> => new Set(share === undefined ? all.keys() : shareOf([...all.keys()], share));
  const [asanas, sheets] = [own(library.poses), own(library.sheets)];
  const resolved = [...library.sheets].filter(([id]) => sheets.has(id))
    .map(async ([id, authored]) => [id, { authored, resolved: (await resolveSheet(authored, library)).sheet }] as const);
  return { asanas: new Map([...library.poses].filter(([id]) => asanas.has(id))), sheets: new Map(await Promise.all(resolved)) };
};

const wantedIn = async (args: readonly string[]): Promise<Wanted> => {
  const { values, positionals } = parseArgs({ args: [...args], allowPositionals: true, options: OPTIONS });
  const files = new Map([...sweptFiles(ROOT)].filter(([file]) => positionals.length === 0 || positionals.some((word) => file.includes(word))));
  if (files.size === 0) throw new Error(`No check of the pictures has ${positionals.join(' or ')} in its name.`);
  return { files, items: await itemsIn(values.share), isAll: values.all === true, proof: values.proof, proven: values.proven };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await sweep(await wantedIn(process.argv.slice(2)));
  } catch (error) {
    reportFailure(error);
  }
}
