import { describe, expect, it } from 'vitest';
import {
  contentHash, FormatError, parseAuthoredSheet, parsePose, type ContentHash, type PoseEntryInput, type PoseSpec, type SheetSpecInput,
} from '../format/index.js';
import { stepAt, swapPose, type SheetStep } from './index.js';

/** An operation that wrote into any part of its input would throw. */
const frozen = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
};

const poseOf = (id: string, knee: number, side = ', shows: left'): PoseSpec =>
  frozen(parsePose(`{ asanakit: 3, kind: pose, id: ${id}, name: ${id}${side}, figure: { joints: { shinL: ${knee} } } }`));

const TREE = poseOf('tree', 60);
const TREE_LATER = poseOf('tree', 65);
const PALM = poseOf('palm', 5, '');
const DOG = poseOf('dog', 30);
const pinOf = async (pose: PoseSpec): Promise<PoseEntryInput> => ({ id: pose.id, hash: await contentHash(pose) });

const variation = async (base: PoseSpec, id = 'low'): Promise<PoseEntryInput> =>
  ({ id, name: 'Low', extends: { id: base.id, hash: await contentHash(base) }, figure: { joints: { thighL: 10 } } });

const FULL = '{ pose: tree, side: both, count: 5, breath: hold, note: slowly, label: My tree, camera: side, x-a: 1 }';
const sheetOf = (poses: readonly PoseEntryInput[], steps = `${FULL}, { pose: palm }, { pose: tree }`): SheetSpecInput =>
  frozen({ ...parseAuthoredSheet(`{ asanakit: 3, kind: sheet, id: s, name: S, sections: [{ name: A, steps: [${steps}] }], poses: [{ id: tree }, { id: palm }, { id: low }] }`), poses: [...poses] });

const SHEET = sheetOf([TREE, await pinOf(PALM)]);
const [FIRST, SECOND, LAST] = [0, 1, 2].map((step) => ({ section: 0, step })) as [Place, Place, Place];
interface Place { readonly section: number; readonly step: number }

const ids = ({ poses = [] }: SheetSpecInput): string[] => poses.map(({ id }) => id);

/** The hash of a sheet with this step alone and the pose it names. */
const hashOfStep = ({ poses = [], ...sheet }: SheetSpecInput, step: SheetStep): Promise<ContentHash> =>
  contentHash({ ...sheet, sections: [{ name: 'A', steps: [step] }], poses: poses.filter(({ id }) => id === step.pose) });

describe('swapPose', () => {
  it('keeps what the teacher said about the step, and drops the label', async () => {
    const swapped = await swapPose(SHEET, [FIRST], DOG);
    const { label, ...kept } = stepAt(SHEET, FIRST);
    expect(label).toBe('My tree');
    expect(stepAt(swapped, FIRST)).toStrictEqual({ ...kept, pose: 'dog' });
  });

  it('leaves the hash of every other step as it was', async () => {
    const swapped = await swapPose(SHEET, [FIRST], TREE_LATER);
    expect(stepAt(swapped, FIRST).pose).toBe('tree-2');
    for (const place of [SECOND, LAST]) {
      expect(await hashOfStep(swapped, stepAt(swapped, place))).toBe(await hashOfStep(SHEET, stepAt(SHEET, place)));
    }
    expect(await hashOfStep(swapped, stepAt(swapped, FIRST))).not.toBe(await hashOfStep(SHEET, stepAt(SHEET, FIRST)));
  });

  it('takes the old pose out of the list with the last step that shows it, and no other one', async () => {
    const sheet = sheetOf([TREE, await pinOf(PALM), poseOf('spare', 1)]);
    expect(ids(await swapPose(sheet, [FIRST], DOG))).toEqual(['tree', 'palm', 'spare', 'dog']);
    expect(ids(await swapPose(sheet, [FIRST, LAST], DOG))).toEqual(['palm', 'spare', 'dog']);
  });

  it('gives the id to another version when the old one is gone', async () => {
    const swapped = await swapPose(SHEET, [FIRST, LAST], TREE_LATER);
    expect(ids(swapped)).toEqual(['palm', 'tree']);
    expect(stepAt(swapped, LAST).pose).toBe('tree');
  });

  it('takes a pin or a variation as it is, and uses what the sheet has already', async () => {
    const pin = await pinOf(DOG);
    expect((await swapPose(SHEET, [SECOND], pin, [DOG])).poses).toEqual([TREE, pin]);
    const low = await variation(DOG);
    expect((await swapPose(SHEET, [SECOND], low, [DOG])).poses).toEqual([TREE, low]);
    expect((await swapPose(SHEET, [SECOND], await pinOf(TREE), [TREE])).poses).toEqual([TREE]);
  });

  it('takes the side away for a pose that has none, because such a step cannot be drawn', async () => {
    expect(stepAt(await swapPose(SHEET, [FIRST], PALM), FIRST)).not.toHaveProperty('side');
  });

  it('without steps changes nothing', async () => {
    expect(await swapPose(SHEET, [], DOG)).toBe(SHEET);
  });
});

describe('the base of a variation', () => {
  it('stays while the new pose, or another one of the list, is a variation of it', async () => {
    const swapped = await swapPose(SHEET, [FIRST, LAST], await variation(TREE));
    expect(ids(swapped)).toEqual(['tree', 'palm', 'low']);
    const unused = sheetOf([TREE, await pinOf(PALM), await variation(TREE)]);
    expect(ids(await swapPose(unused, [FIRST, LAST], DOG))).toEqual(['tree', 'palm', 'low', 'dog']);
  });

  it('goes with its last variation when no step shows it', async () => {
    const sheet = sheetOf([TREE, await variation(TREE)], '{ pose: low }');
    expect(ids(await swapPose(sheet, [FIRST], DOG))).toEqual(['dog']);
  });

  it('is not every pose with its id', async () => {
    const sheet = sheetOf([TREE, await variation(TREE_LATER)], '{ pose: low }, { pose: tree }');
    expect(ids(await swapPose(sheet, [SECOND], DOG))).toEqual(['low', 'dog']);
  });
});

it('a pose nobody has, and a step that does not exist, are errors', async () => {
  const refusal: unknown = await swapPose(SHEET, [FIRST], await pinOf(DOG)).catch((reason: unknown) => reason);
  expect(refusal).toBeInstanceOf(FormatError);
  expect(refusal).toMatchObject({ file: 'dog', problems: [{ code: 'unknown-pose', pose: 'dog', path: ['id'] }] });
  await expect(swapPose(SHEET, [{ section: 0, step: 3 }], DOG)).rejects.toThrow(RangeError);
});
