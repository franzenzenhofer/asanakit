import { describe, expect, it } from 'vitest';
import { renderSvg } from '../render/index.js';
import { solvePose } from '../solve.js';
import {
  applyVariation, completePose, contentHash, fork, forkVariation, FormatError, isVariation, mirrorPose, parseAnyPose, parseAuthoredPose,
  parseAuthoredSheet, parsePose, serializePose, serializeSheet, type ContentHash, type PoseSpecInput, type Problem, type SheetSpecInput,
  type VariationSpec,
} from './index.js';

const HASH: ContentHash = `sha256:${'0123456789abcdef'.repeat(4)}`;
const TREE = `asanakit: 3
kind: pose
id: tree
name: Tree
figure:
  joints:
    shinL: 60
review:
  status: draft
source: My own notes
derivedFrom:
  - id: oak
    name: Oak
    hash: ${HASH}
    by: Ada
updated: 2026-12-24
by: Bea
x-app:
  any: 1
`;
const OAK = { id: 'oak', name: 'Oak', hash: HASH, by: 'Ada' };
const tree = parseAuthoredPose(TREE);
const noTrail = parseAuthoredPose(TREE.replace(/derivedFrom:[^]*(?=updated:)/, ''));

const problemsOf = (read: () => unknown): readonly Problem[] => {
  try {
    read();
  } catch (error) {
    if (error instanceof FormatError) return error.problems;
    throw error;
  }
  return [];
};

describe('the origin trail', () => {
  it('is the same text after reading and writing', () => {
    expect(serializePose(tree)).toBe(TREE);
    expect(parseAuthoredPose(serializePose(tree)).derivedFrom).toEqual([OAK]);
    expect(serializePose(parsePose(serializePose(noTrail)))).not.toContain('derivedFrom');
  });

  it('changes neither the figure nor the picture nor the hash', async () => {
    const [marked, plain] = [completePose(tree), completePose(noTrail)];
    expect(solvePose(marked)).toEqual(solvePose(plain));
    expect(renderSvg(marked)).toBe(renderSvg(plain));
    expect(await contentHash(marked)).toBe(await contentHash(plain));
  });

  it('is the same on the other side of the pose', () => {
    expect(mirrorPose(tree).derivedFrom).toEqual([OAK]);
  });

  it.each([
    ['{ id: oak }', ['wrong-type derivedFrom 5']],
    ['\n  - { name: Oak }', ['missing derivedFrom.0.id 6', 'missing derivedFrom.0.hash 6']],
    [`\n  - { id: oak, name: Oak, hash: "${HASH}" }\n  - { id: Oak Tree, name: "", hash: sha256:12, by: 1 }`,
      ['not-an-id derivedFrom.1.id 7', 'no-text derivedFrom.1.name 7', 'not-a-hash derivedFrom.1.hash 7', 'wrong-type derivedFrom.1.by 7']],
    [`\n  - { id: oak, name: Oak, hash: "${HASH}", date: 2026-12-25 }`, ['unknown-key derivedFrom.0.date 6']],
  ])('%s is told with its path and line, in a pose, a variation and a sheet', (trail, expected) => {
    const start = (kind: string): string => `asanakit: 3\nkind: ${kind}\nid: a\nname: A\nderivedFrom: ${trail}\n`;
    const told = [
      problemsOf(() => parsePose(start('pose'))),
      problemsOf(() => parseAnyPose(`${start('pose')}extends: { id: tree }\n`)),
      problemsOf(() => parseAuthoredSheet(start('sheet'))),
    ].map((problems) => problems.map(({ code, path, line }) => `${code} ${path.join('.')} ${line}`));
    expect(told).toEqual([expected, expected, expected]);
  });

  it('is told in a section of a sheet too', () => {
    const text = 'asanakit: 3\nkind: sheet\nid: s\nname: S\nsections:\n  - name: Hips\n    steps: []\n    derivedFrom:\n      - { id: oak, name: Oak }\n';
    expect(problemsOf(() => parseAuthoredSheet(text))).toMatchObject([{ code: 'missing', path: ['sections', 0, 'derivedFrom', 0, 'hash'], line: 9 }]);
  });
});

describe('fork of a pose', () => {
  it('puts the parent in front of the older entries', async () => {
    const child = await fork(tree, 'birch');
    expect(child.derivedFrom).toEqual([{ id: 'tree', name: 'Tree', hash: await contentHash(tree), by: 'Bea' }, OAK]);
  });

  it('has two entries after a fork of a fork, the nearest first, each with the hash of its parent', async () => {
    const first = await fork(noTrail, 'birch');
    const changed: PoseSpecInput = { ...first, name: 'Birch', figure: { joints: { shinL: 50 } } };
    const second = await fork(changed, 'cedar');
    expect(second.derivedFrom).toEqual([
      { id: 'birch', name: 'Birch', hash: await contentHash(changed) },
      { id: 'tree', name: 'Tree', hash: await contentHash(noTrail), by: 'Bea' },
    ]);
    expect(parseAuthoredPose(serializePose(second))).toEqual(second);
  });

  it('copies everything but what was said about the parent alone, and leaves the parent as it was', async () => {
    const child = await fork(tree, 'birch');
    expect(child).toEqual({ ...tree, id: 'birch', derivedFrom: child.derivedFrom, review: undefined, updated: undefined, by: undefined });
    expect(child).toMatchObject({ source: 'My own notes', 'x-app': { any: 1 } });
    expect(serializePose(tree)).toBe(TREE);
  });

  it('needs an id of its own', async () => {
    await expect(fork(tree, 'tree')).rejects.toThrow('a copy of "tree" needs an id of its own');
  });
});

describe('forkVariation', () => {
  const low = (base: string, more = ''): VariationSpec => {
    const pose = parseAnyPose(`{ asanakit: 3, kind: pose, id: low, name: Low, extends: ${base}, figure: { joints: { shinL: 40 } }, ${more} }`);
    if (!isVariation(pose)) throw new Error('it is no variation');
    return pose;
  };

  it('is a variation of the same base, with the hash of the whole pose in its trail', async () => {
    const parent = low('{ id: tree }', 'by: Cem, updated: 2026-12-25, difficulty: null');
    const child = await forkVariation(parent, 'lower', tree);
    expect(child).toEqual({
      asanakit: 3, kind: 'pose', id: 'lower', name: 'Low', extends: { id: 'tree', hash: await contentHash(tree) }, difficulty: null,
      figure: { joints: { shinL: 40 } },
      derivedFrom: [{ id: 'low', name: 'Low', hash: await contentHash(applyVariation(tree, parent)), by: 'Cem' }],
    });
    expect(parseAnyPose(serializePose(child))).toEqual(child);
    expect(applyVariation(tree, child).derivedFrom).toEqual(child.derivedFrom);
  });

  it('keeps the older entries, and takes null for none', async () => {
    const older = await forkVariation(low('{ id: tree }', `derivedFrom: [{ id: oak, name: Oak, hash: "${HASH}", by: Ada }]`), 'lower', tree);
    expect(older.derivedFrom?.map(({ id }) => id)).toEqual(['low', 'oak']);
    const none = await forkVariation(low('{ id: tree }', 'derivedFrom: null, by: null'), 'lower', tree);
    expect(none.derivedFrom).toEqual([{ id: 'low', name: 'Low', hash: expect.stringMatching(/^sha256:/) as string }]);
  });

  it('is refused with another base than the one it was made for', async () => {
    await expect(forkVariation(low(`{ id: tree, hash: "${HASH}" }`), 'lower', tree)).rejects.toMatchObject({
      problems: [{ code: 'base-changed', base: 'tree', hash: HASH, found: await contentHash(tree), path: ['extends', 'hash'] }],
    });
    await expect(forkVariation(low('{ id: oak }'), 'lower', tree)).rejects.toThrow('"low" is a variation of "oak", not of "tree"');
    await expect(forkVariation(low('{ id: tree }'), 'low', tree)).rejects.toThrow('a copy of "low" needs an id of its own');
  });
});

describe('fork of a sheet', () => {
  const sheet: SheetSpecInput = parseAuthoredSheet(`{ asanakit: 3, kind: sheet, id: monday, name: Monday, x-app: 1,
    derivedFrom: [{ id: sunday, name: Sunday, hash: "${HASH}" }],
    sections: [{ name: Hips, steps: [{ pose: tree }], derivedFrom: [{ id: slow, name: Slow, hash: "${HASH}", by: Ada }] }],
    poses: [{ id: tree, name: Tree, by: Bea, updated: 2026-12-24, derivedFrom: [{ id: oak, name: Oak, hash: "${HASH}" }] }] }`);

  it('copies the sections and the poses with their own trails', async () => {
    const child = await fork(sheet, 'tuesday');
    expect(child).toEqual({
      ...sheet, id: 'tuesday',
      derivedFrom: [{ id: 'monday', name: 'Monday', hash: await contentHash(sheet) }, { id: 'sunday', name: 'Sunday', hash: HASH }],
    });
    expect(parseAuthoredSheet(serializeSheet(child))).toEqual(child);
  });

  it('is refused while a pose is missing, because such a sheet has no hash', async () => {
    await expect(fork({ ...sheet, poses: [] }, 'tuesday')).rejects.toThrow('the sheet "monday" has no pose "tree" in its list');
  });

  it('has the same hash with and without its trails', async () => {
    const bare = parseAuthoredSheet('{ asanakit: 3, kind: sheet, id: monday, name: Monday, sections: [{ name: Hips, steps: [{ pose: tree }] }], poses: [{ id: tree, name: Tree }] }');
    expect(await contentHash(sheet)).toBe(await contentHash(bare));
  });
});
