/** A foot somebody stands on has its whole sole on the floor. Lint, balance and overlap all pass a figure that stands on the edge of it. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type PoseSpec, type Skeleton, solvePose } from '@franzenzenhofer/asanakit-engine';

const SIDES = ['L', 'R'] as const;
type Side = (typeof SIDES)[number];

/** With the heel on the floor too, an ankle is this low, in statures. Flat it is at 0.031. */
const ANKLE_OF_A_FLAT_FOOT = 0.06;

/** In degrees. Far apart or far in front, the feet of the library tip by up to 14: no ankle gives more. */
const MOST_TIP = 15;

/** Who stands on one foot has the whole weight on it. */
const MOST_TIP_ON_ONE_FOOT = 7;

/** It carries the body if its toes are in `contact` with the heel down, and if the shoulders are not what the body lies on with the legs over it. */
const standsOn = (pose: PoseSpec, { landmarks, scale }: Skeleton, side: Side): boolean => {
  const isOverhead = pose.contact.some((part) => part.startsWith('shoulder')) && landmarks[`hipJoint${side}`][1] > landmarks[`knee${side}`][1];
  return pose.contact.includes(`toe${side}`) && landmarks[`ankle${side}`][1] < ANKLE_OF_A_FLAT_FOOT * scale
    && landmarks[`knee${side}`][1] > landmarks[`ankle${side}`][1] + 0.1 * scale && !isOverhead;
};

/** How far the line across the sole is from level, in degrees. */
const tipOf = (skeleton: Skeleton, side: Side): number => {
  const [x, y, z, w] = skeleton.bones[`foot${side}`].orientation;
  return Math.abs(Math.asin(Math.max(-1, Math.min(1, 2 * (x * y + z * w)))) * 180 / Math.PI);
};

const isOnOneFoot = (pose: PoseSpec): boolean => pose.contact.length === 1 && (pose.contact[0] ?? '').startsWith('toe');

const tipped = (pose: PoseSpec): string[] => {
  const skeleton = solvePose(pose);
  const most = isOnOneFoot(pose) ? MOST_TIP_ON_ONE_FOOT : MOST_TIP;
  return SIDES.filter((side) => standsOn(pose, skeleton, side) && tipOf(skeleton, side) > most)
    .map((side) => `${pose.id}: foot${side} tips by ${tipOf(skeleton, side).toFixed(0)}`);
};

const { poses } = bundledLibrary();

describe('the sole of a foot that stands', () => {
  test('is flat on the floor in every asana', () => {
    expect([...poses.values()].flatMap(tipped)).toEqual([]);
  });

  test('is looked at in most of the asanas that stand', () => {
    const standing = [...poses.values()].filter((pose) => SIDES.some((side) => standsOn(pose, solvePose(pose), side)));
    expect(standing.length).toBeGreaterThan(40);
    expect(standing.map(({ id }) => id)).toEqual(expect.arrayContaining(['vrksasana', 'ardha-chandrasana', 'utthita-hasta-padangusthasana-b', 'virabhadrasana-b', 'malasana']));
  });

  test('is found when it is not: the Tree on the edge of its foot', () => {
    const tree = poses.get('vrksasana') as PoseSpec;
    const foot = tree.figure.aim.footL;
    expect(foot).toBeDefined();
    const onEdge = { ...tree, figure: { ...tree.figure, aim: { ...tree.figure.aim, footL: { azimuth: 0, elevation: -19, twist: -28 } } } };
    expect(tipped(onEdge)).toEqual(['vrksasana: footL tips by 28']);
  });
});
