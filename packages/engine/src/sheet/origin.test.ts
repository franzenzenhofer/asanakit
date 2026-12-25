import { expect, it } from 'vitest';
import { parseAuthoredSheet, parsePose, serializeSheet, type PoseSpec, type SheetSpecInput } from '../format/index.js';
import {
  addSection, addStep, bundleSheet, duplicateStep, keepMeaning, moveSection, moveStep, pinLibraryPoses, placePose, removeSection,
  removeStep, renameSection, replaceStep,
} from './index.js';

const trail = (id: string): string => `derivedFrom: [{ id: ${id}, name: N, hash: "sha256:${'0'.repeat(64)}", by: Ada }]`;
const treeAt = (angle: number): PoseSpec =>
  parsePose(`{ asanakit: 3, kind: pose, id: tree, name: Tree, figure: { joints: { shinL: ${angle} } }, ${trail('of-pose')} }`);

const SHEET = parseAuthoredSheet(`{ asanakit: 3, kind: sheet, id: s, name: S, ${trail('of-sheet')}, sections: [
  { name: A, steps: [{ pose: tree }, { pose: tree }], ${trail('of-a')} }, { name: B, steps: [], ${trail('of-b')} }, { name: C, steps: [] }] }`);

const own = new Map([['tree', treeAt(60)]]);
const other = new Map([['tree', treeAt(50)]]);
const FIRST = { section: 0, step: 0 };

/** The first parent of the sheet, of each section by its name, and of each pose it carries. */
const trailsOf = ({ derivedFrom, sections = [], poses = [] }: SheetSpecInput): unknown => ({
  sheet: derivedFrom?.[0]?.id,
  sections: Object.fromEntries(sections.map((section) => [section.name, section.derivedFrom?.[0]?.id])),
  poses: poses.map((pose) => pose.derivedFrom?.[0]?.id),
});

const SECTIONS = { A: 'of-a', B: 'of-b', C: undefined };

it.each<[string, SheetSpecInput, object, string[]]>([
  ['addSection', addSection(SHEET, 'D', 0), { ...SECTIONS, D: undefined }, []],
  ['renameSection', renameSection(SHEET, 0, 'Z'), { Z: 'of-a', B: 'of-b', C: undefined }, []],
  ['moveSection', moveSection(SHEET, 0, 2), SECTIONS, []],
  ['removeSection', removeSection(SHEET, 2), { A: 'of-a', B: 'of-b' }, []],
  ['addStep', addStep(SHEET, 0, { pose: 'tree' }), SECTIONS, []],
  ['replaceStep', replaceStep(SHEET, FIRST, { pose: 'oak' }), SECTIONS, []],
  ['duplicateStep', duplicateStep(SHEET, FIRST), SECTIONS, []],
  ['moveStep', moveStep(SHEET, FIRST, { section: 1, step: 0 }), SECTIONS, []],
  ['removeStep', removeStep(SHEET, FIRST), SECTIONS, []],
  ['bundleSheet', bundleSheet(SHEET, { own }), SECTIONS, ['of-pose']],
  ['pinLibraryPoses', pinLibraryPoses(SHEET, { own: other, library: own }), SECTIONS, ['of-pose']],
  ['keepMeaning', keepMeaning(SHEET, { own }, { own: other }), SECTIONS, ['of-pose']],
  ['placePose', placePose(SHEET, treeAt(40), { own }).sheet, SECTIONS, ['of-pose']],
])('%s keeps every origin trail', (_name, edited, sections, poses) => {
  const expected = { sheet: 'of-sheet', sections, poses };
  expect(trailsOf(edited)).toEqual(expected);
  expect(trailsOf(parseAuthoredSheet(serializeSheet(edited)))).toEqual(expected);
});
