import { describe, expect, it } from 'vitest';
import {
  contentHash, FormatError, isVariation, parseAnyPose, parsePose, parseSheet, placesIn, type AnyPose, type ContentHash, type PoseSpec, type SheetSpec,
} from '../format/index.js';
import { expandSheet, packSheet, resolveSheet, type PoseLibrary, type ResolvedSheet } from './index.js';

const OLD: ContentHash = `sha256:${'0'.repeat(64)}`;
const START = 'asanakit: 3, kind: pose';

const TREE = parsePose(`{ ${START}, id: tree, name: Tree, shows: left, figure: { joints: { shinL: 60, thighL: 30 } } }`);
const PALM = parsePose(`{ ${START}, id: palm, name: Palm }`);

/** `low` is a variation in its file and whole in the library. */
const LIBRARY: PoseLibrary = {
  poses: new Map([['tree', TREE], ['palm', PALM], ['low', { ...TREE, id: 'low', name: 'Low' }]]),
  posesAsWritten: new Map<string, AnyPose>([
    ['tree', TREE], ['palm', PALM], ['low', parseAnyPose(`{ ${START}, id: low, name: Low, extends: { id: tree } }`)],
  ]),
};

const textOf = (poses: readonly string[], steps: readonly string[]): string => [
  'asanakit: 3', 'kind: sheet', 'id: week', 'name: Week', 'poses:', ...poses.map((pose) => `  - ${pose}`),
  'sections:', '  - name: All', `    steps:${steps.length === 0 ? ' []' : ''}`, ...steps.map((step) => `      - ${step}`), '',
].join('\n');

/** One step for each pose of the list. */
const stepsFor = (poses: readonly string[]): string[] => poses.map((pose) => `{ pose: ${/id: ([a-z-]+)/.exec(pose)?.[1]} }`);

const resolve = (poses: readonly string[], steps = stepsFor(poses), library = LIBRARY): Promise<ResolvedSheet<SheetSpec>> => {
  const text = textOf(poses, steps);
  return resolveSheet(parseSheet(text), library, { name: 'week.sheet.yaml', locate: placesIn(text) });
};

const wrongWith = async (poses: readonly string[], steps = stepsFor(poses), library = LIBRARY): Promise<unknown> => {
  const error: unknown = await resolve(poses, steps, library).then(() => undefined, (reason: unknown) => reason);
  return error instanceof FormatError ? { file: error.file, problems: error.problems } : error;
};

const pin = (id: string, hash: string): string => `{ id: ${id}, hash: "${hash}" }`;

describe('a pin', () => {
  it('becomes the pose with exactly this hash, and then the sheet can be drawn', async () => {
    const { sheet, problems } = await resolve([pin('tree', await contentHash(TREE))], ['{ pose: tree, side: both }']);
    expect(problems).toEqual([]);
    expect(sheet.poses).toEqual([TREE]);
    expect(expandSheet(sheet).map(({ side }) => side)).toEqual(['right', 'left']);
  });

  it('can name a variation of the library', async () => {
    const low = LIBRARY.poses.get('low') as PoseSpec;
    expect((await resolve([pin('low', await contentHash(low))])).sheet.poses).toEqual([low]);
  });

  it('of a pose that has changed is an error, and no other pose is drawn', async () => {
    expect(await wrongWith([pin('tree', OLD)])).toMatchObject({
      file: 'week.sheet.yaml', problems: [{ code: 'pose-changed', path: ['poses', 0, 'hash'], line: 6, pose: 'tree', hash: OLD, found: await contentHash(TREE) }],
    });
  });

  it('of a pose nobody has is an error', async () => {
    expect(await wrongWith([pin('gone', OLD)])).toMatchObject({ problems: [{ code: 'unknown-pose', path: ['poses', 0, 'id'], line: 6, pose: 'gone' }] });
  });

  it('without a hash is an error outside a library, and the error tells the hash', async () => {
    expect(await wrongWith(['{ id: tree }'])).toMatchObject({
      problems: [{ code: 'pose-not-pinned', path: ['poses', 0], line: 6, pose: 'tree', found: await contentHash(TREE) }],
    });
  });

  it('that no step names has no meaning: it keeps nothing from being drawn, and is told', async () => {
    const { sheet, problems } = await resolve([pin('gone', OLD), '{ id: own, name: Own }'], ['{ pose: own }']);
    expect(problems).toMatchObject([{ code: 'unknown-pose', path: ['poses', 0, 'id'], line: 6 }]);
    expect(expandSheet(sheet)).toHaveLength(1);
  });

  it('is told together with all others that are wrong', async () => {
    expect(await wrongWith([pin('tree', OLD), pin('gone', OLD), '{ id: palm }'])).toMatchObject({
      problems: [{ code: 'pose-changed' }, { code: 'unknown-pose' }, { code: 'pose-not-pinned' }],
    });
  });
});

describe('an embedded variation', () => {
  const low = (hash: string, base = 'tree'): string => `{ id: mine, name: Mine, extends: { id: ${base}, hash: "${hash}" }, figure: { joints: { shinL: 40 } } }`;

  it('finds its base by the hash', async () => {
    const { sheet } = await resolve([low(await contentHash(TREE))], ['{ pose: mine, side: left }']);
    expect(sheet.poses).toMatchObject([{ id: 'mine', shows: 'left', figure: { joints: { shinL: 40, thighL: 30 } } }]);
    expect(sheet.poses.some(isVariation)).toBe(false);
    expect(expandSheet(sheet)).toHaveLength(1);
  });

  it('finds a base that only the sheet itself has', async () => {
    const mine = parsePose(`{ ${START}, id: tree, name: My tree, figure: { joints: { thighL: 10 } } }`);
    const carried = '{ id: tree, name: My tree, figure: { joints: { thighL: 10 } } }';
    const { sheet } = await resolve([low(await contentHash(mine)), carried]);
    expect(sheet.poses[0]).toMatchObject({ figure: { joints: { shinL: 40, thighL: 10 } } });
    // The sheet has another tree, and the base is the one of the library.
    expect((await resolve([low(await contentHash(TREE)), carried])).sheet.poses[0]).toMatchObject({ figure: { joints: { thighL: 30 } } });
  });

  it('without its base, or with another one, is an error', async () => {
    expect(await wrongWith([low(OLD, 'gone')])).toMatchObject({ problems: [{ code: 'unknown-base', path: ['poses', 0, 'extends', 'id'], line: 6, base: 'gone' }] });
    expect(await wrongWith([low(OLD)])).toMatchObject({
      problems: [{ code: 'base-changed', path: ['poses', 0, 'extends', 'hash'], line: 6, base: 'tree', found: await contentHash(TREE) }],
    });
    expect(await wrongWith([low(OLD, 'low')])).toMatchObject({ problems: [{ code: 'base-is-variation', base: 'low', itsBase: 'tree' }] });
  });

  it('without a hash is an error that tells it', async () => {
    expect(await wrongWith(['{ id: mine, name: Mine, extends: { id: tree } }'])).toMatchObject({
      problems: [{ code: 'base-not-pinned', path: ['poses', 0, 'extends'], line: 6, base: 'tree', found: await contentHash(TREE) }],
    });
  });
});

describe('a sheet whose poses are all there', () => {
  it('cannot ask for a side of a pose that shows none', async () => {
    expect(await wrongWith([pin('palm', await contentHash(PALM))], ['{ pose: palm, side: both }'])).toMatchObject({
      problems: [{ code: 'pose-without-side', path: ['sections', 0, 'steps', 0, 'side'], line: 10, section: 'All', step: 1, pose: 'palm' }],
    });
  });

  it('is told of a counterpose that neither the sheet nor the library has, and is drawn', async () => {
    const { sheet, problems } = await resolve(['{ id: mine, name: Mine, counterposes: [tree, other, gone] }', '{ id: other, name: Other }'], ['{ pose: mine }']);
    expect(problems).toMatchObject([{ code: 'unknown-counterpose', path: ['poses', 0, 'counterposes', 2], line: 6, pose: 'gone' }]);
    expect(expandSheet(sheet)).toHaveLength(1);
  });

  it('has the hash of the sheet that pins them', async () => {
    const text = textOf([pin('tree', await contentHash(TREE)), '{ id: own, name: Own }'], ['{ pose: tree }', '{ pose: own }']);
    const { sheet } = await resolveSheet(parseSheet(text), LIBRARY);
    expect(await contentHash(sheet)).toBe(await contentHash(parseSheet(text)));
    const pinned = await packSheet(sheet, 'pins', LIBRARY);
    expect(pinned.poses).toEqual([{ id: 'tree', hash: await contentHash(TREE) }, sheet.poses[1]]);
    expect(await contentHash(pinned)).toBe(await contentHash(sheet));
  });
});

it('a sheet that only names a pose is not drawn before it is resolved', async () => {
  const sheet = parseSheet(textOf([pin('tree', await contentHash(TREE))], ['{ pose: tree }']));
  expect(() => expandSheet(sheet)).toThrow('Sheet "week": 1 problem(s)\n  - poses.0: this sheet names "tree" and does not carry it; put the poses in with resolveSheet first');
});
