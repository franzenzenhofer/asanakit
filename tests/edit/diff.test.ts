import { describe, expect, test } from 'vitest';
import {
  BONE_IDS, boneModeOf, bundledLibrary, completePose, counterpart, diffPoses, jointName, mirrorPose, reduce,
  type JointDifference, type PoseDifference, type PoseSpec, type PoseSpecInput,
} from '@franzenzenhofer/asanakit';

const { poses } = bundledLibrary();
const POSES = [...poses.values()];

const inJoints = (pose: PoseSpecInput): PoseSpecInput =>
  BONE_IDS.reduce((edited, bone) => reduce(edited, { type: 'set-bone-mode', bone, mode: 'joint' }), pose);

const inAim = (pose: PoseSpecInput): PoseSpecInput =>
  BONE_IDS.reduce((edited, bone) => reduce(edited, { type: 'set-bone-mode', bone, mode: 'aim' }), pose);

const jointsOf = (differences: readonly PoseDifference[]): JointDifference[] => differences.filter((entry) => entry.type === 'joint');

/** On the trunk, leaning and turning count to the left; a limb counts from its own side. */
const mirrored = ({ bone, channel, before, after }: JointDifference): Omit<JointDifference, 'type'> => {
  const other = counterpart(bone);
  if (other !== null) return { bone: other, channel, before, after };
  return channel === 'flex' ? { bone, channel, before, after } : { bone, channel, before: -before, after: -after };
};

/** Hundredths of a degree, with one name for half a turn to the left and to the right. */
const inOneTurn = (angle: number): number => {
  const hundredths = Math.round(angle * 100) % 36_000;
  if (hundredths > 18_000) return hundredths - 36_000;
  return hundredths <= -18_000 ? hundredths + 36_000 : hundredths + 0;
};

const inOrder = (entries: readonly Omit<JointDifference, 'type'>[]): string[] =>
  entries.map(({ bone, channel, before, after }) => `${bone} ${channel} ${inOneTurn(before)} ${inOneTurn(after)}`).sort();

describe('the differences of bundled poses', () => {
  test('there are none between a pose and itself', () => {
    for (const pose of POSES) expect(diffPoses(pose, pose), pose.id).toEqual([]);
  });

  test('there are none when the same position is written in joints or in aim', () => {
    expect(POSES.some((pose) => BONE_IDS.some((bone) => boneModeOf(pose, bone) === 'aim'))).toBe(true);
    for (const pose of POSES) {
      const [joints, aim] = [completePose(inJoints(pose)), completePose(inAim(pose))];
      expect([diffPoses(pose, joints), diffPoses(joints, aim), diffPoses(aim, pose)], pose.id).toEqual([[], [], []]);
    }
  });

  test('Warrior II with a straighter front knee differs in that knee only', () => {
    const warrior = poses.get('virabhadrasana-b') as PoseSpec;
    // The foot goes along with the shin only when it is given by its joint: a foot in `aim` keeps its direction.
    const straighter = completePose(reduce(inJoints(warrior), { type: 'set-joint', bone: 'shinR', channel: 'flex', value: 48 }));
    const differences = diffPoses(warrior, straighter);
    expect(differences).toMatchObject([{ type: 'joint', bone: 'shinR', channel: 'flex', after: 48 }]);
    const [knee] = jointsOf(differences) as [JointDifference];
    expect(knee.before).toBeCloseTo(90, 0);
    expect(jointName(knee.bone, knee.channel)).toBe('right knee');
  });

  test('two mirrored poses have the mirrored differences', () => {
    POSES.forEach((pose, index) => {
      const next = POSES[(index + 1) % POSES.length] as PoseSpec;
      const differences = jointsOf(diffPoses(pose, next));
      const other = jointsOf(diffPoses(mirrorPose(pose), mirrorPose(next)));
      expect(inOrder(other), `${pose.id} and ${next.id}`).toEqual(inOrder(differences.map(mirrored)));
    });
  });
});
