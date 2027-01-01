import { describe, expect, it } from 'vitest';
import { contentHash, FormatError, isPin, isVariation, parseAuthoredSheet, parsePose, parseSheet, serializeSheet, type PoseSpec, type SheetSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { expandSheet, insertSections, resolveSheet } from './index.js';

/** An operation that wrote into any part of its input would throw. */
const frozen = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
};

const poseOf = (id: string, knee: number, more = ''): PoseSpec =>
  frozen(parsePose(`{ asanakit: 4, kind: pose, id: ${id}, name: ${id}, shows: left, figure: { joints: { shinL: ${knee} } }${more} }`));

const TREE = poseOf('tree', 60);
const TREE_LATER = poseOf('tree', 65);
const PALM = poseOf('palm', 5);
const [treeHash, laterHash, palmHash] = await Promise.all([TREE, TREE_LATER, PALM].map((pose) => contentHash(pose)));

const sheetOf = (id: string, sections: string, poses: string, more = ''): SheetSpecInput =>
  frozen(parseAuthoredSheet(`{ asanakit: 4, kind: sheet, id: ${id}, name: ${id}, sections: [${sections}], poses: [${poses}]${more} }`));

const low = (thigh: number, base = `{ id: tree, hash: "${treeHash}" }`): string =>
  `{ id: low, name: Low ${thigh}, extends: ${base}, figure: { joints: { thighL: ${thigh} } } }`;

const TUESDAY = sheetOf('tuesday', '{ name: Standing, steps: [{ pose: low, side: both, count: 5 }] }, { name: Rest, steps: [] }', low(10));
const THURSDAY = sheetOf('thursday',
  '{ name: Hips, repeat: 2, steps: [{ pose: low, side: left, note: slowly }, { pose: palm }] }, { name: End, steps: [{ pose: palm }] }',
  `${low(40)}, { id: palm, hash: "${palmHash}" }`, ', by: Ada');

const LIBRARY = { poses: new Map([['tree', TREE], ['palm', PALM]]), posesAsWritten: new Map([['tree', TREE], ['palm', PALM]]) };

/** What is drawn: the solved figure of every cell, whatever the id of its pose. */
const drawn = async (sheet: SheetSpecInput): Promise<unknown[]> => {
  const { sheet: whole } = await resolveSheet(parseSheet(serializeSheet(sheet)), LIBRARY);
  return expandSheet(whole).map(({ pose, label, side }) => ({ label, side, skeleton: solvePose(pose) }));
};

const ids = ({ poses = [] }: SheetSpecInput): string[] => poses.map(({ id }) => id);
const names = ({ sections = [] }: SheetSpecInput): string[] => sections.map(({ name, steps }) => [`${name}:`, ...steps.map(({ pose }) => pose)].join(' '));

const problemsOf = async (work: Promise<unknown>): Promise<unknown> => {
  const error: unknown = await work.catch((reason: unknown) => reason);
  return error instanceof FormatError ? error.problems : error;
};

describe('insertSections', () => {
  it('merges two sheets that have different variations under one id, and both are drawn as they were', async () => {
    const merged = await insertSections(TUESDAY, THURSDAY, 'all', { at: 2, atHand: [TREE] });
    expect(names(merged)).toEqual(['Standing: low', 'Rest:', 'Hips: low-2 palm', 'End: palm']);
    expect(await drawn(merged)).toEqual([...await drawn(TUESDAY), ...await drawn(THURSDAY)]);
    expect(merged.poses?.filter((entry) => !isPin(entry)).map(isVariation)).toEqual([true, true]);
    expect(merged.poses?.[1]).toMatchObject({ id: 'low-2', derivedFrom: [{ id: 'low', name: 'Low 40' }] });
  });

  it('keeps everything the target says of itself', async () => {
    const merged = await insertSections(TUESDAY, THURSDAY, 'all', { at: 0, atHand: [TREE] });
    expect(merged).toMatchObject({ id: 'tuesday', name: 'tuesday' });
    expect(merged.by).toBeUndefined();
    expect(names(merged)[0]).toBe('Hips: low-2 palm');
  });

  it('takes ticked sections and steps, in the order they were chosen, and only their poses', async () => {
    const choice = [{ section: 1 }, { section: 0, steps: [1] }];
    const taken = await insertSections(TUESDAY, THURSDAY, choice, { at: 1, atHand: [TREE] });
    expect(names(taken)).toEqual(['Standing: low', 'End: palm', 'Hips: palm', 'Rest:']);
    expect(taken.sections?.[2]?.repeat).toBe(2);
    expect(ids(taken)).toEqual(['low', 'palm']);
  });

  it('adds nothing twice', async () => {
    const once = await insertSections(TUESDAY, THURSDAY, 'all', { at: 2, atHand: [TREE] });
    const twice = await insertSections(once, THURSDAY, 'all', { at: 2, atHand: [TREE] });
    expect(twice.poses).toEqual(once.poses);
    expect(names(twice)[2]).toBe('Hips: low-2 palm');
  });

  it('takes a pose for the same by its content, whole or pinned or as a variation', async () => {
    const steps = '{ name: A, steps: [{ pose: tree }] }';
    const pinned = sheetOf('pinned', steps, `{ id: tree, hash: "${treeHash}" }`);
    const whole = sheetOf('whole', steps, '{ id: tree, name: tree, shows: left, figure: { joints: { shinL: { flex: 60 } } } }');
    const varied = sheetOf('varied', steps, `{ id: tree, name: tree, extends: { id: palm, hash: "${palmHash}" }, figure: { joints: { shinL: 60 } } }`);
    for (const target of [pinned, whole, varied]) {
      for (const source of [pinned, whole, varied]) {
        expect((await insertSections(target, source, 'all', { at: 0, atHand: [PALM] })).poses).toEqual(target.poses);
      }
    }
  });
});

describe('a pose that is only named', () => {
  const steps = '{ name: A, steps: [{ pose: tree }] }';
  const older = sheetOf('older', steps, `{ id: tree, hash: "${treeHash}" }`);
  const newer = sheetOf('newer', steps, `{ id: tree, hash: "${laterHash}" }`);

  it('stays named, and nobody has to have it', async () => {
    expect((await insertSections(sheetOf('empty', '', ''), newer, 'all', { at: 0 })).poses).toEqual(newer.poses);
  });

  it('comes in whole when its id means another version in the target', async () => {
    const merged = await insertSections(older, newer, 'all', { at: 1, atHand: [TREE, TREE_LATER] });
    expect(merged.poses).toMatchObject([{ id: 'tree', hash: treeHash }, { id: 'tree-2', figure: TREE_LATER.figure, derivedFrom: [{ id: 'tree', hash: laterHash }] }]);
    expect(names(merged)).toEqual(['A: tree', 'A: tree-2']);
  });

  it('is an error then when nobody has it', async () => {
    expect(await problemsOf(insertSections(older, newer, 'all', { at: 1 }))).toMatchObject([{ code: 'unknown-pose', pose: 'tree', path: ['poses', 0, 'id'] }]);
    expect(await problemsOf(insertSections(older, newer, 'all', { at: 1, atHand: [TREE] }))).toMatchObject([{ code: 'pose-changed', hash: laterHash, found: treeHash }]);
  });

  it('is an error without a hash, and when it is not in the list', async () => {
    const loose = sheetOf('loose', steps, '{ id: tree }');
    expect(await problemsOf(insertSections(older, loose, 'all', { at: 0, atHand: [TREE] }))).toMatchObject([{ code: 'pose-not-pinned', found: treeHash }]);
    await expect(insertSections(older, { ...loose, poses: [] }, 'all', { at: 0 })).rejects.toThrow('has no pose "tree" in its list');
  });
});

const own = '{ id: tree, name: My tree, shows: left, figure: { joints: { shinL: 20 } } }';
const ownHash = await contentHash(parsePose(`{ asanakit: 4, kind: pose, ${own.slice(1)}`));

describe('the base of a variation', () => {
  const source = sheetOf('source', '{ name: A, steps: [{ pose: low }] }', `${low(40, `{ id: tree, hash: "${ownHash}" }`)}, ${own}`);

  it('comes along when only the source has it', async () => {
    const taken = await insertSections(sheetOf('empty', '', ''), source, 'all', { at: 0 });
    expect(ids(taken)).toEqual(['tree', 'low']);
    expect(await drawn(taken)).toEqual(await drawn(source));
  });

  it('gets a free id where its own is taken, and the variation follows it', async () => {
    const target = sheetOf('target', '{ name: B, steps: [{ pose: tree }] }', `{ id: tree, hash: "${treeHash}" }`);
    const taken = await insertSections(target, source, 'all', { at: 1 });
    expect(ids(taken)).toEqual(['tree', 'tree-2', 'low']);
    expect(await drawn(taken)).toEqual([...await drawn(target), ...await drawn(source)]);
  });

  it('keeps what other programs wrote beside its name, also under a free id', async () => {
    const marked = sheetOf('marked', '{ name: A, steps: [{ pose: low }] }', `${low(40, `{ id: tree, hash: "${ownHash}", x-label: marker }`)}, ${own}`);
    const target = sheetOf('target', '{ name: B, steps: [{ pose: tree }] }', `{ id: tree, hash: "${treeHash}" }`);
    const { poses = [] } = await insertSections(target, marked, 'all', { at: 1 });
    expect(poses.at(-1)).toMatchObject({ extends: { id: 'tree-2', 'x-label': 'marker' } });
  });

  it('that nobody has is an error that lists every one', async () => {
    const two = sheetOf('two', '{ name: A, steps: [{ pose: low }, { pose: high }] }', `${low(1)}, ${low(2).replace('id: low', 'id: high')}`);
    expect(await problemsOf(insertSections(TUESDAY, two, 'all', { at: 0 }))).toMatchObject([
      { code: 'unknown-base', path: ['poses', 0, 'extends', 'id'] }, { code: 'unknown-base', path: ['poses', 1, 'extends', 'id'] },
    ]);
  });
});

describe('the origin of an inserted section', () => {
  const trail = (id: string): string => `derivedFrom: [{ id: ${id}, name: N, hash: "${treeHash}" }]`;
  const source = sheetOf('source', `{ name: A, steps: [], ${trail('older')} }, { name: B, steps: [] }`, '', `, by: Ada, ${trail('parent')}`);

  it('is the sheet it came from, then its own trail, or else the one of that sheet', async () => {
    const { sections = [] } = await insertSections(TUESDAY, source, 'all', { at: 0 });
    const from = { id: 'source', name: 'source', hash: await contentHash(source), by: 'Ada' };
    expect(sections.slice(0, 2).map(({ derivedFrom }) => derivedFrom)).toMatchObject([[from, { id: 'older' }], [from, { id: 'parent' }]]);
    expect(sections.slice(2).map(({ derivedFrom = [] }) => derivedFrom)).toEqual([[], []]);
  });

  it('has the hash of the sheet with its poses written out', async () => {
    const { sections = [] } = await insertSections(TUESDAY, THURSDAY, [{ section: 1 }], { at: 0, atHand: [TREE] });
    const { sheet } = await resolveSheet(THURSDAY, LIBRARY);
    expect(sections[0]?.derivedFrom?.[0]?.hash).toBe(await contentHash(sheet));
  });
});

it.each([
  ['a section', [{ section: 2 }], 0, 'There is no section at index 2: there are 2.'],
  ['a step', [{ section: 1, steps: [1] }], 0, 'There is no step in section 1 at index 1: there are 1.'],
  ['a place', 'all' as const, 3, 'A section cannot go to index 3: there are 2.'],
])('%s that does not exist is an error', async (_what, choice, at, message) => {
  await expect(insertSections(TUESDAY, THURSDAY, choice, { at, atHand: [TREE] })).rejects.toThrow(new RangeError(message));
});
