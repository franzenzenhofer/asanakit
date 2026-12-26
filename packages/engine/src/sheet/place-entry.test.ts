import { describe, expect, it } from 'vitest';
import {
  contentHash, FormatError, isPin, parsePose, type PoseEntryInput, type PoseSpec, type SheetSpecInput,
} from '../format/index.js';
import { placePoseEntry } from './index.js';

/** An operation that wrote into any part of its input would throw. */
const frozen = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
};

const poseOf = (id: string, knee: number): PoseSpec =>
  frozen(parsePose(`{ asanakit: 3, kind: pose, id: ${id}, name: ${id}, figure: { joints: { shinL: ${knee} } } }`));

const TREE = poseOf('tree', 60);
const TREE_LATER = poseOf('tree', 65);
const pinOf = async (pose: PoseSpec): Promise<PoseEntryInput> => frozen({ id: pose.id, hash: await contentHash(pose) });
const LOW: PoseEntryInput = frozen({ id: 'low', name: 'Low', extends: { id: 'tree', hash: await contentHash(TREE) }, difficulty: 1 });

const sheetOf = (...poses: PoseEntryInput[]): SheetSpecInput =>
  frozen({ asanakit: 3, kind: 'sheet', id: 's', name: 'S', sections: [{ name: 'Practice', steps: [] }], poses });

describe('placePoseEntry', () => {
  it('puts a pin, a variation or a whole pose into the list as it is written', async () => {
    for (const entry of [await pinOf(TREE), LOW, TREE]) {
      const placed = await placePoseEntry(sheetOf(), entry, [TREE]);
      expect(placed).toEqual({ sheet: sheetOf(entry), id: entry.id });
    }
  });

  it('takes the one that is there when it has the same content, in whatever form', async () => {
    const pinned = sheetOf(await pinOf(TREE));
    expect(await placePoseEntry(pinned, TREE)).toEqual({ sheet: pinned, id: 'tree' });
    const whole = sheetOf(TREE);
    expect(await placePoseEntry(whole, await pinOf(TREE), [TREE])).toEqual({ sheet: whole, id: 'tree' });
  });

  it('leaves the steps of another drawing with the same id alone, also when nobody has that drawing any more', async () => {
    const { sheet: { poses = [] }, id } = await placePoseEntry(sheetOf(await pinOf(TREE)), await pinOf(TREE_LATER), [TREE_LATER]);
    expect(id).toBe('tree-2');
    expect(poses[0]).toEqual(await pinOf(TREE));
    expect(poses[1]).toMatchObject({ id: 'tree-2', name: 'tree', derivedFrom: [{ id: 'tree', hash: await contentHash(TREE_LATER) }] });
    expect(poses.some((entry) => entry.id === 'tree-2' && isPin(entry))).toBe(false);
  });

  it('refuses what nobody can draw: a pin or a variation without its pose', async () => {
    await expect(placePoseEntry(sheetOf(), await pinOf(TREE))).rejects.toThrow(FormatError);
    await expect(placePoseEntry(sheetOf(), LOW, [TREE_LATER])).rejects.toThrow(FormatError);
  });
});
