import { describe, expect, it } from 'vitest';
import {
  BONE_IDS,
  boneModeOf,
  counterpart,
  DEFAULT_RIG,
  dist3,
  dot3,
  LANDMARK_IDS,
  poseSchema,
  rotateVec3,
  setBoneMode,
  solvePose,
  type BoneId,
  type BoneMode,
  type PoseSpec,
  type PoseSpecInput,
  type Skeleton,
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

/** How far the worst landmark moved, and the worst bone turned about itself, whichever is more. */
const movement = (before: Skeleton, after: Skeleton): number =>
  Math.max(
    ...LANDMARK_IDS.map((id) => dist3(before.landmarks[id], after.landmarks[id])),
    ...BONE_IDS.flatMap((id) =>
      ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const).map((axis) =>
        dist3(rotateVec3(before.bones[id].orientation, axis), rotateVec3(after.bones[id].orientation, axis)),
      ),
    ),
  );

const problemsOf = (name: string, before: Skeleton, pose: PoseSpecInput): string[] => {
  const result = poseSchema.safeParse(pose);
  if (!result.success) return result.error.issues.map((issue) => `${name}: ${issue.message}`);
  const moved = movement(before, solvePose(result.data));
  return moved <= TOLERANCE ? [] : [`${name}: moved by ${moved}`];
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
  const rest = DEFAULT_RIG.bones.find((def) => def.id === bone)?.dir ?? [0, 0, 0];
  return Math.abs(dot3(rotateVec3(bones[bone].orientation, rest), rotateVec3(shin.orientation, [1, 0, 0]))) > REACH;
};

const thereAndBack = (pose: PoseSpec, bone: BoneId): string[] => {
  const mode = boneModeOf(pose, bone);
  const before = solvePose(pose);
  const there = setBoneMode(pose, bone, OTHER[mode]);
  const back = setBoneMode(there, bone, mode);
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
      expect(poseSchema.safeParse(setBoneMode(pose, bone, 'joint')).error).toBeUndefined();
    }
  });
});
