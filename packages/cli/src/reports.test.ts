import { describe, expect, test } from 'vitest';
import { completePose, LANDMARK_IDS, type PoseSpec, type PoseSpecInput, solvePose } from '@franzenzenhofer/asanakit-engine';
import { formatReport, landmarksText, lintReport, listText, type Report } from './reports.js';

const poseWith = (id: string, joints: NonNullable<PoseSpecInput['figure']>['joints'] = {}): PoseSpec =>
  completePose({ asanakit: 4, kind: 'pose', id, name: id, figure: { joints } });

const reportOn = (path: string, text: string): Promise<Report> => formatReport(path, new TextEncoder().encode(text));

const NO_LIBRARY: ReadonlyMap<string, PoseSpec> = new Map();

const claiming = (id: string, claim: NonNullable<PoseSpecInput['expect']>[number]): PoseSpec =>
  completePose({ asanakit: 4, kind: 'pose', id, name: id, expect: [claim] });

describe('lint', () => {
  test('says ok for a sound pose, and counts', () => {
    expect(lintReport([poseWith('a'), poseWith('b')], NO_LIBRARY)).toEqual({ text: 'ok    a\nok    b\n\n2/2 poses sound\n', failed: false });
  });

  // A hip extends to 50 degrees; up to ten degrees more is a warning.
  test('a warning is said and counted, and fails nothing', () => {
    const { text, failed } = lintReport([poseWith('a'), poseWith('bent', { thighL: { extend: 55 }, thighR: { extend: 55 } })], NO_LIBRARY);
    expect(text).toMatch(/^ok {4}a\n(warn {2}bent: .+\n){2}\n2\/2 poses sound \(1 with warnings\)\n$/);
    expect(failed).toBe(false);
  });

  test('a pose with an error is impossible, whatever else it has, and fails', () => {
    const { text, failed } = lintReport([poseWith('both', { thighL: { extend: 55 }, shinR: -60 })], NO_LIBRARY);
    expect(text).toContain('warn  both: ');
    expect(text).toContain('FAIL  both: ');
    expect(text).toMatch(/\n0\/1 poses sound\n$/);
    expect(failed).toBe(true);
  });

  test('a claim that is false is an error', () => {
    const { text, failed } = lintReport([claiming('kneeling', { onFloor: 'kneeL' })], NO_LIBRARY);
    expect(text).toMatch(/^FAIL {2}kneeling: "expect\.0" is false, .+\n\n0\/1 poses sound\n$/);
    expect(failed).toBe(true);
  });

  test('a counterpose must be in the library or among the poses checked with it', () => {
    const bridge = { ...poseWith('bridge'), counterposes: ['a', 'b', 'gone'] };
    expect(lintReport([bridge, poseWith('a')], new Map([['b', poseWith('b')]]))).toEqual({
      text: 'FAIL  bridge: counterposes.2: no pose of the library in use has the id "gone"\nok    a\n\n1/2 poses sound\n',
      failed: true,
    });
  });
});

describe('validate', () => {
  test('names the kind and the id of a good file', async () => {
    expect(await reportOn('a.yaml', 'asanakit: 4\nkind: pose\nid: tree\nname: Tree\n')).toEqual({ text: 'ok    a.yaml  (pose tree)\n', failed: false });
  });

  test('tells every problem of a wrong one', async () => {
    const { text, failed } = await reportOn('a.yaml', 'asanakit: 4\nkind: pose\n');
    expect(text).toMatch(/^FAIL {2}a\.yaml: 2 problem\(s\)\n {2}- id .+\n {2}- name .+\n$/);
    expect(failed).toBe(true);
  });
});

test('validate says where a file is not UTF-8, and changes no name', async () => {
  const bytes = Buffer.from('asanakit: 4\nkind: pose\nid: probe\nname: "A\xffB"\n', 'latin1');
  expect(await formatReport('a.yaml', bytes)).toEqual({
    text: 'FAIL  a.yaml: 1 problem(s)\n  - line 4, column 9: this character is not UTF-8; save the file again as UTF-8\n', failed: true,
  });
});

describe('validate of a file with several documents', () => {
  const [tree, palm] = ['tree', 'palm'].map((id) => `asanakit: 4\nkind: pose\nid: ${id}\nname: ${id}\n`);
  const training = (items: string): string => `asanakit: 4\nkind: collection\nid: training\nname: Training\nitems: [${items}]\n`;
  const item = (id: string): string => `{ kind: pose, id: ${id} }`;

  test.each([
    ['documents without a list', `${tree}---\n${palm}`, '2 documents'],
    ['a collection with its documents', `${training(`${item('tree')}, ${item('palm')}`)}---\n${tree}---\n${palm}`, 'collection training with 2 documents'],
    ['a collection with one', `${training(item('tree'))}---\n${tree}`, 'collection training with 1 document'],
    ['an empty backup', 'asanakit: 4\nkind: backup\ndate: 2026-12-25\nitems: []\n', 'backup with 0 documents'],
  ])('says what is in it: %s', async (_what, text, contents) => {
    expect(await reportOn('a.asanakit.yaml', text)).toEqual({ text: `ok    a.asanakit.yaml  (${contents})\n`, failed: false });
  });

  test('tells every problem with its document and its line in the file', async () => {
    expect(await reportOn('a.asanakit.yaml', `${training(item('oak'))}---\n${tree}breath: hodl\n---\n${palm}`)).toEqual({
      text: `FAIL  a.asanakit.yaml: 3 problem(s)
  - document 1, items.0 (line 5): the pose "oak" is not in this file
  - document 2, breath (line 11): there is no "hodl" here; did you mean "hold"? Allowed: inhale, exhale, hold, free
  - document 3, id (line 15): the pose "palm" is not in the list "items" at the start of the file
`,
      failed: true,
    });
  });
});

test('list has a line for each pose, with its Sanskrit name if it has one, and then the sheets', () => {
  const poses = [
    { id: 'tree', name: 'Tree', sanskrit: 'Vṛkṣāsana', translation: undefined, aliases: [], family: undefined, difficulty: undefined, tags: [] },
    { id: 'plain', name: 'Plain', sanskrit: undefined, translation: undefined, aliases: [], family: undefined, difficulty: undefined, tags: [] },
  ];
  expect(listText({ poses, sheets: [{ id: 'flow', name: 'Flow', steps: 3 }] })).toBe(
    `${'tree'.padEnd(30)} Tree  Vṛkṣāsana\n${'plain'.padEnd(30)} Plain\n\nsheet: flow - Flow (3 steps)\n`,
  );
});

describe('landmarks', () => {
  const lines = landmarksText(solvePose(poseWith('standing'))).split('\n');

  test('a line for every landmark, in the order of the format, under the directions of the axes', () => {
    expect(lines[0]).toBe('landmark      left      up forward');
    expect(lines.slice(1, -1).map((line) => line.split(' ')[0])).toEqual([...LANDMARK_IDS]);
    expect(lines.at(-1)).toBe('');
  });

  test('the numbers stand in columns, and a zero has no sign', () => {
    expect(lines).toContain('shoulderR   -0.100   0.791   0.000');
    // The joint of the hip is at 0.0615, right between two numbers of three digits.
    expect(lines.find((line) => line.startsWith('toeL'))).toMatch(/^toeL {9}0\.06[12] {3}0\.000 {3}0\.085$/);
    expect(lines.join('\n')).not.toContain('-0.000');
  });
});
