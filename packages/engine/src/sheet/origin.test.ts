import { expect, it } from 'vitest';
import { parseAuthoredSheet, parsePose, serializeSheet, type PoseSpec, type SheetSpecInput } from '../format/index.js';
import {
  addSection, addStep, duplicateStep, moveSection, moveStep, placePose, removeSection, removeStep, renameSection, replaceStep,
} from './index.js';

const trail = (id: string): string => `derivedFrom: [{ id: ${id}, name: N, hash: "sha256:${'0'.repeat(64)}", by: Ada }]`;
const treeAt = (angle: number): PoseSpec =>
  parsePose(`{ asanakit: 3, kind: pose, id: tree, name: Tree, figure: { joints: { shinL: ${angle} } }, ${trail('of-pose')} }`);

const SHEET = parseAuthoredSheet(`{ asanakit: 3, kind: sheet, id: s, name: S, ${trail('of-sheet')}, sections: [
  { name: A, steps: [{ pose: tree }, { pose: tree }], ${trail('of-a')} }, { name: B, steps: [], ${trail('of-b')} }, { name: C, steps: [] }],
  poses: [{ id: tree, name: Tree, ${trail('of-pose')} }] }`);

const FIRST = { section: 0, step: 0 };

/** The first parent of the sheet, of each section by its name, and of each pose it carries. */
const trailsOf = ({ derivedFrom, sections = [], poses = [] }: SheetSpecInput): unknown => ({
  sheet: derivedFrom?.[0]?.id,
  sections: Object.fromEntries(sections.map((section) => [section.name, section.derivedFrom?.[0]?.id])),
  poses: poses.map((pose) => ('derivedFrom' in pose ? pose.derivedFrom?.[0]?.id : undefined)),
});

const SECTIONS = { A: 'of-a', B: 'of-b', C: undefined };

it.each<[string, SheetSpecInput, object, string[]]>([
  ['addSection', addSection(SHEET, 'D', 0), { ...SECTIONS, D: undefined }, ['of-pose']],
  ['renameSection', renameSection(SHEET, 0, 'Z'), { Z: 'of-a', B: 'of-b', C: undefined }, ['of-pose']],
  ['moveSection', moveSection(SHEET, 0, 2), SECTIONS, ['of-pose']],
  ['removeSection', removeSection(SHEET, 2), { A: 'of-a', B: 'of-b' }, ['of-pose']],
  ['addStep', addStep(SHEET, 0, { pose: 'tree' }), SECTIONS, ['of-pose']],
  ['replaceStep', replaceStep(SHEET, FIRST, { pose: 'tree', count: 5 }), SECTIONS, ['of-pose']],
  ['duplicateStep', duplicateStep(SHEET, FIRST), SECTIONS, ['of-pose']],
  ['moveStep', moveStep(SHEET, FIRST, { section: 1, step: 0 }), SECTIONS, ['of-pose']],
  ['removeStep', removeStep(SHEET, FIRST), SECTIONS, ['of-pose']],
  ['placePose', placePose(SHEET, treeAt(40)).sheet, SECTIONS, ['of-pose', 'of-pose']],
])('%s keeps every origin trail', (_name, edited, sections, poses) => {
  const expected = { sheet: 'of-sheet', sections, poses };
  expect(trailsOf(edited)).toEqual(expected);
  expect(trailsOf(parseAuthoredSheet(serializeSheet(edited)))).toEqual(expected);
});
