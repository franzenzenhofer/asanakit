import { describe, expect, it } from 'vitest';
import {
  contentHash, parseAuthoredSheet, parsePose, parseSheet, serializePose, serializeSheet, type PoseSpec, type SheetSpecInput,
} from '../format/index.js';
import {
  addSection, addStep, blankSheet, duplicateStep, expandSheet, moveSection, moveStep, placePose, renameSection, resolveSheet, samePose, swapPose,
} from './index.js';

const poseOf = (more = ''): PoseSpec => parsePose(`{ asanakit: 3, kind: pose, id: tree, name: Tree, ${more} }`);
const PLAIN = poseOf('figure: { joints: { shinL: 60 } }, props: [{ type: mat }]');
const EXTENDED = poseOf(
  'x-a: 0.123456789, figure: { x-b: null, joints: { shinL: { flex: 60, x-c: 1 }, x-d: 2 }, aim: { x-e: 3 } }, props: [{ type: mat, x-f: 4 }]',
);

const SHEET = parseAuthoredSheet(`
{ asanakit: 3, kind: sheet, id: s, name: S, x-sheet: 1.123456789, print: { show: { x-show: null } },
  sections: [
    { name: A, x-section: { any: [1] }, steps: [{ pose: tree, x-step: 5 }, { pose: tree }] },
    { name: B, steps: [] },
  ],
  poses: [{ id: tree, x-pin: 1 }] }`);

const countOf = (sheet: SheetSpecInput, key: string): number => JSON.stringify(sheet).split(`"${key}"`).length - 1;

describe('x- keys', () => {
  it('do not count when two poses are compared, at any level', () => {
    expect(samePose(PLAIN, EXTENDED)).toBe(true);
    expect(samePose(EXTENDED, poseOf('figure: { joints: { shinL: 61 } }, props: [{ type: mat }]'))).toBe(false);
  });

  it('come along with a pose that is placed or put in for its pin', async () => {
    const poses = new Map([['tree', EXTENDED]]);
    const pinned = { ...SHEET, poses: [{ id: 'tree', hash: await contentHash(PLAIN) }] };
    const sheets = [placePose(blankSheet(), EXTENDED).sheet, (await resolveSheet(pinned, { poses, posesAsWritten: poses })).sheet];
    for (const sheet of sheets) {
      const [carried] = parseSheet(serializeSheet(sheet)).poses;
      expect(serializePose(carried as PoseSpec)).toBe(serializePose(EXTENDED));
    }
  });

  it('of a pin come along when its pose gets another id', async () => {
    const pin = { id: 'tree', hash: await contentHash(PLAIN), 'x-pin': 'mine' };
    const other = { ...SHEET, poses: [poseOf('breath: hold')] };
    const { poses } = await swapPose(other, [{ section: 0, step: 0 }], pin, [PLAIN]);
    expect(poses).toMatchObject([{ id: 'tree', breath: 'hold' }, { id: 'tree-2', 'x-pin': 'mine', derivedFrom: [{ id: 'tree' }] }]);
  });

  it('stay when a sheet is edited', () => {
    const edited = [
      addSection(SHEET, 'C'), addStep(SHEET, 0, { pose: 'tree' }), renameSection(SHEET, 0, 'Z'), moveSection(SHEET, 0, 1),
      moveStep(SHEET, { section: 0, step: 0 }, { section: 1, step: 0 }),
    ];
    for (const sheet of edited) {
      expect(['x-sheet', 'x-show', 'x-section', 'x-step', 'x-pin'].map((key) => countOf(sheet, key))).toEqual([1, 1, 1, 1, 1]);
    }
    expect(countOf(duplicateStep(SHEET, { section: 0, step: 0 }), 'x-step')).toBe(2);
  });

  it('change nothing about what is practised', () => {
    const steps = expandSheet(parseSheet(serializeSheet({ ...SHEET, poses: [EXTENDED] })));
    expect(steps.map((step) => [step.pose.id, step.section])).toEqual([['tree', 'A'], ['tree', 'A']]);
  });
});
