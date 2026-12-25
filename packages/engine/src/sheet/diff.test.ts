import { describe, expect, it } from 'vitest';
import { contentHash, parseAuthoredSheet, parsePose, type PoseSpec, type SheetSpecInput } from '../format/index.js';
import {
  addStep, diffSheets, insertSections, moveSection, moveStep, removeSection, removeStep, renameSection, replaceStep, stepAt, swapPose,
} from './index.js';

/** An operation that wrote into any part of its input would throw. */
const frozen = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
};

const poseOf = (id: string, knee = 0): PoseSpec =>
  frozen(parsePose(`{ asanakit: 3, kind: pose, id: ${id}, name: ${id}, shows: left, figure: { joints: { shinL: ${knee} } } }`));

const POSES = ['cat', 'cow', 'dog', 'tree', 'rest'].map((id) => poseOf(id));
const DOG = poseOf('dog');
const pinOf = async (pose: PoseSpec) => ({ id: pose.id, hash: await contentHash(pose) });

const sheetOf = (sections: string, more = ''): SheetSpecInput => frozen({
  ...parseAuthoredSheet(`{ asanakit: 3, kind: sheet, id: s, name: S, sections: [${sections}], poses: [${POSES.map(({ id }) => `{ id: ${id} }`).join()}]${more} }`),
  poses: POSES,
});

const SHEET = sheetOf(`{ name: Warm up, steps: [{ pose: cat }, { pose: cow, count: 3 }, { pose: dog, side: both }, { pose: cat }] },
  { name: Standing, steps: [{ pose: tree, side: both }, { pose: dog }] }, { name: End, steps: [{ pose: rest, seconds: 90 }] }`);

const at = (section: number, step: number) => ({ section, step });

describe('diffSheets', () => {
  it('finds nothing between a sheet and itself, however it is written or packed', async () => {
    expect(await diffSheets(SHEET, SHEET)).toEqual([]);
    const pinned = { ...SHEET, poses: await Promise.all(POSES.map(pinOf)), print: { columns: 4 }, updated: '2026-12-26', 'x-a': 1 };
    expect(await contentHash(pinned)).toBe(await contentHash(SHEET));
    expect(await diffSheets(SHEET, pinned)).toEqual([]);
    expect(await diffSheets(SHEET, addStep(removeStep(SHEET, at(0, 0)), 0, { pose: 'cat', count: 1 }, 0))).toEqual([]);
  });

  it('lists an added and a removed step, and no other one although all behind it have another number', async () => {
    const longer = addStep(SHEET, 0, { pose: 'rest' }, 1);
    expect(await diffSheets(SHEET, longer)).toEqual([{ of: 'step', type: 'added', to: at(0, 1) }]);
    expect(await diffSheets(longer, SHEET)).toEqual([{ of: 'step', type: 'removed', from: at(0, 1) }]);
    expect(await diffSheets(SHEET, removeStep(SHEET, at(0, 0)))).toEqual([{ of: 'step', type: 'removed', from: at(0, 0) }]);
  });

  it('lists a step that moved once, in its section or to another one', async () => {
    expect(await diffSheets(SHEET, moveStep(SHEET, at(0, 1), at(0, 3)))).toEqual([{ of: 'step', type: 'moved', from: at(0, 1), to: at(0, 3) }]);
    expect(await diffSheets(SHEET, moveStep(SHEET, at(2, 0), at(0, 1)))).toEqual([{ of: 'step', type: 'moved', from: at(2, 0), to: at(0, 1) }]);
  });

  it('lists every field of a step that changed, with both values', async () => {
    const changed = replaceStep(SHEET, at(0, 1), { pose: 'cow', seconds: 30, note: 'slowly' });
    const places = { of: 'step', type: 'changed', from: at(0, 1), to: at(0, 1) };
    expect(await diffSheets(SHEET, changed)).toEqual([
      { ...places, field: 'count', before: 3, after: undefined },
      { ...places, field: 'seconds', before: undefined, after: 30 },
      { ...places, field: 'note', before: undefined, after: 'slowly' },
    ]);
  });

  it('gives a step that moved and changed as both', async () => {
    const moved = moveStep(SHEET, at(1, 0), at(2, 1));
    expect(await diffSheets(SHEET, replaceStep(moved, at(2, 1), { pose: 'tree' }))).toEqual([
      { of: 'step', type: 'moved', from: at(1, 0), to: at(2, 1) },
      { of: 'step', type: 'changed', from: at(1, 0), to: at(2, 1), field: 'side', before: 'both', after: 'none' },
    ]);
  });
});

describe('the pose of a step', () => {
  it('that was swapped is a change of this step', async () => {
    const [before, after] = await Promise.all([pinOf(DOG), pinOf(poseOf('lunge'))]);
    expect(await diffSheets(SHEET, await swapPose(SHEET, [at(0, 2)], poseOf('lunge')))).toEqual([
      { of: 'step', type: 'changed', from: at(0, 2), to: at(0, 2), field: 'pose', before, after },
    ]);
  });

  it('is no swap when nothing says that both stand at the same place', async () => {
    const [before, after] = [sheetOf('{ name: A, steps: [{ pose: cat }, { pose: cow }, { pose: dog }] }'), sheetOf('{ name: A, steps: [{ pose: tree }, { pose: cat }] }')];
    expect(await diffSheets(before, after)).toEqual([
      { of: 'step', type: 'removed', from: at(0, 1) }, { of: 'step', type: 'removed', from: at(0, 2) }, { of: 'step', type: 'added', to: at(0, 0) },
    ]);
  });

  it('with another content under the same id is a change of every step that shows it', async () => {
    const later = poseOf('dog', 20);
    const newer = { ...SHEET, poses: POSES.map((pose) => (pose.id === 'dog' ? later : pose)) };
    const change = { of: 'step', type: 'changed', field: 'pose', before: await pinOf(DOG), after: await pinOf(later) };
    expect(await diffSheets(SHEET, newer)).toEqual([
      { ...change, from: at(0, 2), to: at(0, 2) }, { ...change, from: at(1, 1), to: at(1, 1) },
    ]);
  });

  it('may be a variation when its base is at hand', async () => {
    const extending = { id: 'dog', name: 'dog', extends: await pinOf(POSES[3] as PoseSpec) };
    const varied = { ...SHEET, poses: POSES.map((pose) => (pose.id === 'dog' ? extending : pose)) };
    expect(await diffSheets(SHEET, varied, POSES)).toEqual([]);
    await expect(diffSheets(SHEET, { ...varied, poses: varied.poses.filter(({ id }) => id !== 'tree'), sections: [{ name: 'A', steps: [{ pose: 'dog' }] }] }))
      .rejects.toThrow('there is no pose with the id "tree", so this variation has no base');
  });
});

describe('sections', () => {
  it('are added and removed with their steps', async () => {
    const other: SheetSpecInput = { ...sheetOf('{ name: Hips, steps: [{ pose: cow }, { pose: tree }] }'), id: 'other' };
    const merged = await insertSections(SHEET, other, 'all', { at: 1 });
    expect(await diffSheets(SHEET, merged)).toEqual([{ of: 'section', type: 'added', to: 1 }]);
    expect(await diffSheets(merged, SHEET)).toEqual([{ of: 'section', type: 'removed', from: 1 }]);
  });

  it('move as a whole', async () => {
    expect(await diffSheets(SHEET, moveSection(SHEET, 2, 0))).toEqual([{ of: 'section', type: 'moved', from: 2, to: 0 }]);
  });

  it('are the same ones under another name while they share a step', async () => {
    const renamed = replaceStep(renameSection(SHEET, 1, 'Balance'), at(1, 1), { ...stepAt(SHEET, at(1, 1)), count: 5 });
    expect(await diffSheets(SHEET, renamed)).toEqual([
      { of: 'section', type: 'changed', from: 1, to: 1, field: 'name', before: 'Standing', after: 'Balance' },
      { of: 'step', type: 'changed', from: at(1, 1), to: at(1, 1), field: 'count', before: undefined, after: 5 },
    ]);
  });

  it('show which of their steps went elsewhere', async () => {
    const kept = addStep(removeSection(SHEET, 1), 1, { pose: 'tree', side: 'both' });
    expect(await diffSheets(SHEET, kept)).toEqual([
      { of: 'section', type: 'removed', from: 1 }, { of: 'step', type: 'moved', from: at(1, 0), to: at(1, 1) },
    ]);
  });
});

it('the fields of the sheet itself come first', async () => {
  const other: SheetSpecInput = { ...sheetOf('{ name: End, repeat: 2, steps: [{ pose: rest, seconds: 90 }] }'), name: 'T', startSide: 'left' };
  expect(await diffSheets(sheetOf('{ name: End, steps: [{ pose: rest, seconds: 90 }] }'), other)).toEqual([
    { of: 'sheet', type: 'changed', field: 'name', before: 'S', after: 'T' },
    { of: 'sheet', type: 'changed', field: 'startSide', before: 'right', after: 'left' },
    { of: 'section', type: 'changed', from: 0, to: 0, field: 'repeat', before: 1, after: 2 },
  ]);
});

it('is empty exactly when both sheets have the same hash', async () => {
  const sheets: SheetSpecInput[] = [
    SHEET, { ...SHEET, by: 'Ada' }, { ...SHEET, startSide: 'right' }, { ...SHEET, footer: 'x' }, { ...SHEET, sections: [] },
    { ...SHEET, id: 'copy' }, addStep(SHEET, 1, { pose: 'cat' }), addStep(SHEET, 1, { pose: 'cat', side: 'none' }), moveSection(SHEET, 0, 1),
    renameSection(SHEET, 0, 'x'), removeSection(SHEET, 2), addStep(SHEET, 0, stepAt(SHEET, at(0, 3)), 0), moveStep(SHEET, at(0, 3), at(0, 0)),
  ];
  const hashes = await Promise.all(sheets.map((sheet) => contentHash(sheet)));
  for (const [i, a] of sheets.entries()) {
    for (const [j, b] of sheets.entries()) {
      expect([i, j, (await diffSheets(a, b)).length === 0]).toEqual([i, j, hashes[i] === hashes[j]]);
    }
  }
});
