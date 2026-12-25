import { describe, expect, test } from 'vitest';
import {
  changesOf,
  describeChanges,
  formatSkeletons,
  mergeSkeletons,
  solveSkeletons,
  type Skeletons,
} from '../../scripts/golden-skeletons.js';
import { parsePose } from '@franzenzenhofer/asanakit-engine';

const POSE = parsePose(
  'asanakit: 3\nkind: pose\nid: test-pose\nname: Test\nfigure:\n  joints:\n    thighL: 90\n',
  'test-pose.pose.yaml',
);
const SOLVED = solveSkeletons([POSE]);
const STORED = mergeSkeletons({}, SOLVED);

/** One skeleton with one landmark: enough to say what a coordinate does. */
const kneeAt = (x: number, y = 0, z = 0): Skeletons => ({ 'test-pose/authored': { kneeL: [x, y, z] } });

/** A coordinate exactly between two stored values, and what another machine's last bit makes of it. */
const EDGE = 0.1234565;
const LAST_BIT = 2 ** -52;

describe('golden skeletons', () => {
  test('a pose is solved as authored and mirrored', () => {
    expect(Object.keys(SOLVED)).toEqual(['test-pose/authored', 'test-pose/mirrored']);
    const kneeL = SOLVED['test-pose/authored']?.['kneeL'];
    const kneeR = SOLVED['test-pose/mirrored']?.['kneeR'];
    expect(kneeR?.[0]).toBeCloseTo(-(kneeL?.[0] ?? NaN), 12);
    expect(kneeR?.[2]).toBeCloseTo(kneeL?.[2] ?? NaN, 12);
  });

  test('the stored file reads back equal to the solve it came from', () => {
    const readBack = JSON.parse(formatSkeletons(STORED)) as Skeletons;
    expect(changesOf(readBack, SOLVED)).toEqual([]);
  });

  test('the file has sorted keys and one line per landmark, whatever the input order', () => {
    const file = formatSkeletons({ b: { toeL: [1, 2, 3], ankleL: [0.5, 0, 0] }, a: { toeL: [0, 0, 0] } });
    expect(file).toBe(
      '{\n "a": {\n  "toeL": [0,0,0]\n },\n "b": {\n  "ankleL": [0.5,0,0],\n  "toeL": [1,2,3]\n }\n}\n',
    );
  });

  test('a coordinate on a rounding edge neither fails the comparison nor rewrites the file', () => {
    const below = kneeAt(EDGE - LAST_BIT);
    const above = kneeAt(EDGE + LAST_BIT);
    const writtenBelow = mergeSkeletons({}, below);
    const writtenAbove = mergeSkeletons({}, above);
    expect(formatSkeletons(writtenBelow)).not.toBe(formatSkeletons(writtenAbove));
    expect(changesOf(writtenBelow, above)).toEqual([]);
    expect(changesOf(writtenAbove, below)).toEqual([]);
    expect(formatSkeletons(mergeSkeletons(writtenBelow, above))).toBe(formatSkeletons(writtenBelow));
    expect(formatSkeletons(mergeSkeletons(writtenAbove, below))).toBe(formatSkeletons(writtenAbove));
  });

  test('negative zero is stored as zero', () => {
    const file = formatSkeletons(mergeSkeletons({}, kneeAt(-0, -1e-17, 1e-17)));
    expect(file).toContain('"kneeL": [0,0,0]');
    expect(changesOf(JSON.parse(file) as Skeletons, kneeAt(0, 1e-17, -0))).toEqual([]);
  });

  test('a moved landmark is named with its pose and its distance', () => {
    const message = describeChanges(changesOf(kneeAt(0.1), kneeAt(0.1, 0.03, 0.04)));
    expect(message).toContain('test-pose/authored: 1 of 1 landmarks moved, farthest kneeL by 0.050000');
  });

  test('a move just above the last stored digit is seen', () => {
    expect(changesOf(kneeAt(0.1), kneeAt(0.100002))).toHaveLength(1);
  });

  test('an update rewrites the moved landmark and drops what is gone', () => {
    const stored = { ...kneeAt(0.1), 'gone/authored': { kneeL: [0, 0, 0] } } satisfies Skeletons;
    expect(mergeSkeletons(stored, kneeAt(0.2))).toEqual(kneeAt(0.2));
  });

  test('an added pose and a removed pose are both named', () => {
    const added = describeChanges(changesOf({}, SOLVED));
    expect(added).toContain('test-pose/authored: not in the stored file');
    expect(added).toContain('test-pose/mirrored: not in the stored file');
    const removed = describeChanges(changesOf(STORED, {}));
    expect(removed).toContain('test-pose/mirrored: stored, but the pose is gone');
  });

  test('an added landmark and a removed landmark are both named', () => {
    const shin = { 'test-pose/authored': { shin: [0, 0, 0] } } satisfies Skeletons;
    const message = describeChanges(changesOf(kneeAt(0), shin));
    expect(message).toContain('test-pose/authored: landmark kneeL is gone, landmark shin is not in the stored file');
  });

  test('a move is still reported next to a missing landmark', () => {
    const stored = { 'test-pose/authored': { kneeL: [0, 0, 0], toeL: [0, 0, 0] } } satisfies Skeletons;
    const message = describeChanges(changesOf(stored, kneeAt(0.5)));
    expect(message).toContain('landmark toeL is gone, 1 of 1 landmarks moved, farthest kneeL by 0.500000');
  });

  test('many changes stay a short list, farthest first, with the total', () => {
    const at = (x: number): Skeletons =>
      Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`pose-${i}`, { kneeL: [i * x, 0, 0] as const }]));
    const lines = describeChanges(changesOf(at(0), at(0.01))).split('\n');
    expect(lines[0]).toContain('49 golden skeletons changed');
    expect(lines[1]).toContain('pose-49: ');
    expect(lines.length).toBeLessThan(25);
    expect(lines.join('\n')).toContain('and 29 more');
  });

  test('a coordinate that is not a number stops at once and names its landmark', () => {
    const broken = { ...POSE, figure: { ...POSE.figure, root: { ...POSE.figure.root, scale: NaN } } };
    expect(() => solveSkeletons([broken])).toThrow(/test-pose\/authored: landmark \w+ is not finite/);
  });
});
