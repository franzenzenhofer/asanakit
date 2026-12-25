import { describe, expect, it } from 'vitest';
import {
  BONE_IDS,
  boneModeOf,
  counterpart,
  completePose,
  LANDMARK_IDS,
  reduce,
  solvePose,
  type BoneId,
  type BoneMode,
  type PoseSpec,
  type PoseSpecInput,
  type Skeleton,
  type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

/** In statures: about two thousandths of a millimetre on a person. */
const TOLERANCE = 1e-6;

const { poses } = bundledLibrary();
const authored = [...poses.values()];
const mirrored = authored.map(
  (pose): PoseSpec => ({ ...pose, figure: { ...pose.figure, mirror: !pose.figure.mirror } }),
);

const OTHER: Record<BoneMode, BoneMode> = { joint: 'world', world: 'joint' };

const distance = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The three axes of a bone in the world: the columns of the matrix that its orientation stands for. */
const axesOf = ({ orientation: [x, y, z, w] }: Skeleton['bones'][BoneId]): readonly [Vec3, Vec3, Vec3] => [
  [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
  [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
  [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
];

const inMode = (pose: PoseSpecInput, bone: BoneId, mode: BoneMode): PoseSpecInput =>
  reduce(pose, { type: 'set-bone-mode', bone, mode });

/** How far the worst landmark moved, and the worst bone turned about itself, whichever is more. */
const movement = (before: Skeleton, after: Skeleton): number =>
  Math.max(
    ...LANDMARK_IDS.map((id) => distance(before.landmarks[id], after.landmarks[id])),
    ...BONE_IDS.flatMap((id) => {
      const turned = axesOf(after.bones[id]);
      return axesOf(before.bones[id]).map((axis, i) => distance(axis, turned[i] as Vec3));
    }),
  );

const problemsOf = (name: string, before: Skeleton, pose: PoseSpecInput): string[] => {
  try {
    const moved = movement(before, solvePose(completePose(pose)));
    return moved <= TOLERANCE ? [] : [`${name}: moved by ${moved}`];
  } catch (error) {
    return [`${name}: ${String(error)}`];
  }
};

/**
 * A foot rests 20 degrees below the horizontal and turns about the length of the shin
 * and about the ankle's own axis. Neither can point it further to the side than the
 * cosine of those 20 degrees, so for a foot aimed beyond that no joint angles exist.
 * Two warriors aim a foot at exactly that limit; the tolerance keeps them on this side.
 */
const REACH = Math.cos((20 * Math.PI) / 180) + TOLERANCE;

const footBeyondReach = (pose: PoseSpec, bone: BoneId): boolean => {
  if (bone !== 'footL' && bone !== 'footR') return false;
  // A mirrored figure is drawn with the other foot, exactly as far to the side.
  const { bones } = solvePose({ ...pose, figure: { ...pose.figure, mirror: false } });
  const shin = bones[bone === 'footL' ? 'shinL' : 'shinR'];
  const { start, end, length } = bones[bone];
  const [across] = axesOf(shin);
  const sideways = across.reduce((sum, value, i) => sum + (value * ((end[i] ?? 0) - (start[i] ?? 0))) / length, 0);
  return Math.abs(sideways) > REACH;
};

const thereAndBack = (pose: PoseSpec, bone: BoneId): string[] => {
  const mode = boneModeOf(pose, bone);
  const before = solvePose(pose);
  const there = inMode(pose, bone, OTHER[mode]);
  const back = inMode(there, bone, mode);
  expect([boneModeOf(there, bone), boneModeOf(back, bone)]).toEqual([OTHER[mode], mode]);
  return [
    ...problemsOf(`${pose.id} ${bone} to ${OTHER[mode]}`, before, there),
    ...problemsOf(`${pose.id} ${bone} back to ${mode}`, before, back),
  ];
};

interface Case {
  readonly pose: PoseSpec;
  readonly bone: BoneId;
}

const casesIn = (list: readonly PoseSpec[], mode: BoneMode): Case[] =>
  list.flatMap((pose) => BONE_IDS.filter((bone) => boneModeOf(pose, bone) === mode).map((bone) => ({ pose, bone })));

/**
 * `mirror` reflects the direction of a trunk bone but not its joint angles (E4-07), so in
 * a mirrored figure only the limbs look the same in both forms.
 */
const isLimb = ({ bone }: Case): boolean => counterpart(bone) !== null;

describe.each([
  { name: 'as authored', list: authored, comparable: () => true },
  { name: 'mirrored', list: mirrored, comparable: isLimb },
])('saying a bone the other way in every bundled pose, $name', ({ list, comparable }) => {
  it('a joint becomes a direction and a joint again, and nothing moves', () => {
    const cases = casesIn(list, 'joint');
    expect(cases.length).toBeGreaterThan(0);
    expect(cases.flatMap(({ pose, bone }) => thereAndBack(pose, bone))).toEqual([]);
  });

  it('a direction becomes a joint and a direction again, and nothing moves', () => {
    const cases = casesIn(list, 'world').filter((c) => comparable(c) && !footBeyondReach(c.pose, c.bone));
    expect(cases.length).toBeGreaterThan(0);
    expect(cases.flatMap(({ pose, bone }) => thereAndBack(pose, bone))).toEqual([]);
  });

  it('only four feet are aimed where no joint angles lead, and they get valid ones', () => {
    const beyond = casesIn(list, 'world').filter(({ pose, bone }) => footBeyondReach(pose, bone));
    expect(beyond.map(({ pose, bone }) => `${pose.id} ${bone}`)).toEqual([
      'utthita-parsvakonasana footL',
      'ardha-chandrasana footL',
      'skandasana footL',
      'skandasana footR',
    ]);
    for (const { pose, bone } of beyond) {
      expect(() => completePose(inMode(pose, bone, 'joint'))).not.toThrow();
    }
  });
});
