import { describe, expect, it } from 'vitest';
import {
  contentHash, FormatError, parseAnyPose, parsePose, placesIn, type AnyPose, type ContentHash, type Problem, type VariationSpec,
} from '../format/index.js';
import type { PoseSources } from './resolve.js';
import { resolveVariation } from './variation.js';

const TREE = parsePose('{ asanakit: 3, kind: pose, id: tree, name: Tree, camera: side, figure: { joints: { shinL: 60 } } }');
const LOW = parseAnyPose('{ asanakit: 3, kind: pose, id: low, name: Low, extends: { id: tree } }');
const HASH = await contentHash(TREE);
const OTHER: ContentHash = `sha256:${'0'.repeat(64)}`;

const shelf = (...poses: AnyPose[]): PoseSources<AnyPose> => ({ library: new Map(poses.map((pose) => [pose.id, pose])) });
const textOf = (base: string): string => `asanakit: 3\nkind: pose\nid: high\nname: High\nextends: ${base}\nfigure:\n  joints:\n    shinL: 90\n`;
const read = (base: string): VariationSpec => parseAnyPose(textOf(base)) as VariationSpec;

/** The problems with which a variation of this base is refused. */
const refusal = async (base: string, sources: PoseSources<AnyPose>): Promise<readonly Problem[]> => {
  const error: unknown = await resolveVariation(read(base), sources, { name: 'high.pose.yaml', locate: placesIn(textOf(base)) }).catch((reason: unknown) => reason);
  if (!(error instanceof FormatError)) throw new Error('it was not refused');
  expect(error.file).toBe('high.pose.yaml');
  return error.problems;
};

describe('resolveVariation', () => {
  it('puts a variation together with its base', async () => {
    const pose = await resolveVariation(read(`{ id: tree, hash: ${HASH} }`), shelf(TREE, LOW));
    expect(pose).toEqual({ ...TREE, id: 'high', name: 'High', figure: { ...TREE.figure, joints: { shinL: 90 } } });
  });

  it('takes an own pose before one of the library, like every finder', async () => {
    const own = { ...TREE, camera: 'top' as const };
    const pose = await resolveVariation(read(`{ id: tree, hash: ${await contentHash(own)} }`), { ...shelf(TREE), own: new Map([['tree', own]]) });
    expect(pose.camera).toBe('top');
  });

  it('takes the pose with the hash, also when an own one has the same id', async () => {
    const own = { ...TREE, camera: 'top' as const };
    const pose = await resolveVariation(read(`{ id: tree, hash: ${HASH} }`), { ...shelf(TREE), own: new Map([['tree', own]]) });
    expect(pose.camera).toBe('side');
  });

  it('takes an older version of the base when that is the one with the hash', async () => {
    const now = { ...TREE, camera: 'top' as const };
    const variation = read(`{ id: tree, hash: ${HASH} }`);
    expect((await resolveVariation(variation, { ...shelf(now), versions: [TREE] })).camera).toBe('side');
    expect((await resolveVariation(variation, { versions: [TREE] })).camera).toBe('side');
  });

  it('refuses a base that has changed when nobody has the version that is meant, and tells the hash of now', async () => {
    const [problem] = await refusal(`{ id: tree, hash: ${OTHER} }`, shelf(TREE));
    expect(problem).toMatchObject({ code: 'base-changed', base: 'tree', hash: OTHER, found: HASH, path: ['extends', 'hash'], line: 5 });
    expect(problem?.message).toContain(`write its new hash: ${HASH}`);
  });

  it('names a base nobody has', async () => {
    expect(await refusal('{ id: oak }', shelf(TREE))).toMatchObject([{ code: 'unknown-base', base: 'oak', path: ['extends', 'id'], line: 5 }]);
  });

  it('refuses a base that is a variation, and names the one to extend', async () => {
    const [problem] = await refusal('{ id: low }', shelf(TREE, LOW));
    expect(problem).toMatchObject({ code: 'base-is-variation', base: 'low', itsBase: 'tree', line: 5 });
    expect(problem?.message).toContain('extend its base "tree"');
  });

  it('wants the hash of the base, and tells it', async () => {
    const [problem] = await refusal('{ id: tree }', shelf(TREE));
    expect(problem).toMatchObject({ code: 'base-not-pinned', base: 'tree', found: HASH, path: ['extends'], line: 5 });
    expect(problem?.message).toContain(`add hash: ${HASH}`);
  });
});
