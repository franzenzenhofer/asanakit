import { describe, expect, it } from 'vitest';
import {
  parseAuthoredSheet, parsePose, parseSheet, serializePose, serializeSheet, type PoseSpec, type SheetSpecInput,
} from '../format/index.js';
import {
  addSection, addStep, blankSheet, bundleSheet, duplicateStep, expandSheet, moveSection, moveStep, pinLibraryPoses,
  placePose, renameSection, samePose,
} from './index.js';

const poseOf = (more = ''): PoseSpec => parsePose(`{ asanakit: 3, kind: pose, id: tree, name: Tree, ${more} }`);
const PLAIN = poseOf('figure: { joints: { shinL: 60 } }, props: [{ type: mat }]');
const EXTENDED = poseOf(
  'x-a: 0.123456789, figure: { x-b: null, joints: { shinL: { flex: 60, x-c: 1 }, x-d: 2 }, world: { x-e: 3 } }, props: [{ type: mat, x-f: 4 }]',
);

const SHEET = parseAuthoredSheet(`
{ asanakit: 3, kind: sheet, id: s, name: S, x-sheet: 1.123456789, show: { x-show: null },
  sections: [
    { name: A, x-section: { any: [1] }, steps: [{ pose: tree, x-step: 5 }, { pose: tree }] },
    { name: B, steps: [] },
  ] }`);

const countOf = (sheet: SheetSpecInput, key: string): number => JSON.stringify(sheet).split(`"${key}"`).length - 1;

describe('x- keys', () => {
  it('do not count when two poses are compared, at any level', () => {
    expect(samePose(PLAIN, EXTENDED)).toBe(true);
    expect(samePose(EXTENDED, poseOf('figure: { joints: { shinL: 61 } }, props: [{ type: mat }]'))).toBe(false);
  });

  it('come along with a pose that is placed, bundled or pinned', () => {
    const own = new Map([['tree', EXTENDED]]);
    const sheets = [
      placePose(blankSheet(), EXTENDED, {}).sheet,
      bundleSheet(SHEET, { own }),
      pinLibraryPoses(SHEET, { own: new Map([['tree', PLAIN]]), library: own }),
    ];
    for (const sheet of sheets) {
      const [carried] = parseSheet(serializeSheet(sheet)).poses;
      expect(carried === undefined ? '' : serializePose(carried)).toBe(serializePose(EXTENDED));
    }
  });

  it('stay when a sheet is edited', () => {
    const edited = [
      addSection(SHEET, 'C'), addStep(SHEET, 0, { pose: 'tree' }), renameSection(SHEET, 0, 'Z'), moveSection(SHEET, 0, 1),
      moveStep(SHEET, { section: 0, step: 0 }, { section: 1, step: 0 }),
    ];
    for (const sheet of edited) {
      expect(['x-sheet', 'x-show', 'x-section', 'x-step'].map((key) => countOf(sheet, key))).toEqual([1, 1, 1, 1]);
    }
    expect(countOf(duplicateStep(SHEET, { section: 0, step: 0 }), 'x-step')).toBe(2);
  });

  it('change nothing about what is practised', () => {
    const steps = expandSheet(parseSheet(serializeSheet(SHEET)), { library: new Map([['tree', EXTENDED]]) });
    expect(steps.map((step) => [step.pose.id, step.section])).toEqual([['tree', 'A'], ['tree', 'A']]);
  });
});
