import { describe, expect, it } from 'vitest';
import type { JointValueInput } from '../edit/joints.js';
import {
  parseAuthoredSheet, parsePose, parseSheet, serializePose, serializeSheet, type PoseSpec, type PoseSpecInput,
  type SheetSpecInput,
} from '../format/index.js';
import {
  bundleSheet, expandSheet, idInSheet, keepMeaning, pinLibraryPoses, placePose, samePose, uniqueId, usedPoseIds,
  type PoseSources,
} from './index.js';

/** An operation that wrote into any part of its input would throw. */
const frozen = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
};

const poseOf = (id: string, name: string, knee = 0): PoseSpec =>
  frozen(parsePose(serializePose({ asanakit: 3, kind: 'pose', id, name, figure: { joints: { shinL: knee } } })));

const shelf = (...poses: PoseSpec[]): ReadonlyMap<string, PoseSpec> => new Map(poses.map((pose) => [pose.id, pose]));

const MOUNTAIN = poseOf('mountain', 'Mountain');
const TREE = poseOf('tree', 'Tree', 90);
const library = shelf(MOUNTAIN, TREE);
const having = (...own: PoseSpec[]): PoseSources => ({ own: shelf(...own), library });

const sheetOf = (steps: readonly string[], poses?: PoseSpec[]): SheetSpecInput => frozen({
  asanakit: 3,
  kind: 'sheet',
  id: 'shared',
  name: 'Shared',
  sections: [{ name: 'Practice', steps: steps.map((pose) => ({ pose })) }],
  ...(poses === undefined ? {} : { poses }),
});

const carried = (sheet: SheetSpecInput): string[] => (sheet.poses ?? []).map((pose) => pose.name);
const shown = (sheet: SheetSpecInput, sources: PoseSources): string[] =>
  expandSheet(parseSheet(serializeSheet(sheet)), sources).map((step) => step.pose.name);

describe('usedPoseIds', () => {
  it('names every pose of the steps once', () => {
    expect(usedPoseIds(sheetOf(['tree', 'mountain', 'tree']))).toEqual(['tree', 'mountain']);
    expect(usedPoseIds({ asanakit: 3, kind: 'sheet', id: 'bare', name: 'Bare' })).toEqual([]);
  });
});

describe('bundleSheet', () => {
  it('takes along the own poses the steps use, so the reader needs only the library', () => {
    const sources = having(poseOf('mine', 'Mine', 30), poseOf('unused', 'Unused'));
    const bundled = bundleSheet(sheetOf(['theirs', 'mine', 'tree'], [poseOf('theirs', 'Theirs', 60)]), sources);
    expect(carried(bundled)).toEqual(['Theirs', 'Mine']);
    expect(shown(parseAuthoredSheet(serializeSheet(bundled)), { library })).toEqual(['Theirs', 'Mine', 'Tree']);
  });

  it('keeps inline poses no step uses', () => {
    expect(carried(bundleSheet(sheetOf(['mine'], [poseOf('spare', 'Spare')]), having(poseOf('mine', 'Mine')))))
      .toEqual(['Spare', 'Mine']);
  });

  it('changes nothing the second time', () => {
    const sources = having(poseOf('mine', 'Mine'));
    const once = frozen(bundleSheet(sheetOf(['mine']), sources));
    expect(bundleSheet(once, sources)).toBe(once);
  });
});

describe('pinLibraryPoses', () => {
  it('keeps what the author saw where an own pose has the same id', () => {
    const sources = having(poseOf('mountain', 'My mountain'));
    const pinned = pinLibraryPoses(sheetOf(['mountain', 'tree']), sources);
    expect(carried(pinned)).toEqual(['Mountain']);
    expect(shown(pinned, sources)).toEqual(['Mountain', 'Tree']);
  });

  it('changes nothing where the ids do not meet, or the sheet carries the pose itself', () => {
    const plain = sheetOf(['mountain']);
    expect(pinLibraryPoses(plain, having(poseOf('mine', 'Mine')))).toBe(plain);
    expect(pinLibraryPoses(plain, { library })).toBe(plain);
    const own = sheetOf(['mountain'], [poseOf('mountain', 'Their mountain')]);
    expect(pinLibraryPoses(own, having(poseOf('mountain', 'My mountain')))).toBe(own);
  });
});

describe('keepMeaning', () => {
  it('copies a pose into the sheet when its id would show another one, or none', () => {
    const before = having(poseOf('mine', 'Mine', 10), poseOf('gone', 'Gone'));
    const after = having(poseOf('mine', 'Mine', 20));
    const kept = keepMeaning(sheetOf(['mine', 'gone', 'tree']), before, after);
    expect(carried(kept)).toEqual(['Mine', 'Gone']);
    expect(kept.poses?.[0]?.figure?.joints?.shinL).toBe(10);
  });

  it('changes nothing when the steps show the same', () => {
    const sheet = sheetOf(['mine', 'nobody-knows']);
    expect(keepMeaning(sheet, having(poseOf('mine', 'Mine')), having(poseOf('mine', 'Mine')))).toBe(sheet);
  });
});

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
  it('names the pose when the id already means it', () => {
    const sheet = sheetOf([]);
    const mine = poseOf('mine', 'Mine');
    expect(placePose(sheet, TREE, having())).toEqual({ sheet, id: 'tree' });
    expect(placePose(sheet, mine, having(mine))).toEqual({ sheet, id: 'mine' });
  });

  it('brings a pose in beside a different one with the same id, once', () => {
    const mine = poseOf('x', 'Mine', 20);
    const placed = frozen(placePose(sheetOf(['x'], [poseOf('x', 'Theirs', 10)]), mine, having(mine)));
    expect(placed.id).toBe('x-2');
    expect(carried(placed.sheet)).toEqual(['Theirs', 'Mine']);
    expect(placePose(placed.sheet, mine, having(mine))).toEqual(placed);
    expect(idInSheet(placed.sheet, mine, {})).toBe('x-2');
  });

  it('gives the library pose when that was picked, although an own pose has its id', () => {
    const sources = having(poseOf('mountain', 'My mountain'));
    const placed = placePose(sheetOf(['mountain']), MOUNTAIN, sources);
    expect(placed.id).toBe('mountain-2');
    expect(shown(placed.sheet, sources)).toEqual(['My mountain']);
  });

  it('never takes an id that a step uses for a pose nobody has', () => {
    expect(placePose(sheetOf(['lost']), poseOf('lost', 'Another'), having()).id).toBe('lost-2');
  });
});

describe('uniqueId', () => {
  it('keeps a free id and counts up from a taken one', () => {
    expect(uniqueId('my-sheet', new Set())).toBe('my-sheet');
    expect(uniqueId('my-sheet', new Set(['my-sheet']))).toBe('my-sheet-2');
    expect(uniqueId('my-sheet', new Set(['my-sheet', 'my-sheet-2', 'my-sheet-4']))).toBe('my-sheet-3');
  });
});
