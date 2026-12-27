/** Where a prop goes that somebody asks for by its name alone: the place where it bears the body, or leads a hand, in this asana. */
import { radToDeg } from '../core/angles.js';
import { HEAD_RADII } from '../core/body.js';
import { LANDMARK_IDS, type LandmarkId } from '../core/types.js';
import { add3, cross3, dot3, len3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import type { PoseSpecInput, Prop } from '../format/index.js';
import { roundedForFile } from '../format/numbers.js';
import type { PropType } from './default-prop.js';
import { postureOf } from './posture.js';
import { isInFormat, usualProp } from './usual-prop.js';

/** The props that are placed and never move the figure. The block is not one of them, see `hand-block.ts`. */
export type StandingProp = Exclude<PropType, 'block' | 'mat' | 'ground'>;

/** The body as a prop meets it. Heights are above the floor, in statures. */
interface Body {
  readonly at: (id: LandmarkId) => Vec3;
  readonly height: (id: LandmarkId) => number;
  /** From the hips to the chest, one stature long. */
  readonly spine: Vec3;
  /** Along the floor, away from what is behind the figure. */
  readonly front: Vec3;
  readonly isFaceDown: boolean;
  /** Whether a hand lies on a block. */
  readonly isOnBlock: (hand: LandmarkId) => boolean;
  readonly scale: number;
}

const unit = (way: Vec3): Vec3 => scale3(way, 1 / len3(way));

const flat = ([x, , z]: Vec3): Vec3 => [x, 0, z];

/** Shorter than this, seen from above, a direction says nothing about the way along the floor. */
const UPRIGHT = 0.5;

/**
 * Where the figure looks, along the floor. Whoever lies on the back looks up, and whoever leans on one side has the hips above
 * each other. Behind both are the feet, as for legs up the wall.
 */
const frontOf = (left: Vec3, spine: Vec3): Vec3 => {
  const [x, , z] = left;
  const ahead: Vec3 = [-z, 0, x];
  const isOnBack = cross3(left, spine)[1] > UPRIGHT && len3(flat(spine)) > UPRIGHT;
  return unit(isOnBack || len3(ahead) < UPRIGHT ? flat(spine) : ahead);
};

const bodyOf = (pose: PoseSpecInput): Body => {
  const { landmarks, bounds, scale } = postureOf(pose).skeleton;
  const spine = unit(sub3(landmarks.chest, landmarks.hipCenter));
  const left = unit(sub3(landmarks.hipJointL, landmarks.hipJointR));
  return {
    at: (id) => landmarks[id],
    height: (id) => (landmarks[id][1] - bounds.minY) / scale,
    spine,
    front: frontOf(left, spine),
    isOnBlock: (hand) => (pose.props ?? []).some((prop) => prop.type === 'block' && prop.at === hand),
    isFaceDown: cross3(left, spine)[1] < -UPRIGHT,
    scale,
  };
};

/** Whole thousandths of the height of the figure, which is about 2 mm, and a file that somebody can read. */
const tidy = (value: number, { scale }: Body): number => roundedForFile((Math.round((value / scale) * 1000) / 1000) * scale);

const placeOf = ([x, , z]: Vec3, body: Body): [number, number] => [tidy(x, body), tidy(z, body)];

/** The `yaw` of a prop whose front looks this way. */
const yawOf = ([x, , z]: Vec3): number => Math.round(radToDeg(Math.atan2(x, z))) + 0;

const isBetween = (value: number, [least, most]: readonly [number, number]): boolean => value >= least && value <= most;

/** Parts of the body that lie on something soft, and the middle of each. */
const RESTING = {
  chest: ['chest'], hips: ['hipCenter'], knees: ['kneeL', 'kneeR'], head: ['headCenter'],
} as const satisfies Readonly<Record<string, readonly LandmarkId[]>>;

type Resting = keyof typeof RESTING;

const middleOf = ({ at }: Body, part: Resting): Vec3 => {
  const points = RESTING[part].map(at);
  return scale3(points.reduce(add3), 1 / points.length);
};

/** The first of these parts that is at such a height above the floor, with all of it. */
const restingIn = (body: Body, parts: readonly Resting[], heights: readonly [number, number]): Resting | undefined =>
  parts.find((part) => RESTING[part].every((id) => isBetween(body.height(id), heights)));

const LOW = [0, 0.06] as const;

/** Thinner than this no bolster is, and thicker there is none. */
const BOLSTER_FITS = [0.08, 0.2] as const;

/** Whoever holds the body up over the hands and feet, as in a plank, does not rest on a bolster. */
const partOnBolster = (body: Body): Resting | undefined => {
  const isSeated = isBetween(body.height('hipCenter'), LOW);
  const isKneeling = restingIn(body, ['knees'], LOW) !== undefined;
  const isStanding = (['ankleL', 'ankleR', 'kneeL', 'kneeR'] as const).some((id) => isBetween(body.height(id), LOW));
  return restingIn(body, [
    ...(isSeated || isKneeling ? ['chest' as const] : []),
    ...(isStanding && !body.isFaceDown ? ['hips' as const] : []),
    ...(isSeated ? ['knees' as const] : []),
  ], BOLSTER_FITS);
};

/** It is as thick as the room under the body. Under the chest it lies along the spine, elsewhere across the body. */
const bolster = (body: Body): Prop | null => {
  const part = partOnBolster(body);
  if (part === undefined) return null;
  const middle = middleOf(body, part);
  const isAlong = part === 'chest' && len3(flat(body.spine)) > UPRIGHT;
  return {
    ...usualProp('bolster', body.scale), at: placeOf(middle, body), diameter: tidy(middle[1], body),
    yaw: yawOf(isAlong ? body.spine : cross3(body.front, [0, 1, 0])),
  };
};

/** Under what is lowest: whoever sits or lies has it under the hips, whoever kneels under the knees. */
const blanket = (body: Body): Prop | null => {
  const part = restingIn(body, ['hips', 'knees', 'head'], LOW);
  if (part === undefined) return null;
  const middle = middleOf(body, part);
  const folded = usualProp('blanket', body.scale);
  return { ...folded, at: placeOf(middle, body), yaw: yawOf(body.front), thickness: Math.max(folded.thickness, tidy(middle[1], body)) };
};

const SEAT_FITS = [0.2, 0.37] as const;

/** How much of the way from the hips to the chest goes up in somebody who sits on a chair. */
const SITS_UP = 0.8;

/** Under the hips of somebody who sits in the air with the trunk upright. The seat is as high as the hips are. */
const chair = (body: Body): Prop | null => {
  if (!isBetween(body.height('hipCenter'), SEAT_FITS) || body.spine[1] < SITS_UP) return null;
  const hips = body.at('hipCenter');
  return { ...usualProp('chair', body.scale), at: placeOf(hips, body), yaw: yawOf(body.front), seatHeight: tidy(hips[1], body) };
};

/** Nearer the hand has what it reaches for, and farther no strap leads it there. */
const TO_FOOT = [0.04, 0.35] as const;

/** Hands that are not much wider apart than the shoulders hold a strap between them. */
const BETWEEN_HANDS = [0.04, 0.3] as const;

/** A leg this long, from the hip to the toes, is stretched. A hand near the foot of a bent one does not reach for it. */
const STRETCHED = 0.45;

const LEGS = [['hipJointL', 'toeL'], ['hipJointR', 'toeR']] as const;

const ARMS = ['handTipL', 'handTipR'] as const;

/** From the shoulder to the fingertips of an arm that reaches for something. A hand on the own back is nearer. */
const REACHING = 0.25;

const SHOULDERS = { handTipL: 'shoulderL', handTipR: 'shoulderR' } as const;

/** From a hand to the foot of a stretched leg that it nearly reaches, or else between the hands, one of them above the chest. */
const strap = ({ at, height, isOnBlock, scale }: Body): Prop | null => {
  const span = (from: LandmarkId, to: LandmarkId): number => len3(sub3(at(from), at(to))) / scale;
  const free = ARMS.filter((hand) => height(hand) > LOW[1] && !isOnBlock(hand));
  const [nearest] = LEGS.filter(([hip, toe]) => span(hip, toe) >= STRETCHED)
    .flatMap(([, to]) => free.filter((hand) => span(SHOULDERS[hand], hand) >= REACHING).map((from) => ({ from, to, length: span(from, to) })))
    .filter(({ length }) => isBetween(length, TO_FOOT))
    .sort((one, other) => one.length - other.length);
  if (nearest !== undefined) return { ...usualProp('strap', scale), from: nearest.from, to: nearest.to };
  const isBetweenHands = free.length === 2 && isBetween(span(...ARMS), BETWEEN_HANDS) && free.some((hand) => height(hand) > height('chest'));
  return isBetweenHands ? { ...usualProp('strap', scale), from: ARMS[0], to: ARMS[1] } : null;
};

/** Behind the figure, and it touches what is farthest back. */
const wall = (body: Body): Prop => {
  const { at, front, scale } = body;
  const back = Math.min(
    ...LANDMARK_IDS.map((id) => dot3(at(id), front)),
    dot3(at('headCenter'), front) - HEAD_RADII.front * scale,
  );
  const foot = add3(flat(at('hipCenter')), scale3(front, back - dot3(at('hipCenter'), front)));
  return { ...usualProp('wall', scale), at: placeOf(foot, body), yaw: yawOf(front) };
};

const PLACES: { readonly [K in StandingProp]: (body: Body) => Prop | null } = { bolster, blanket, chair, strap, wall };

/** This prop where the asana has a use for it, with its size fitted to the body, or null when there is no such place, or no file for such a size. */
export const placedProp = (pose: PoseSpecInput, type: StandingProp): Prop | null => {
  const prop = PLACES[type](bodyOf(pose));
  return prop !== null && isInFormat(prop) ? prop : null;
};
