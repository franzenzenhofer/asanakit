import { describe, expect, test } from 'vitest';
import { completeSheet, parseAuthoredSheet, parsePose, parseSheet, type PoseSpec, type SheetSpec } from '../format/index.js';
import { solvePose } from '../solve.js';
import { expandSheet } from './index.js';

const LUNGE = parsePose(
  [
    'asanakit: 3',
    'kind: pose',
    'id: lunge',
    'name: Lunge',
    'shows: left',
    'camera: side',
    'figure:',
    '  aim:',
    '    thighL: { azimuth: 0, elevation: -55 }',
    '    thighR: { azimuth: 180, elevation: -55 }',
    '    shinL: { azimuth: 0, elevation: -90 }',
    '    shinR: { azimuth: 180, elevation: -55 }',
  ].join('\n'),
  'lunge.pose.yaml',
);

const MINIMAL = `
asanakit: 3
kind: sheet
id: test-sheet
name: Test Sheet
sections:
  - name: Warmup
    steps:
      - pose: adho-mukha-svanasana
      - pose: utthita-trikonasana
        side: both
        breath: exhale
        count: 5
poses: [{ id: adho-mukha-svanasana }, { id: utthita-trikonasana }]
`;

const sheetWith = (text: string, poses: readonly PoseSpec[]): SheetSpec => completeSheet({ ...parseAuthoredSheet(text), poses: [...poses] });

const poseNamed = (id: string, name: string, rest: string): PoseSpec =>
  parsePose(`asanakit: 3\nkind: pose\nid: ${id}\nname: ${name}\n${rest}\n`);

/** The two poses the sheet names: one the same on both sides, one not. */
const DOWNWARD_DOG = poseNamed('adho-mukha-svanasana', 'Downward-Facing Dog', 'figure: { joints: { spine: { flex: 40 } } }');
const TRIANGLE = poseNamed('utthita-trikonasana', 'Extended Triangle', 'shows: left\nfigure: { joints: { thighL: { abduct: 40 } } }');
const POSES = [DOWNWARD_DOG, TRIANGLE];

describe('expandSheet', () => {
  test('expands side:both into the mirrored right side and the authored left one, keeping sections', () => {
    const steps = expandSheet(sheetWith(MINIMAL, POSES));

    expect(steps).toHaveLength(3);
    expect(steps.map((s) => s.side)).toEqual(['none', 'right', 'left']);
    expect(steps.map((s) => s.pose.shows)).toEqual([undefined, 'right', 'left']);
    expect(steps[2]?.pose).toEqual(TRIANGLE);
    expect(steps.every((s) => s.section === 'Warmup')).toBe(true);
  });

  test('starts with the left side when the sheet says so', () => {
    const steps = expandSheet(sheetWith(`${MINIMAL}startSide: left\n`, POSES));
    expect(steps.map((s) => s.side)).toEqual(['none', 'left', 'right']);
  });

  test('the second side is the true mirror of the first, not a copy of it', () => {
    const text = 'asanakit: 3\nkind: sheet\nid: s\nname: S\nsections: [{ name: A, steps: [{ pose: lunge, side: both }] }]\nposes: [{ id: lunge }]\n';
    const [first, second] = expandSheet(sheetWith(text, [LUNGE])).map(({ pose }) => solvePose(pose).landmarks);
    // On the right side the right knee is forward. On the other side the roles swap, so the left knee of step two stands
    // where the right knee of step one stood, and nowhere near its own old spot.
    expect(second?.kneeL[2]).toBeCloseTo(first?.kneeR[2] ?? NaN, 8);
    expect(second?.kneeL[2]).not.toBeCloseTo(first?.kneeL[2] ?? NaN, 3);
  });

  test('a pose that is only named is an error that says every one of them once', () => {
    const twice = MINIMAL.replace('    steps:\n', '    steps:\n      - pose: adho-mukha-svanasana\n');
    expect(() => expandSheet(parseSheet(twice))).toThrow([
      'Sheet "test-sheet": 2 problem(s)',
      '  - poses.0: this sheet names "adho-mukha-svanasana" and does not carry it; put the poses in with resolveSheet first',
      '  - poses.1: this sheet names "utthita-trikonasana" and does not carry it; put the poses in with resolveSheet first',
    ].join('\n'));
  });
});

describe('a side asked of a pose that does not say which side it shows', () => {
  const sideless = [DOWNWARD_DOG, poseNamed(TRIANGLE.id, TRIANGLE.name, 'figure: { joints: { thighL: { abduct: 40 } } }')];
  const complaint = '"utthita-trikonasana" does not say which side it shows, so a step cannot ask for one; write "shows: left" or "shows: right" into the pose, or take "side" out of the step if the pose is the same on both sides';

  test('is an error with its path', () => {
    expect(() => expandSheet(sheetWith(MINIMAL, sideless))).toThrow(
      `Sheet "test-sheet": 1 problem(s)\n  - sections.0.steps.1.side: ${complaint}`,
    );
  });

  test('is no error when the step asks for none', () => {
    const sheet = sheetWith(MINIMAL.replace('side: both', 'side: none'), sideless);
    expect(expandSheet(sheet).map((s) => s.side)).toEqual(['none', 'none']);
  });
});
