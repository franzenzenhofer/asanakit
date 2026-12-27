/** Hands that go straight up or down, and down to the floor again from a block. */
import { isSymmetric } from '../anatomy/symmetry.js';
import type { Vec3 } from '../core/vec3.js';
import { completePose, type PoseSpecInput } from '../format/index.js';
import { figureOf } from './bone.js';
import { dragLandmark } from './drag.js';
import { issuesOf, raisedIn } from './fix.js';
import { bendOf, twoBonesOf, type Limb } from './limb.js';
import { postureOf, type Posture } from './posture.js';
import { reachContact } from './reach-contact.js';
import { limbOf } from './read-limb.js';
import { easyReach } from './two-bone-ik.js';

export const HANDS = ['handTipL', 'handTipR'] as const;

export type Hand = (typeof HANDS)[number];

const ROOTS = { handTipL: 'upperArmL', handTipR: 'upperArmR' } as const;

/** The pose with these hands at these places. In a figure alike on both sides one takes the other along. */
export const handsAt = (pose: PoseSpecInput, hands: readonly Hand[], placeOf: (posture: Posture, hand: Hand) => Vec3): PoseSpecInput => {
  const posture = postureOf(pose);
  const bothSides = isSymmetric(completePose(pose));
  return (bothSides ? hands.slice(0, 1) : hands).reduce(
    (next, hand) => dragLandmark(next, hand, placeOf(posture, hand), { bothSides, maxTurn: 180 }), pose);
};

/** The place below the hand, at the height of the floor. */
const under = (floor: number) => ({ skeleton: { landmarks } }: Posture, hand: Hand): Vec3 => [landmarks[hand][0], floor, landmarks[hand][2]];

/** Bent by no more than this, in degrees, an arm that bears the body is meant to be straight. */
const NEARLY_STRAIGHT = 12;

/** How much higher its shoulder has to be for this arm to be straight where its hand is. */
const missingHeight = (limb: Limb, [x, y, z]: Vec3): number => {
  const beside = Math.hypot(x - limb.start[0], z - limb.start[2]);
  return Math.sqrt(Math.max(0, easyReach(twoBonesOf(limb, 'tip')) ** 2 - beside ** 2)) - (limb.start[1] - y);
};

/** The figure held in the room, so much higher than it stands. */
const heldHigher = (pose: PoseSpecInput, { skeleton: { landmarks: { hipCenter: [x, y, z] } } }: Posture, by: number): PoseSpecInput => {
  const { root, ...figure } = figureOf(pose);
  return { ...pose, figure: { ...figure, grounded: false, root: { ...root, position: [x, y + by, z] } } };
};

/**
 * The pose with these hands below where they are, on the floor. Arms that bear the body straight, as in a plank, hold it a little higher
 * than the feet alone do, and it sank by that when the hands left the floor. No pull lifts a body, so it is held up until the arms are straight.
 */
const lowered = (pose: PoseSpecInput, hands: readonly Hand[]): PoseSpecInput => {
  const standing = postureOf(pose);
  const floor = under(standing.skeleton.bounds.minY);
  const down = handsAt(pose, hands, floor);
  const posture = postureOf(down);
  const arms = hands.map((hand) => ({ limb: limbOf(posture, ROOTS[hand]), at: posture.skeleton.landmarks[hand] }));
  const missing = Math.min(...arms.map(({ limb, at }) => missingHeight(limb, at)));
  if (missing <= 0 || arms.some(({ limb }) => bendOf(limb) > NEARLY_STRAIGHT)) return down;
  const { figure } = handsAt(heldHigher(pose, standing, missing), hands, floor);
  const { grounded, root } = figureOf(pose);
  return { ...pose, figure: { ...figure, grounded, root } };
};

/** The pose with these hands on the floor and called floor contacts. One that does not get there without another fault stays where it is. */
export const handsDown = (pose: PoseSpecInput, hands: readonly Hand[]): PoseSpecInput => {
  const called = { ...pose, contact: [...new Set([...(pose.contact ?? []), ...hands])] };
  const down = lowered(called, hands);
  if (raisedIn(issuesOf(down), issuesOf(pose)).length === 0) return down;
  return hands.reduce<PoseSpecInput>((next, hand) => {
    const fix = reachContact(next, hand);
    return fix.fixed ? fix.pose : next;
  }, called);
};
