/** The sweep forgets nothing and believes nothing: what is green is known by all that it depends on, and every asana gets into a part. */
import { appendFile, cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { sweptFiles } from '../../scripts/sweep.js';
import { checkHash, resultKey, sourceHash } from '../../scripts/sweep/key.js';
import { assertProven, type Result, writeProof } from '../../scripts/sweep/proof.js';
import { partsOf, shareOf } from '../../scripts/sweep/plan.js';
import { openStore } from '../../scripts/sweep/store.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'asanakit-sweep-test-'));
});
afterEach(() => rm(folder, { recursive: true, force: true }));

describe('the key of a result', () => {
  /** The real files of each kind that is in the key, as many as this test needs. */
  const COPIED = [
    'packages/engine/src/core', 'packages/engine/fonts', 'packages/cli/src', 'scripts/sweep', 'tests/render', 'package-lock.json',
    'node_modules/.package-lock.json', 'package.json', 'tsconfig.json', 'packages/engine/package.json',
  ];
  beforeEach(async () => {
    for (const path of COPIED) {
      await mkdir(dirname(join(folder, path)), { recursive: true });
      await cp(join(ROOT, path), join(folder, path), { recursive: true });
    }
  });

  test.each([
    'packages/engine/src/core/vec3.ts', 'packages/engine/fonts/SourceSans3-Regular.ttf', 'packages/cli/src/load.ts', 'scripts/sweep/plan.ts',
    'tests/render/path-points.ts', 'package-lock.json', 'node_modules/.package-lock.json', 'package.json', 'tsconfig.json',
    'packages/engine/package.json',
  ])('is another one after one more character in %s', async (path) => {
    const before = sourceHash(folder);
    expect(sourceHash(folder)).toBe(before);
    await appendFile(join(folder, path), ' ');
    expect(sourceHash(folder)).not.toBe(before);
  });

  test('is another one when a file comes, and when it changes nothing but its name', async () => {
    const [one, two] = ['one', 'two'].map((name) => join(folder, `packages/engine/src/core/${name}.ts`)) as [string, string];
    const before = sourceHash(folder);
    await writeFile(one, '');
    const withOne = sourceHash(folder);
    await rename(one, two);
    expect(new Set([before, withOne, sourceHash(folder)]).size).toBe(3);
  });

  test('changes with the check that gave it, and only for that check', async () => {
    const [head, contour] = ['tests/render/head.test.ts', 'tests/render/contour.test.ts'];
    const before = { source: sourceHash(folder), head: checkHash(folder, head), contour: checkHash(folder, contour) };
    await appendFile(join(folder, head), ' ');
    expect(checkHash(folder, head)).not.toBe(before.head);
    expect({ source: sourceHash(folder), contour: checkHash(folder, contour) }).toEqual({ source: before.source, contour: before.contour });
  });

  test('changes with the asana, and is the same for the same one', () => {
    const asana = { id: 'one', figure: { root: { pitch: 10 } } };
    expect(resultKey('source', 'check', { ...asana })).toBe(resultKey('source', 'check', asana));
    expect(resultKey('source', 'check', { ...asana, figure: { root: { pitch: 11 } } })).not.toBe(resultKey('source', 'check', asana));
  });

  test('does not run two of its parts together', () => {
    expect(resultKey('ab', 'c', {})).not.toBe(resultKey('a', 'bc', {}));
  });
});

test('the store knows what was added, also by another sweep, and for this state of the source alone', () => {
  const [one, other] = [openStore(folder, 'now'), openStore(folder, 'now')];
  one.add(['a']);
  other.add(['b']);
  const { has } = openStore(folder, 'now');
  expect(['a', 'b', 'c'].map((key) => has(key))).toEqual([true, true, false]);
  expect(openStore(folder, 'then').has('a')).toBe(false);
});

test.each([['empty', ''], ['cut off in the middle of a line', 'abc'], ['full of something else', '\u0000\n{}\ntrue\n']])('a store that is %s knows nothing', async (_, text) => {
  await writeFile(join(folder, 'now'), text);
  expect(openStore(folder, 'now').has('abcdef')).toBe(false);
});

describe('the proof of a sweep on eight machines', () => {
  const FILES = ['a.test.ts', 'b.test.ts'];
  const IDS = Array.from({ length: 203 }, (_, i) => `asana-${i}`);
  const resultsOf = (ids: readonly string[]): Result[] => FILES.flatMap((file) => ids.map((id) => ({ file, id, key: resultKey('source', file, { id }) })));
  const SHARES = Array.from({ length: 8 }, (_, i) => `${i + 1}/8`);
  const prove = (share: string): void => writeProof(join(folder, share.replace('/', '-')), resultsOf(shareOf(IDS, share)));

  test('is whole when every share has written down its results', () => {
    SHARES.forEach(prove);
    expect(() => assertProven(folder, resultsOf(IDS))).not.toThrow();
  });

  test.each(SHARES)('fails without share %s, and names an asana of it', (left) => {
    SHARES.filter((share) => share !== left).forEach(prove);
    const own = shareOf(IDS, left);
    expect(() => assertProven(folder, resultsOf(IDS))).toThrow(new RegExp(`^${own.length * FILES.length} of 406 results are not proven[^]*  ${own[0]} in a\\.test\\.ts`));
  });

  test('fails when one asana was changed after its share was done', () => {
    SHARES.forEach(prove);
    const [first, ...rest] = resultsOf(IDS) as [Result, ...Result[]];
    expect(() => assertProven(folder, [{ ...first, key: resultKey('source', first.file, { id: first.id, name: 'new' }) }, ...rest])).toThrow(/^1 of 406 /);
  });

  test('fails when no share came at all, and when there is nothing to prove', () => {
    expect(() => assertProven(join(folder, 'none'), resultsOf(IDS))).toThrow(/^406 of 406 /);
    expect(() => assertProven(folder, [])).toThrow(/nothing to prove/);
  });
});

describe('the parts of a sweep', () => {
  const ids = (count: number): string[] => Array.from({ length: count }, (_, i) => `asana-${i}`);

  test('have every asana of every file once, and no more than 16 of them', () => {
    const work = { 'a.test.ts': ids(203), 'b.test.ts': ids(5), 'c.test.ts': [] };
    const parts = partsOf(work);
    for (const [file, wanted] of Object.entries(work)) expect(parts.flatMap((part) => part[file] ?? []).sort()).toEqual([...wanted].sort());
    expect(Math.max(...parts.flatMap((part) => Object.values(part)).map((part) => part.length))).toBeLessThanOrEqual(16);
  });

  test('are none when nothing is to do, and one when one asana is new', () => {
    expect(partsOf({ 'a.test.ts': [] })).toEqual([]);
    expect(partsOf({ 'a.test.ts': ['new'], 'b.test.ts': ['new'] })).toEqual([{ 'a.test.ts': ['new'], 'b.test.ts': ['new'] }]);
  });

  test('of eight machines are together the whole library', () => {
    const shares = Array.from({ length: 8 }, (_, i) => shareOf(ids(203), `${i + 1}/8`));
    expect(shares.flat().sort()).toEqual(ids(203).sort());
  });

  test('of a machine stay with it when an asana comes in the middle', () => {
    const before = shareOf(ids(203), '3/8');
    const after = shareOf([...ids(100), 'new', ...ids(203).slice(100)], '3/8');
    expect(after.filter((id) => id !== 'new')).toEqual(before);
  });

  test.each(['0/8', '9/8', '1', '1/0', 'a/b'])('a share written %j is refused', (written) => {
    expect(() => shareOf(ids(20), written)).toThrow(/is no share: write --share 3\/8/);
  });
});

test('the sweep has every test that gets its asanas or its sheets from the one list', () => {
  expect(Object.fromEntries(sweptFiles(ROOT))).toMatchObject({
    'tests/pdf/asanas.test.ts': 'asanas', 'tests/render/contour.test.ts': 'asanas', 'tests/render/in-front.test.ts': 'asanas',
    'tests/pdf/sheets.test.ts': 'sheets', 'tests/render/sheet-cell.test.ts': 'sheets',
  });
});

test('a test that asks for asanas and for sheets is refused, because it would get one list for both', async () => {
  await mkdir(join(folder, 'tests'));
  await writeFile(join(folder, 'tests/both.test.ts'), ['asanas', 'sheets'].map((kind) => `${kind}For(import.meta.url);`).join('\n'));
  expect(() => sweptFiles(folder)).toThrow('tests/both.test.ts asks for asanas and for sheets');
});

describe('the sweep on GitHub', () => {
  interface Job {
    readonly if?: string;
    readonly needs?: string;
    readonly 'continue-on-error'?: boolean;
    readonly strategy?: { readonly matrix: { readonly part: readonly number[] } };
    readonly steps: readonly { readonly run?: string; readonly if?: string; readonly 'continue-on-error'?: boolean }[];
  }
  const jobs = async (): Promise<Record<string, Job>> =>
    (parse(await readFile(join(ROOT, '.github/workflows/ci.yml'), 'utf8')) as { readonly jobs: Record<string, Job> }).jobs;

  test('has as many parts as it says', async () => {
    const { sweep } = await jobs();
    expect(sweep?.strategy?.matrix.part).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(sweep?.steps.map(({ run }) => run)).toContain('npm run sweep -- --share ${{ matrix.part }}/8 --proof proof-${{ matrix.part }}');
  });

  test('shares the tests out into as many parts as come together for the floors', async () => {
    const { tests, floors } = await jobs();
    expect(tests?.strategy?.matrix.part).toEqual([1, 2, 3]);
    expect(tests?.steps.map(({ run }) => run).join('\n')).toContain('--shard=${{ matrix.part }}/3 ');
    expect([floors?.needs, floors?.if, floors?.['continue-on-error']]).toEqual(['tests', undefined, undefined]);
    expect(floors?.steps.map(({ run }) => run).slice(-2)).toEqual(['ls parts/1.json parts/2.json parts/3.json', 'npm run coverage -- --merge-reports=parts']);
  });

  test('ends with a job that always runs, asks for the whole library and can fail', async () => {
    const { swept } = await jobs();
    expect([swept?.needs, swept?.if, swept?.['continue-on-error']]).toEqual(['sweep', 'always()', undefined]);
    expect(swept?.steps.at(-1)).toEqual({ run: 'npm run sweep -- --proven proofs' });
  });
});
