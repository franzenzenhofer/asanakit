import { describe, expect, test } from 'vitest';
import { completePose, type PoseSpec, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { formatReport, lintReport, listText } from './reports.js';

const poseWith = (id: string, joints: NonNullable<PoseSpecInput['figure']>['joints'] = {}): PoseSpec =>
  completePose({ asanakit: 3, kind: 'pose', id, name: id, figure: { joints } });

describe('lint', () => {
  test('says ok for a sound pose, and counts', () => {
    expect(lintReport([poseWith('a'), poseWith('b')])).toEqual({ text: 'ok    a\nok    b\n\n2/2 poses sound\n', failed: false });
  });

  // A hip extends to 50 degrees; up to ten degrees more is a warning.
  test('a warning is said and counted, and fails nothing', () => {
    const { text, failed } = lintReport([poseWith('a'), poseWith('bent', { thighL: { extend: 55 }, thighR: { extend: 55 } })]);
    expect(text).toMatch(/^ok {4}a\n(warn {2}bent: .+\n){2}\n2\/2 poses sound \(1 with warnings\)\n$/);
    expect(failed).toBe(false);
  });

  test('a pose with an error is impossible, whatever else it has, and fails', () => {
    const { text, failed } = lintReport([poseWith('both', { thighL: { extend: 55 }, shinR: -60 })]);
    expect(text).toContain('warn  both: ');
    expect(text).toContain('FAIL  both: ');
    expect(text).toMatch(/\n0\/1 poses sound\n$/);
    expect(failed).toBe(true);
  });
});

describe('validate', () => {
  test('names the kind and the id of a good file', () => {
    expect(formatReport('a.yaml', 'asanakit: 3\nkind: pose\nid: tree\nname: Tree\n')).toEqual({ text: 'ok    a.yaml  (pose tree)\n', failed: false });
  });

  test('tells every problem of a wrong one', () => {
    const { text, failed } = formatReport('a.yaml', 'asanakit: 3\nkind: pose\n');
    expect(text).toMatch(/^FAIL {2}a\.yaml: 2 problem\(s\)\n {2}- id .+\n {2}- name .+\n$/);
    expect(failed).toBe(true);
  });
});

test('list has a line for each pose, with its Sanskrit name if it has one, and then the sequences', () => {
  const poses = [
    { id: 'tree', name: 'Tree', sanskrit: 'Vṛkṣāsana', translation: undefined, aliases: [], family: undefined, difficulty: undefined, tags: [] },
    { id: 'plain', name: 'Plain', sanskrit: undefined, translation: undefined, aliases: [], family: undefined, difficulty: undefined, tags: [] },
  ];
  expect(listText({ poses, sequences: [{ id: 'flow', name: 'Flow', steps: 3 }] })).toBe(
    `${'tree'.padEnd(30)} Tree  Vṛkṣāsana\n${'plain'.padEnd(30)} Plain\n\nsequence: flow - Flow (3 steps)\n`,
  );
});
