/** Blocks under the hands. A prop never moves the figure, so whoever puts a block there lifts the hand onto it, as one does in class. */
import type { Issue } from '../anatomy/issue.js';
import { isSymmetric } from '../anatomy/symmetry.js';
import { LANDMARK_IDS, type LandmarkId } from '../core/types.js';
import { len3, sub3, type Vec3 } from '../core/vec3.js';
import { completePose, type PoseSpecInput, type Prop } from '../format/index.js';
import { defaultProp } from './default-prop.js';
import { dragLandmark } from './drag.js';
import { issuesOf, raisedIn } from './fix.js';
import { CARRIES, postureOf, type Posture } from './posture.js';
import { reachContact } from './reach-contact.js';

type Block = Extract<Prop, { type: 'block' }>;

const HANDS = ['handTipL', 'handTipR'] as const;

type Hand = (typeof HANDS)[number];

const ARMS: Readonly<Record<Hand, readonly LandmarkId[]>> = {
  handTipL: ['elbowL', 'wristL', 'handTipL'],
  handTipR: ['elbowR', 'wristR', 'handTipR'],
};

const FEET = ['ankleL', 'ankleR', 'toeL', 'toeR'] as const;

/** How far, in statures, a hand may miss the top of its block, and the rest of the body its place. Whole degrees miss by about as much. */
const MISS = 0.02;

/** Nearer to a foot than this, in statures, a hand holds it, unless the pose says that the hand is on the floor. */
const HOLDS = 0.1;

const BLOCK = defaultProp('block') as Block;

/** Above the lowest point of the figure, in statures. */
const heightIn = ({ skeleton: { landmarks, bounds, scale } }: Posture, id: LandmarkId): number => (landmarks[id][1] - bounds.minY) / scale;

const handsOnFloor = (posture: Posture): readonly Hand[] => {
  const { pose, skeleton: { landmarks, scale } } = posture;
  const isFree = (hand: Hand): boolean => FEET.every((foot) => len3(sub3(landmarks[hand], landmarks[foot])) > HOLDS * scale);
  return HANDS.filter((hand) => heightIn(posture, hand) <= CARRIES && (pose.contact?.includes(hand) === true || isFree(hand)));
};

/** Nearer to an ankle than this, in statures, a hand is under the foot. */
const UNDER_FOOT = 0.06;

const isUnderFoot = ({ skeleton: { landmarks, scale } }: Posture, hand: Hand): boolean =>
  [landmarks.ankleL, landmarks.ankleR].some((ankle) => len3(sub3(landmarks[hand], ankle)) < UNDER_FOOT * scale);

/** The pose with these hands straight above or below where they are, at this height. In a figure alike on both sides one takes the other along. */
const handsAt = (pose: PoseSpecInput, hands: readonly Hand[], height: number): PoseSpecInput => {
  const { landmarks, bounds, scale } = postureOf(pose).skeleton;
  const bothSides = isSymmetric(completePose(pose));
  return (bothSides ? hands.slice(0, 1) : hands).reduce((next, hand) => {
    const [x, , z] = landmarks[hand];
    return dragLandmark(next, hand, [x, bounds.minY + height * scale, z], { bothSides, maxTurn: 180 });
  }, pose);
};

const onBlock = ({ skeleton: { landmarks, bounds, scale } }: Posture, hand: Hand): Vec3 =>
  [landmarks[hand][0], bounds.minY + BLOCK.height * scale, landmarks[hand][2]];

/** Whether the hands are on top of their blocks and nothing but their arms has moved. */
const isLifted = (before: Posture, after: Posture, hands: readonly Hand[]): boolean => {
  const arms = hands.flatMap((hand) => ARMS[hand]);
  const { landmarks, scale } = before.skeleton;
  const isAt = (id: LandmarkId, place: Vec3): boolean => len3(sub3(after.skeleton.landmarks[id], place)) <= MISS * scale;
  return hands.every((hand) => isAt(hand, onBlock(before, hand)))
    && LANDMARK_IDS.every((id) => arms.includes(id) || isAt(id, landmarks[id]));
};

/** A fault of the body itself. That the hand is off the floor is what the block is for. */
const isOfJoint = ({ code }: Issue): boolean => code === 'joint-range' || code === 'joint-cannot';

/** The pose with every hand that is on the floor on a block instead. Null when there is none, or when one does not get onto a block. */
export const withHandsOnBlocks = (pose: PoseSpecInput): PoseSpecInput | null => {
  const before = postureOf(pose);
  const hands = handsOnFloor(before);
  const isLying = heightIn(before, 'chest') <= BLOCK.height;
  if (hands.length === 0 || isLying || hands.some((hand) => isUnderFoot(before, hand))) return null;
  const free = { ...pose, contact: (pose.contact ?? []).filter((id) => !hands.some((hand) => hand === id)) };
  const lifted = handsAt(free, hands, BLOCK.height);
  if (!isLifted(before, postureOf(lifted), hands) || raisedIn(issuesOf(lifted), issuesOf(pose)).some(isOfJoint)) return null;
  return { ...lifted, props: [...(pose.props ?? []), ...hands.map((at): Block => ({ ...BLOCK, at }))] };
};

/** The pose with these hands on the floor and called floor contacts. One that does not get there without another fault stays where it is. */
const handsDown = (pose: PoseSpecInput, hands: readonly Hand[]): PoseSpecInput => {
  const standing = { ...pose, contact: [...new Set([...(pose.contact ?? []), ...hands])] };
  const straight = handsAt(standing, hands, 0);
  if (raisedIn(issuesOf(straight), issuesOf(pose)).length === 0) return straight;
  return hands.reduce<PoseSpecInput>((next, hand) => {
    const fix = reachContact(next, hand);
    return fix.fixed ? fix.pose : next;
  }, standing);
};

/** The pose without its blocks. A hand that was on one that stood on the floor goes down to the floor. */
export const withoutBlocks = (pose: PoseSpecInput): PoseSpecInput => {
  const posture = postureOf(pose);
  const { props } = completePose(pose);
  const lifted = HANDS.filter((hand) => props.some((prop) =>
    prop.type === 'block' && prop.at === hand && heightIn(posture, hand) <= prop.height + CARRIES));
  const without = { ...pose, props: (pose.props ?? []).filter(({ type }) => type !== 'block') };
  return lifted.length === 0 ? without : handsDown(without, lifted);
};
