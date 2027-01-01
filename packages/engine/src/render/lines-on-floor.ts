/**
 * A line figure on the floor. Its lines are its joints, and around a joint there is flesh: a knee that the body rests on is a
 * thumb's breadth over the floor, and its line would end in the air. So the parts that a pose says are on the floor go down until their line meets that of
 * the floor, and no further. The head has a size of its own, so it is laid down as a whole, or kept clear.
 */
import { bodyPoint, OUTER_TOES } from '../core/body.js';
import { lowestPointOf } from '../core/floor.js';
import { type LandmarkId, mirrorId, type Skeleton } from '../core/types.js';
import type { PoseSpec } from '../format/index.js';
import { TOUCHES_FLOOR } from '../format/relations.js';
import { jointOf, pressTo, pullOf, type Resting, TOO_LITTLE } from './press.js';
import type { Style } from './styles.js';

/** What a pose says about the floor. */
export type Grounds = Pick<PoseSpec, 'contact' | 'expect' | 'shows'>;

/**
 * In statures: so near to the floor the middle of a line is when it has met the line of the floor, in the thinnest pen of a style.
 * From the second distance on it touches it already. Neither asks for the pen of the picture, which is thicker in a small one: a
 * figure is the same in every size.
 */
const [MET, TOUCHING] = [0.0045, 0.006];

/** In statures. So high a joint can be when its part is on the floor, and from the second height on the part is in the air whatever the pose says. */
const [IN_FLESH, IN_THE_AIR] = [0.05, 0.08];

/** In statures: a skull that is no higher rests on the floor, although the pose does not say so. */
const LIES = 0.005;

/** In widths of the line round the head: the paper under a head in the air, and what the hand and the line of the floor take of it. */
const CLEAR = 1.4;

const HEAD: readonly LandmarkId[] = ['headCenter', 'headTop'];

/** A claim that allows more air than a part has that lies on the floor says only that it is near. */
const claimed = (expect: Grounds['expect']): LandmarkId[] =>
  expect.flatMap(({ onFloor, within = TOUCHES_FLOOR }) => (onFloor === undefined || within > TOUCHES_FLOOR ? [] : [onFloor]));

/** The parts that a pose says are on the floor. What a figure without a side of its own claims for one side is true of both. */
export const groundedParts = ({ contact, expect, shows }: Grounds): ReadonlySet<LandmarkId> => {
  const claims = claimed(expect);
  return new Set([...contact, ...claims, ...(shows === undefined ? claims.map(mirrorId) : [])]);
};

const FEET: Readonly<Partial<Record<LandmarkId, 'footL' | 'footR'>>> = { toeL: 'footL', toeR: 'footR' };

/** How high the line of a part is. That of a foot ends at the outer toes, and the toe beside them does not go under the floor either. */
const lineHeight = ({ bones, landmarks, scale }: Skeleton, part: LandmarkId): number => {
  const foot = FEET[part];
  const height = landmarks[part][1];
  return foot === undefined ? height : Math.min(height, bodyPoint(bones[foot], OUTER_TOES, scale)[1]);
};

/** Where the lines of these parts go, and of all whose line touches the floor already: it stays there. Heights are in statures. */
const restingOn = (heights: ReadonlyMap<LandmarkId, number>, parts: ReadonlySet<LandmarkId>): Resting[] =>
  [...heights].flatMap(([part, height]): Resting[] => {
    const joint = jointOf(part);
    const isMeant = parts.has(part) || Math.abs(height) <= TOUCHING;
    if (joint === null || joint === 'head' || !isMeant || height >= IN_THE_AIR) return [];
    const inAir = Math.max(0, (height - IN_FLESH) / (IN_THE_AIR - IN_FLESH));
    const goal = Math.max(-MET, Math.min(MET, height));
    return [{ part, joint, height: goal + inAir * (height - goal), strength: pullOf(inAir) }];
  });

/** The figure with the lines of these parts on the floor. What they would pull under it stays on it too. */
export const layLines = (skeleton: Skeleton, parts: ReadonlySet<LandmarkId>, floor: number): Skeleton => {
  const { scale } = skeleton;
  const heightOf = (figure: Skeleton, part: LandmarkId): number => lineHeight(figure, part) - floor;
  const heights = new Map((Object.keys(skeleton.landmarks) as LandmarkId[]).map((part) => [part, heightOf(skeleton, part) / scale]));
  const lay = (all: ReadonlySet<LandmarkId>): Skeleton =>
    pressTo(skeleton, restingOn(heights, all).map((one) => ({ ...one, height: one.height * scale })), heightOf);
  const laid = lay(parts);
  const sunk = [...heights].filter(([part, height]) => heightOf(laid, part) / scale < Math.min(0, height) - TOO_LITTLE).map(([part]) => part);
  return sunk.length === 0 ? laid : lay(new Set([...parts, ...sunk]));
};

/** How much higher the head goes. `over` is how high its outline is above the floor. */
export const headRise = (skeleton: Skeleton, over: number, parts: ReadonlySet<LandmarkId>, style: Style): number => {
  const rests = HEAD.some((part) => parts.has(part)) || lowestPointOf(skeleton, 'headCenter') <= LIES * skeleton.scale;
  const clear = CLEAR * style.head.strokeWidth * skeleton.scale;
  return rests ? -over : Math.max(0, clear - over);
};
