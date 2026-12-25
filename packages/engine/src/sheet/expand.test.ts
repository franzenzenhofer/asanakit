import { describe, expect, test } from 'vitest';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import type { LandmarkId } from '../core/types.js';
import {
  parsePose, parseSequence, parseSheet, resolveFigure, sheetSchema, type PoseSpec,
} from '../format/index.js';
import { expandSequence, expandSheet, readSheet } from './index.js';

const pose = parsePose(
  [
    'asanakit: 3',
    'kind: pose',
    'id: lunge',
    'name: Lunge',
    'shows: left',
    'camera: side',
    'figure:',
    '  world:',
    '    thighL: { azimuth: 0, elevation: -55 }',
    '    thighR: { azimuth: 180, elevation: -55 }',
    '    shinL: { azimuth: 0, elevation: -90 }',
    '    shinR: { azimuth: 180, elevation: -55 }',
  ].join('\n'),
  'lunge.pose.yaml',
);

const sequence = parseSequence(
  [
    'asanakit: 3',
    'kind: sequence',
    'id: s',
    'name: S',
    'sections:',
    '  - name: Standing',
    '    steps:',
    '      - { pose: lunge, side: both }',
  ].join('\n'),
  's.seq.yaml',
);

const library = new Map([['lunge', pose]]);

const landmark = (index: number, id: LandmarkId): readonly [number, number, number] => {
  const steps = expandSequence(sequence, { library });
  const step = steps[index];
  if (step === undefined) throw new Error('missing step');
  return solveSkeleton(resolveFigure(step.pose.figure), DEFAULT_RIG).landmarks[id];
};

describe('expandSequence', () => {
  test('expands a "both sides" step into two steps', () => {
    const steps = expandSequence(sequence, { library });
    expect(steps).toHaveLength(2);
    expect(steps.map((s) => s.side)).toEqual(['right', 'left']);
  });

  test('the second side is the true mirror of the first, not a copy of it', () => {
    // On the right side the RIGHT knee is forward; on the other side the
    // roles swap, so the left knee of step two stands where the right knee of
    // step one stood - and nowhere near its own old spot.
    const kneeLFirst = landmark(0, 'kneeL');
    const kneeRFirst = landmark(0, 'kneeR');
    const kneeLSecond = landmark(1, 'kneeL');
    expect(kneeLSecond[2]).toBeCloseTo(kneeRFirst[2], 8);
    expect(kneeLSecond[2]).not.toBeCloseTo(kneeLFirst[2], 3);
  });

  test('an unknown pose is an error that names every step with one', () => {
    expect(() => expandSequence(sequence, { library: new Map() })).toThrow(
      'Sequence "s": 1 problem(s)\n  - Standing, step 1: unknown pose "lunge"',
    );
  });
});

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
`;

const poseNamed = (id: string, name: string, rest: string): PoseSpec =>
  parsePose(`asanakit: 3\nkind: pose\nid: ${id}\nname: ${name}\n${rest}\n`);

/** The two poses the sheet names: one the same on both sides, one not. */
const DOWNWARD_DOG = poseNamed('adho-mukha-svanasana', 'Downward-Facing Dog', 'figure: { joints: { spine: { flex: 40 } } }');
const TRIANGLE = poseNamed('utthita-trikonasana', 'Extended Triangle', 'shows: left\nfigure: { joints: { thighL: { abduct: 40 } } }');
const POSES = new Map([DOWNWARD_DOG, TRIANGLE].map((pose) => [pose.id, pose]));

describe('expandSheet', () => {
  test('expands side:both into the mirrored right side and the authored left one, keeping sections', () => {
    const sheet = parseSheet(MINIMAL);
    const steps = expandSheet(sheet, { library: POSES });

    expect(steps).toHaveLength(3);
    expect(steps.map((s) => s.side)).toEqual(['none', 'right', 'left']);
    expect(steps.map((s) => s.pose.shows)).toEqual([undefined, 'right', 'left']);
    expect(steps[2]?.pose).toBe(TRIANGLE);
    expect(steps.every((s) => s.section === 'Warmup')).toBe(true);
  });

  test('starts with the left side when the sheet says so', () => {
    const steps = expandSheet(parseSheet(`${MINIMAL}startSide: left\n`), { library: POSES });
    expect(steps.map((s) => s.side)).toEqual(['none', 'left', 'right']);
  });

  test('draws the poses the sheet carries', () => {
    const sheet = sheetSchema.parse({
      asanakit: 3,
      kind: 'sheet',
      id: 'inline-sheet',
      name: 'Inline',
      sections: [{ name: 'S', steps: [{ pose: 'my-custom' }] }],
      poses: [{ ...DOWNWARD_DOG, id: 'my-custom', name: 'My Custom' }],
    });

    const steps = expandSheet(sheet);
    expect(steps[0]?.pose.name).toBe('My Custom');
  });

  test('an unknown pose is an error that names every step with one', () => {
    const sheet = parseSheet(MINIMAL);
    expect(() => expandSheet(sheet)).toThrow([
      'Sheet "test-sheet": 2 problem(s)',
      '  - Warmup, step 1: unknown pose "adho-mukha-svanasana"',
      '  - Warmup, step 2: unknown pose "utthita-trikonasana"',
    ].join('\n'));
  });
});

describe('a side asked of a pose that does not say which side it shows', () => {
  const sideless = new Map(POSES).set(TRIANGLE.id, poseNamed(TRIANGLE.id, TRIANGLE.name, 'figure: { joints: { thighL: { abduct: 40 } } }'));
  const complaint = '"utthita-trikonasana" does not say which side it shows, so a step cannot ask for one; write "shows: left" or "shows: right" into the pose, or take "side" out of the step if the pose is the same on both sides';

  test('is an error with its path', () => {
    expect(() => expandSheet(parseSheet(MINIMAL), { library: sideless })).toThrow(
      `Sheet "test-sheet": 1 problem(s)\n  - sections.0.steps.1.side: ${complaint}`,
    );
  });

  test('is an error with its path and its line when the sheet is read from a text', () => {
    expect(() => readSheet(MINIMAL, 'week.sheet.yaml', { library: sideless })).toThrow(
      `week.sheet.yaml: 1 problem(s)\n  - sections.0.steps.1.side (line 11): ${complaint}`,
    );
    expect(readSheet(MINIMAL, 'week.sheet.yaml', { library: POSES })).toEqual(parseSheet(MINIMAL));
  });

  test('is no error when the step asks for none', () => {
    const sheet = parseSheet(MINIMAL.replace('side: both', 'side: none'));
    expect(expandSheet(sheet, { library: sideless }).map((s) => s.side)).toEqual(['none', 'none']);
  });
});
