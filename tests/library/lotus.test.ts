import { expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type LandmarkId, type PoseSpec, solvePose } from '@franzenzenhofer/asanakit-engine';
import { crossingOf } from '../../scripts/limb-order.js';

/** A foot of a Lotus lies at the other hip: no ankle of one is further from that hip joint. */
const AT_THE_HIP = 0.15;
/** Shins that cross have 0.3 and more, and those that only pass each other have less than 0.15. */
const CROSSED = 0.3;
/** Kneeling on crossed ankles brings the feet near the hips too. */
const NO_LOTUS = ['simhasana'];

const crossingOfLotus = (pose: PoseSpec): number | undefined => {
  const { bones, landmarks } = solvePose(pose);
  const between = (a: LandmarkId, b: LandmarkId): number =>
    Math.hypot(landmarks[a][0] - landmarks[b][0], landmarks[a][1] - landmarks[b][1], landmarks[a][2] - landmarks[b][2]);
  const crossing = crossingOf(bones.shinL, bones.shinR);
  const isLotus = between('ankleL', 'hipJointR') <= AT_THE_HIP && between('ankleR', 'hipJointL') <= AT_THE_HIP && Math.abs(crossing) >= CROSSED;
  return isLotus && !NO_LOTUS.includes(pose.id) ? crossing : undefined;
};

const lotuses = new Map([...bundledLibrary().poses.values()].flatMap((pose) => {
  const crossing = crossingOfLotus(pose);
  return crossing === undefined ? [] : [[pose.id, crossing] as const];
}));

/**
 * Right foot first, then the left shin over it: so the shins pass each other on the left, however the thighs are folded and whichever way the body is up.
 * Do not judge it by which shin is nearer to the front of the pelvis. With the thighs in line with the trunk that is the left one; with the thighs
 * folded down to the trunk, as in Embryo Pose in Headstand, one looks at the same Lotus from below, and the right one is nearer.
 */
test('every Lotus of the library is the same one, with the right foot folded first', () => {
  expect([...lotuses].filter(([, crossing]) => crossing < 0).map(([id]) => id)).toEqual([]);
});

test('the Lotus is found in every position of the body', () => {
  expect([...lotuses.keys()]).toEqual(expect.arrayContaining([
    'padmasana', 'urdhva-padmasana', 'urdhva-padmasana-in-sirsasana', 'pindasana', 'pindasana-in-sirsasana', 'parsva-urdhva-padmasana-in-sarvangasana',
    'uttana-padma-mayurasana', 'simhasana-ii', 'karandavasana', 'supta-vajrasana',
  ]));
});
