import { describe, expect, test } from 'vitest';
import {
  bodyPieces,
  completePose,
  HEAD_RADII,
  lowestHeight,
  moveSkeleton,
  parsePose,
  type PoseSpecInput,
  type Skeleton,
  solvePose,
  type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { settlePose, settleSkeleton } from './index.js';

const solve = (figure: PoseSpecInput['figure'] = {}): Skeleton =>
  solvePose(completePose({ asanakit: 3, kind: 'pose', id: 'test', name: 'Test', figure }));

/** The lowest point of the body itself, not of its centrelines. */
const lowestPoint = (skeleton: Skeleton): number =>
  Math.min(...bodyPieces(skeleton).map(({ ellipsoids }) => lowestHeight(ellipsoids)));

/** Bone centrelines rest at most the depth of the trunk above the floor. */
const REST_TOLERANCE = 0.05;

describe('settleSkeleton', () => {
  test('is deterministic: two settles of the same pose are identical', async () => {
    const skeleton = solve({ joints: { spine: 20, upperArmL: { abduct: 45 } } });
    const a = await settleSkeleton(skeleton);
    const b = await settleSkeleton(skeleton);
    expect(a.landmarks).toEqual(b.landmarks);
    expect(a.bones).toEqual(b.bones);
  }, 30_000);

  test('leaves a balanced standing figure standing', async () => {
    const skeleton = solve();
    const settled = await settleSkeleton(skeleton);
    // Still upright: the head stays high, the feet stay low.
    expect(settled.landmarks.headTop[1]).toBeGreaterThan(0.85);
    expect(settled.bounds.minY).toBeGreaterThan(-0.01);
    expect(settled.bounds.minY).toBeLessThan(REST_TOLERANCE);
  }, 30_000);

  test('drops a floating figure onto the floor', async () => {
    // The root is the hip; the feet hang ~0.52 below it, so 0.8 floats them at ~0.28.
    const skeleton = solve({ root: { position: [0, 0.8, 0] }, grounded: false });
    const settled = await settleSkeleton(skeleton);
    expect(skeleton.bounds.minY).toBeGreaterThan(0.2);
    expect(settled.bounds.minY).toBeLessThan(REST_TOLERANCE);
    expect(settled.bounds.minY).toBeGreaterThan(-0.01);
  }, 30_000);

  test('rests a lying figure on its true support, not on a fake min-y shift', async () => {
    // A horizontal figure: pitch 90, arms at the sides. Its support is the
    // whole front of the body; every major landmark should end up near the
    // floor, not just the single lowest vertex.
    const skeleton = solve({ root: { position: [0, 0.2, 0], pitch: 90 }, grounded: false });
    const settled = await settleSkeleton(skeleton);
    expect(settled.landmarks.chest[1]).toBeLessThan(0.2);
    expect(settled.landmarks.kneeL[1]).toBeLessThan(0.15);
    expect(settled.bounds.minY).toBeGreaterThan(-0.01);
  }, 30_000);

  test('nothing starts inside the floor, so nothing is thrown up by it: a kneeling figure stays on its shins', async () => {
    // Its joints are on the floor, and the knees reach below it by their thickness.
    const kneeling = solve({ joints: { shinL: 90, shinR: 90, footL: -80, footR: -80 } });
    expect(lowestPoint(kneeling)).toBeLessThan(-0.02);
    const settled = await settleSkeleton(kneeling);
    const up = settled.landmarks.headTop[1] - settled.landmarks.hipCenter[1];
    expect(up).toBeCloseTo(kneeling.landmarks.headTop[1] - kneeling.landmarks.hipCenter[1], 2);
  }, 30_000);

  test('a figure on its back rests on its ribs, which are deeper than the head, and the head all but touches the floor', async () => {
    const settled = await settleSkeleton(solve({ root: { pitch: -90 } }));
    // Rapier lets resting shapes sink into each other by about a thousandth.
    const height = settled.landmarks.headCenter[1] - HEAD_RADII.front;
    expect(height).toBeGreaterThan(-0.002);
    expect(height).toBeLessThan(0.01);
    expect(Math.abs(lowestPoint(settled))).toBeLessThan(0.0025);
  }, 30_000);

  test('preserves the authored pose exactly: only position and orientation change', async () => {
    const skeleton = solve({ joints: { shinL: 60, upperArmR: { abduct: 90 } } });
    const settled = await settleSkeleton(skeleton);
    const span = (s: Skeleton, a: 'kneeL' | 'ankleL', b: 'kneeL' | 'ankleL' | 'wristR'): number =>
      Math.hypot(
        s.landmarks[a][0] - s.landmarks[b][0],
        s.landmarks[a][1] - s.landmarks[b][1],
        s.landmarks[a][2] - s.landmarks[b][2],
      );
    // Rigid transform: every inter-landmark distance survives (to Rapier's
    // f32 precision - the readback quaternion carries ~1e-7).
    expect(span(settled, 'kneeL', 'ankleL')).toBeCloseTo(span(skeleton, 'kneeL', 'ankleL'), 6);
    expect(span(settled, 'ankleL', 'wristR')).toBeCloseTo(span(skeleton, 'ankleL', 'wristR'), 6);
  }, 30_000);
});

describe('wherever a figure starts, it ends on the floor', () => {
  const lying = { pitch: 90 } as const;

  /** A skeleton can be anywhere, also farther away than a file can say. */
  const putAt = (position: Vec3, figure: PoseSpecInput['figure']): Skeleton => moveSkeleton(solve(figure), [0, 0, 0, 1], position);

  test.each([
    ['sunk to the hip', { position: [0, 0, 0] }],
    ['sunk to the head', { position: [0, -0.5, 0] }],
    ['far below', { position: [0, -2000, 0] }],
    ['far above', { position: [0, 2000, 0] }],
    ['far to the side', { position: [52, 0, -4000] }],
    ['lying, far away on every side', { position: [-900, -30, 70], ...lying }],
  ] as const)('%s', async (_, root) => {
    const { position, ...turn } = { pitch: 0, ...root };
    const settled = await settleSkeleton(putAt(position, { grounded: false, root: turn }));
    expect(Math.abs(lowestPoint(settled))).toBeLessThan(0.002);
  }, 30_000);

  test('as large and as far away as a file can say, a figure settles like one of usual size in the middle', async () => {
    const figure = { grounded: false, joints: { spine: 20 } };
    const here = await settleSkeleton(solve({ ...figure, root: { pitch: 30 } }));
    const there = await settleSkeleton(solve({ ...figure, root: { pitch: 30, scale: 10, position: [100, 100, -100] } }));
    const [x, y, z] = here.landmarks.headTop;
    [100 + 10 * x, 10 * y, 10 * z - 100].forEach((value, axis) => expect(there.landmarks.headTop[axis]).toBeCloseTo(value, 4));
  }, 30_000);

  test('it stays above the place it was put, and settles there as it does at the origin', async () => {
    const figure = { grounded: false, joints: { spine: 20 } };
    const here = await settleSkeleton(solve({ ...figure, root: { pitch: 30 } }));
    const there = await settleSkeleton(solve({ ...figure, root: { pitch: 30, position: [52, -3, 7] } }));
    const [x, y, z] = here.landmarks.headTop;
    [x + 52, y, z + 7].forEach((value, axis) => expect(there.landmarks.headTop[axis]).toBeCloseTo(value, 5));
  }, 30_000);

  test.each([0.0001, 0.01, 3, 10])('of any size: %d', async (scale) => {
    const [one, other] = await Promise.all([1, scale].map((size) => settleSkeleton(solve({ root: { ...lying, scale: size } }))));
    expect(Math.abs(lowestPoint(other as Skeleton)) / scale).toBeLessThan(0.002);
    expect((other as Skeleton).height / scale).toBeCloseTo((one as Skeleton).height, 5);
  }, 30_000);

  test('or it is refused: so far away that its numbers cannot tell its feet from its head', async () => {
    const lost = putAt([0, 1e17, 0], { grounded: false });
    await expect(settleSkeleton(lost)).rejects.toThrow('does not come to rest on the floor');
  }, 30_000);
});

/** A figure that leans forward from the ankles, so it cannot stay as it is solved. */
const LEANING = `asanakit: 3
kind: pose
id: leaning
name: Leaning
contact: [ toeL, toeR ]
figure:
  root: { pitch: 30 }
`;

test('settlePose solves a pose and settles the result', async () => {
  const pose = parsePose(LEANING);
  const settled = await settlePose(pose);
  expect(settled).toEqual(await settleSkeleton(solvePose(pose)));
  expect(settled.landmarks).not.toEqual(solvePose(pose).landmarks);
}, 30_000);
