/**
 * Where the tests of the pictures spend their time: drawing, reading the printed paths, or the check itself.
 *
 *   npx tsx scripts/test-time.ts tests/render/head.test.ts ...   each file alone in one worker, under the profiler of Node
 *   npx tsx scripts/test-time.ts --functions tests/render/...    also the functions of the tests that take a twentieth or more
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reportFailure } from './step.js';

/** What `node --cpu-prof` writes (https://nodejs.org/api/cli.html#--cpu-prof). Times are in microseconds. */
export interface CpuProfile {
  readonly nodes: readonly {
    readonly id: number;
    readonly callFrame: { readonly functionName: string; readonly url: string };
    readonly children?: readonly number[];
  }[];
  readonly samples: readonly number[];
  readonly timeDeltas: readonly number[];
}

export const KINDS = ['drawing', 'reading', 'check', 'library', 'memory', 'start'] as const;
export type Kind = (typeof KINDS)[number];

/** A function with the file it is in. */
interface Frame {
  readonly name: string;
  readonly url: string;
}

/** The functions that turn a printed picture into numbers and points, by file. Everything else in a test is its check. */
const READERS: Readonly<Record<string, readonly string[]>> = {
  'path-points.ts': ['pathContours', 'contourPoints', 'pointsAfter', 'curvePoints', 'cubicPoints', 'arcPoints'],
  'shapes.ts': ['pathsIn', 'boundsOf'],
  'contour-lines.ts': ['tagsIn', 'strokesIn', 'pathIn', 'partOf', 'numberIn'],
  'printed-words.ts': ['cellIn', 'layerIn', 'linesIn'],
  'last-bit.test.ts': ['numbersIn'],
  'tone-border.test.ts': ['paintedIn'],
  'head.test.ts': ['pointsOf'],
  'remainders.test.ts': ['readerFor', 'numbersIn', 'withTheirCaps'],
  'muscles-in-sight.test.ts': ['drawnIn'],
  'muscle-layers.test.ts': ['patchesIn'],
};

const isReader = ({ name, url }: Frame): boolean => READERS[url.slice(url.lastIndexOf('/') + 1)]?.includes(name) ?? false;

/** What the time of a stack was spent on. The innermost function first: a picture drawn for a check is drawing. */
export const kindOf = (stack: readonly Frame[]): Kind => {
  if (stack[0]?.name === '(garbage collector)') return 'memory';
  if (stack.some(({ name }) => name === 'bundledLibrary')) return 'library';
  const known = stack.find((frame) => /\/packages\/\w+\/src\//.test(frame.url) || isReader(frame) || /\/tests\//.test(frame.url));
  if (known === undefined) return 'start';
  if (isReader(known)) return 'reading';
  return /\/tests\//.test(known.url) ? 'check' : 'drawing';
};

export interface Spent {
  /** In seconds. */
  readonly kinds: Readonly<Record<Kind, number>>;
  /** In seconds, with everything a function calls. */
  readonly functions: ReadonlyMap<string, number>;
}

/** The stack of every node, the innermost function first. */
const stacksOf = ({ nodes }: CpuProfile): ReadonlyMap<number, readonly Frame[]> => {
  const parents = new Map(nodes.flatMap(({ id, children = [] }) => children.map((child) => [child, id] as const)));
  const frames = new Map(nodes.map(({ id, callFrame }) => [id, { name: callFrame.functionName, url: callFrame.url }]));
  const stackOf = (id: number | undefined): Frame[] => {
    const stack: Frame[] = [];
    for (let at = id; at !== undefined; at = parents.get(at)) stack.push(frames.get(at) as Frame);
    return stack;
  };
  return new Map(nodes.map(({ id }) => [id, stackOf(id)]));
};

/** Waiting is no work: a worker that has nothing to do is left out. */
export const spentIn = (profile: CpuProfile): Spent => {
  const stacks = stacksOf(profile);
  const kinds = Object.fromEntries(KINDS.map((kind) => [kind, 0])) as Record<Kind, number>;
  const functions = new Map<string, number>();
  profile.samples.forEach((id, i) => {
    const stack = stacks.get(id) ?? [];
    if (stack[0]?.name === '(idle)') return;
    const seconds = (profile.timeDeltas[i] ?? 0) / 1e6;
    kinds[kindOf(stack)] += seconds;
    const named = stack.filter(({ name, url }) => name !== '' && /\/tests\/|\/packages\//.test(url)).map(({ name, url }) => `${name} (${url.slice(url.lastIndexOf('/') + 1)})`);
    for (const name of new Set(named)) functions.set(name, (functions.get(name) ?? 0) + seconds);
  });
  return { kinds, functions };
};

/** In microseconds. Vitest does not wait for a worker that still writes the samples of several minutes, one for each millisecond. */
const BETWEEN_SAMPLES = 10_000;

/** Runs one file alone and reads the profile its worker leaves. */
const measured = (file: string): Spent => {
  const folder = mkdtempSync(join(tmpdir(), 'asanakit-test-time-'));
  try {
    const profiler = ['--cpu-prof', `--cpu-prof-interval=${BETWEEN_SAMPLES}`, `--cpu-prof-dir=${folder}`].map((option) => `--execArgv=${option}`);
    const args = ['vitest', 'run', '--config', 'scripts/test-time.config.ts', '--root', '.', ...profiler, file];
    const { status, stdout, stderr } = spawnSync('npx', args, { encoding: 'utf8' });
    if (status !== 0) throw new Error(`${file} fails, so its time says nothing:\n${stdout}${stderr}`);
    const [profile, ...more] = readdirSync(folder);
    if (profile === undefined || more.length > 0) throw new Error(`${file} left ${more.length + (profile === undefined ? 0 : 1)} profiles instead of one.`);
    return spentIn(JSON.parse(readFileSync(join(folder, profile), 'utf8')) as CpuProfile);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

const LARGE = 0.05;

const rowOf = (file: string, { kinds }: Spent): string => {
  const total = KINDS.reduce((sum, kind) => sum + kinds[kind], 0);
  const cells = KINDS.map((kind) => `${kinds[kind].toFixed(1)} s (${Math.round((100 * kinds[kind]) / total)} %)`);
  return `| \`${file.slice(file.lastIndexOf('/') + 1)}\` | ${total.toFixed(1)} s | ${cells.join(' | ')} |`;
};

const largeFunctions = ({ functions }: Spent): string[] => {
  const most = Math.max(...functions.values());
  return [...functions].filter(([, seconds]) => seconds > LARGE * most).sort(([, a], [, b]) => b - a).map(([name, seconds]) => `    ${seconds.toFixed(1)} s ${name}`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const files = args.filter((arg) => !arg.startsWith('--'));
    if (files.length === 0) throw new Error('Name the test files to measure.');
    console.log(`| File | All | ${KINDS.join(' | ')} |\n|---|---|${KINDS.map(() => '---').join('|')}|`);
    for (const file of files) {
      const spent = measured(file);
      console.log(rowOf(file, spent));
      if (args.includes('--functions')) console.log(largeFunctions(spent).join('\n'));
    }
  } catch (error) {
    reportFailure(error);
  }
}
