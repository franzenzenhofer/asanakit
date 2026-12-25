import { describe, expect, it } from 'vitest';
import type { JointValueInput } from '../edit/joints.js';
import { parsePose, serializePose, type PoseSpec, type PoseSpecInput, type SheetSpecInput } from '../format/index.js';
import { idInSheet, placePose, samePose, uniqueId } from './index.js';

/** An operation that wrote into any part of its input would throw. */
const frozen = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
};

const poseOf = (id: string, name: string, knee = 0): PoseSpec =>
  frozen(parsePose(serializePose({ asanakit: 3, kind: 'pose', id, name, figure: { joints: { shinL: knee } } })));

const TREE = poseOf('tree', 'Tree', 90);

const sheetOf = (poses: SheetSpecInput['poses']): SheetSpecInput => frozen({
  asanakit: 3,
  kind: 'sheet',
  id: 'shared',
  name: 'Shared',
  sections: [{ name: 'Practice', steps: [] }],
  poses,
});

const carried = ({ poses = [] }: SheetSpecInput): string[] => poses.map((pose) => ('name' in pose ? pose.name : pose.id));

describe('samePose', () => {
  it('compares what the poses say, not how they are written', () => {
    expect(samePose({ name: 'Tree', id: 'tree', asanakit: 3, kind: 'pose', tags: [] }, { asanakit: 3, kind: 'pose', id: 'tree', name: 'Tree' })).toBe(true);
    expect(samePose(poseOf('tree', 'Tree', 1), poseOf('tree', 'Tree', 2))).toBe(false);
  });

  it.each([
    [60, { flex: 60 }],
    [-10, { extend: 10 }],
    [{ abduct: -5, twist: 20 }, { flex: 0, adduct: 5, externalRotation: 20 }],
    [{ twist: -20 }, { internalRotation: 20 }],
    [undefined, { flex: 0 }],
    [undefined, 1e-9],
    [{ abduct: 5 }, { flex: -1e-9, abduct: 5 }],
  ])('takes one turn of a joint for the same in every spelling: %o and %o', (one, other) => {
    const thigh = (thighL: JointValueInput): PoseSpecInput =>
      ({ ...TREE, figure: { joints: { shinL: 5, ...(thighL === undefined ? {} : { thighL }) } } });
    expect(samePose(thigh(one), thigh(other))).toBe(true);
    expect(samePose(thigh(one), thigh(61))).toBe(false);
  });
});

describe('placePose', () => {
  it('puts a copy into the sheet, once', () => {
    const placed = frozen(placePose(sheetOf([]), TREE));
    expect(placed).toEqual({ sheet: sheetOf([TREE]), id: 'tree' });
    expect(placePose(placed.sheet, TREE)).toEqual(placed);
  });

  it('brings a pose in beside a different one with the same id, once', () => {
    const mine = poseOf('x', 'Mine', 20);
    const placed = frozen(placePose(sheetOf([poseOf('x', 'Theirs', 10)]), mine));
    expect(placed.id).toBe('x-2');
    expect(carried(placed.sheet)).toEqual(['Theirs', 'Mine']);
    expect(placePose(placed.sheet, mine)).toEqual(placed);
    expect(idInSheet(placed.sheet, mine)).toBe('x-2');
  });

  it('never takes the id of an entry that only names a pose', () => {
    const pinned = sheetOf([{ id: 'tree', hash: `sha256:${'0'.repeat(64)}` }]);
    expect(idInSheet(pinned, TREE)).toBeUndefined();
    expect(placePose(pinned, TREE).id).toBe('tree-2');
  });
});

describe('uniqueId', () => {
  it('keeps a free id and counts up from a taken one', () => {
    expect(uniqueId('my-sheet', new Set())).toBe('my-sheet');
    expect(uniqueId('my-sheet', new Set(['my-sheet']))).toBe('my-sheet-2');
    expect(uniqueId('my-sheet', new Set(['my-sheet', 'my-sheet-2', 'my-sheet-4']))).toBe('my-sheet-3');
  });
});
