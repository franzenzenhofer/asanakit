/** Blocks under the hands. A prop never moves the figure, so whoever puts a block there lifts the hand onto it, as one does in class. */
import type { Issue } from '../anatomy/issue.js';
import { LANDMARK_IDS, type LandmarkId } from '../core/types.js';
import { len3, sub3, type Vec3 } from '../core/vec3.js';
import { completePose, type PoseSpecInput } from '../format/index.js';
import { issuesOf, raisedIn } from './fix.js';
import { handsAt, handsDown, HANDS, type Hand } from './hand-down.js';
import { CARRIES, postureOf, type Posture } from './posture.js';
import { isInFormat, usualProp, type PropOf } from './usual-prop.js';

const ARMS: Readonly<Record<Hand, readonly LandmarkId[]>> = {
  handTipL: ['elbowL', 'wristL', 'handTipL'],
  handTipR: ['elbowR', 'wristR', 'handTipR'],
};

const FEET = ['ankleL', 'ankleR', 'toeL', 'toeR'] as const;

/** How far, in statures, a hand may miss the top of its block, and the rest of the body its place. Whole degrees miss by about as much. */
const MISS = 0.02;

/** Nearer to a foot than this, in statures, a hand holds it, unless the pose says that the hand is on the floor. */
const HOLDS = 0.1;

/** Of a figure at scale 1. */
const BLOCK_HEIGHT = usualProp('block', 1).height;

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

const onBlock = ({ skeleton: { landmarks, bounds, scale } }: Posture, hand: Hand): Vec3 =>
  [landmarks[hand][0], bounds.minY + BLOCK_HEIGHT * scale, landmarks[hand][2]];

/** Whether the hands are on top of their blocks and nothing but their arms has moved. */
const isLifted = (before: Posture, after: Posture, hands: readonly Hand[]): boolean => {
  const arms = hands.flatMap((hand) => ARMS[hand]);
  const { landmarks, scale } = before.skeleton;
  const isAt = (id: LandmarkId, place: Vec3): boolean => len3(sub3(after.skeleton.landmarks[id], place)) <= MISS * scale;
  return hands.every((hand) => isAt(hand, onBlock(before, hand)))
    && LANDMARK_IDS.every((id) => arms.includes(id) || isAt(id, landmarks[id]));
};

/** What a finding says is not so any more: a claim, or that a point is on the floor. */
type Untrue = Extract<Issue, { readonly code: 'expect-false' | 'expect-order' | 'contact-off-ground' }>;

/** The points that a finding is about. */
const pointsOf = (issue: Untrue): readonly unknown[] =>
  ('claim' in issue ? Object.values(issue.claim).flat() : [issue.landmark]);

const isAbout = (points: readonly LandmarkId[]) => (issue: Issue): issue is Untrue =>
  ('claim' in issue || issue.code === 'contact-off-ground') && pointsOf(issue).some((point) => points.some((id) => id === point));

/** The pose without what is not true of it any more. */
const withoutUntrue = (pose: PoseSpecInput, untrue: readonly Untrue[]): PoseSpecInput => {
  const claims = untrue.flatMap((issue) => ('claim' in issue ? [issue.index] : []));
  const floating = untrue.flatMap((issue) => ('claim' in issue ? [] : [issue.landmark]));
  return {
    ...pose,
    ...(claims.length === 0 ? {} : { expect: pose.expect?.filter((_, index) => !claims.includes(index)) }),
    contact: (pose.contact ?? []).filter((id) => !floating.includes(id)),
  };
};

/**
 * The pose with every hand that is on the floor on a block instead, and without the claims and contacts that a lifted arm makes
 * untrue. Null when there is no such hand, when one does not get onto a block, or when that brings any other fault: a body that
 * its hands carried sinks to the floor.
 */
export const withHandsOnBlocks = (pose: PoseSpecInput): PoseSpecInput | null => {
  const before = postureOf(pose);
  const hands = handsOnFloor(before);
  const block = usualProp('block', before.skeleton.scale);
  const isLying = heightIn(before, 'chest') <= BLOCK_HEIGHT;
  if (hands.length === 0 || isLying || !isInFormat(block) || hands.some((hand) => isUnderFoot(before, hand))) return null;
  const free = { ...pose, contact: (pose.contact ?? []).filter((id) => !hands.some((hand) => hand === id)) };
  const lifted = handsAt(free, hands, onBlock);
  const raised = raisedIn(issuesOf(lifted), issuesOf(pose));
  const untrue = raised.filter(isAbout(hands.flatMap((hand) => ARMS[hand])));
  if (!isLifted(before, postureOf(lifted), hands) || untrue.length < raised.length) return null;
  return { ...withoutUntrue(lifted, untrue), props: [...(pose.props ?? []), ...hands.map((at): PropOf<'block'> => ({ ...block, at }))] };
};

/** The pose without its blocks. A hand that was on one that stood on the floor goes down to the floor. */
export const withoutBlocks = (pose: PoseSpecInput): PoseSpecInput => {
  const posture = postureOf(pose);
  const { props } = completePose(pose);
  const lifted = HANDS.filter((hand) => props.some((prop) =>
    prop.type === 'block' && prop.at === hand && heightIn(posture, hand) <= prop.height / posture.skeleton.scale + CARRIES));
  const without = { ...pose, props: (pose.props ?? []).filter(({ type }) => type !== 'block') };
  return lifted.length === 0 ? without : handsDown(without, lifted);
};
