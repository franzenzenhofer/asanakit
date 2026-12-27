/**
 * Pulling the hips: the trunk moves as it is, and the limbs whose hands and feet are planted bend and stretch so that
 * those stay in their place. Planted feet and hands decide how far the hips can go at all: no farther than a limb is long.
 */
import { degToRad } from '../core/angles.js';
import { QUAT_IDENTITY, rotationTo } from '../core/quat.js';
import { mirrorId, type LandmarkId, type Skeleton } from '../core/types.js';
import { add3, len3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import { FARTHEST_PLACE, type PoseSpecInput } from '../format/index.js';
import { figureOf, setBoneMode } from './bone.js';
import { farthest, isNearer, LEAST_WAY, NOISE, type Reached } from './farthest.js';
import { isLimbNoWorse, limbExcess, type Excess } from './limb-check.js';
import {
  bendOf, isWithinTurn, jointsOf, LIMB_JOINTS, LIMB_ROOTS, lowestOf, ROUNDING_TURN, spansOf, swivelled, turned, twoBonesOf, type Limb,
  type LimbRoot,
} from './limb.js';
import { CARRIES, keepsPlanted, lowestWithout, postureOf, type Posture } from './posture.js';
import { limbOf, rolledAsBent } from './read-limb.js';
import { tipped, tipsFor, withTip } from './tip.js';
import { closestReach, farthestReach, reachFor } from './two-bone-ik.js';
import { inWholeDegrees, nearestWhole, withLimb, type WrittenLimb } from './whole-degrees.js';

/** Parts of the trunk. Planted, they hold the hips, because the trunk moves as one piece. */
const TRUNK: readonly LandmarkId[] = ['waist', 'chest', 'neckBase', 'headCenter', 'headTop', 'shoulderL', 'shoulderR'];

/** What stays in its place, and where that is. */
interface Anchors {
  readonly planted: readonly LandmarkId[];
  readonly places: Skeleton['landmarks'];
}

/** A limb with a planted joint. A planted knee holds the shin and the foot too, a planted ankle or toe only the foot. */
interface Planted {
  readonly limb: Limb;
  readonly holds: 'middle' | 'wrist';
  readonly point: Vec3;
  /** Between which distances from the start of the limb the planted joint has to be. */
  readonly reach: { readonly min: number; readonly max: number };
  /** Degrees beyond the range of its joints before the pull. */
  readonly excess: Excess;
}

const plantedOf = (posture: Posture, { planted, places }: Anchors, root: LimbRoot): readonly Planted[] => {
  const [middle, wrist, tip] = LIMB_JOINTS[root];
  const limb = limbOf(posture, root);
  const [length] = limb.lengths;
  const excess = limbExcess(limb);
  if (planted.includes(middle)) return [{ limb, holds: 'middle', point: places[middle], reach: { min: length, max: length }, excess }];
  if (!planted.includes(wrist) && !planted.includes(tip)) return [];
  const bones = twoBonesOf(limb, 'wrist');
  return [{ limb, holds: 'wrist', point: places[wrist], reach: { min: closestReach(bones), max: farthestReach(bones) }, excess }];
};

/** Rounds of bringing the hips into the reach of one limb after the other. Two legs settle in a few, four limbs in some more. */
const ROUNDS = 40;

/** Between which distances a point of the room is from the start of a limb. */
type Reach = Pick<Planted, 'limb' | 'point' | 'reach'>;

/** The hips brought into the reach of each of these limbs, one after the other. The last of them has the last word. */
const inReachOfEach = (offset: Vec3, planted: readonly Reach[]): Vec3 =>
  planted.reduce((at, { limb, point, reach }) => {
    const from = sub3(add3(limb.start, at), point);
    const distance = len3(from);
    const allowed = Math.min(reach.max, Math.max(reach.min, distance));
    return distance > NOISE ? add3(at, scale3(from, allowed / distance - 1)) : at;
  }, offset);

/** The limbs with the left one of each pair first, or the right one. */
const inOrder = (planted: readonly Reach[], first: 'left' | 'right'): readonly Reach[] => {
  const place = ({ limb }: Reach): number => {
    const root = limb.bones[0].def.id as LimbRoot;
    return LIMB_ROOTS.indexOf(first === 'left' ? root : mirrorId(root));
  };
  return [...planted].sort((a, b) => place(a) - place(b));
};

/**
 * The way of the hips nearest to the one asked for with which every planted limb is long enough and not too long. Each round goes
 * once from left to right and once from right to left and takes the middle, so that no side has the last word.
 */
const withinReach = (offset: Vec3, planted: readonly Reach[]): Vec3 => {
  const [leftFirst, rightFirst] = [inOrder(planted, 'left'), inOrder(planted, 'right')];
  let at = offset;
  for (let round = 0; round < ROUNDS; round += 1) at = scale3(add3(inReachOfEach(at, leftFirst), inReachOfEach(at, rightFirst)), 0.5);
  return at;
};

/** The hips after a part of the pull: how far they went, and how the planted limbs lie then. */
interface Hips {
  readonly offset: Vec3;
  readonly limbs: readonly Limb[];
}

/** How a limb with a planted end is to be bent, and how far its wrist or ankle is from the shoulder or the hip then. */
interface Bend {
  readonly root: LimbRoot;
  readonly degrees: number;
  readonly distance: number;
}

/** Whole degrees of two bones hit a bend in whole degrees as near as this. */
const ROUNDED_BEND = 0.6;

interface HipPull {
  readonly planted: readonly Planted[];
  /** The lowest point of everything that moves with the hips. */
  readonly carried: number;
  readonly floor: number;
  /** The height up to which something of a grounded figure has to stay on the floor. */
  readonly ground: number;
  readonly stature: number;
  readonly maxTurn: number;
  /** The limbs whose bend is asked for, and not only what comes of the way of the hips. */
  readonly bends: readonly Bend[];
}

/** How far a planted joint may be from its place, in statures, before it is rounded. */
const IN_PLACE = 2e-4;

/**
 * Degrees beyond a range that a joint may have before it is rounded. Rounding leaves up to 0.9, and lint finds no fault in one. A
 * joint that must not lose the least of what rounding left it would hold the hips fast after a few calls.
 */
const NO_FAULT = 0.5;

/** How many degrees a knee may give way for hips that move by the length of a thigh. */
const SWIVEL_PER_WAY = 180;
/** The shares of it that are tried. Fewer than for a pulled hand: up to four limbs give way here at once. */
const GIVES_WAY = [0, 0.5, -0.5, 1, -1];

/** A planted limb with its start moved, whether or not a body can do that. */
const stretched = ({ limb, holds, point }: Planted, now: Limb, offset: Vec3): Limb => {
  const moved = { ...now, start: add3(limb.start, offset) };
  const way = sub3(point, moved.start);
  const turn = holds === 'wrist'
    ? reachFor(twoBonesOf(moved, 'wrist'), way, { limit: 180, share: 1 })
    : { upper: rotationTo(spansOf(now)[0], way), lower: QUAT_IDENTITY };
  return rolledAsBent(turned(moved, turn, 'held'));
};

/** From where the planted joint is now to its place. */
const missedBy = ({ holds, point }: Planted, now: Limb): Vec3 => sub3(point, jointsOf(now)[holds === 'wrist' ? 1 : 0]);

const isPossible = (planted: Planted, next: Limb, { stature, floor, maxTurn }: HipPull): boolean =>
  len3(missedBy(planted, next)) <= IN_PLACE * stature &&
  isWithinTurn(next, planted.limb, maxTurn - ROUNDING_TURN) &&
  lowestOf(next) >= floor - NOISE &&
  isLimbNoWorse(next, planted.excess, NO_FAULT);

/**
 * A planted limb with its start moved, or null if no body does that. Knee and elbow may give way sideways, and where that is not
 * enough, the sole tips a little.
 */
const following = (planted: Planted, now: Limb, offset: Vec3, pull: HipPull): Limb | null => {
  const next = stretched(planted, now, offset);
  const way = Math.min(pull.maxTurn, len3(sub3(next.start, now.start)) / len3(spansOf(now)[0]) * SWIVEL_PER_WAY);
  for (const tip of tipsFor(next)) {
    const foot = tipped(next, tip);
    for (const part of planted.holds === 'wrist' ? GIVES_WAY : [0]) {
      const candidate = swivelled(foot, 'wrist', part * way, 'held');
      if (isPossible(planted, candidate, pull)) return candidate;
    }
  }
  return null;
};

/** The hips moved from where they are to another offset, or as far as every planted limb allows. */
const advanced = (hips: Hips, offset: Vec3, pull: HipPull): Reached<Hips> => {
  const asked = sub3(offset, hips.offset);
  const most = Math.max(0, ...pull.planted.map(({ reach }) => reach.max)) * degToRad(pull.maxTurn);
  // Farther than a limb turned so much, no hip gets. Looking for the end of a longer way would only be coarser.
  const way = pull.planted.length > 0 && len3(asked) > most ? scale3(asked, most / len3(asked)) : asked;
  return farthest<Hips>(hips, (share) => {
    const next = withinReach(add3(hips.offset, scale3(way, share)), pull.planted);
    const carried = pull.carried + next[1];
    if (carried < pull.floor - NOISE) return null;
    const limbs: Limb[] = [];
    for (const [i, planted] of pull.planted.entries()) {
      const limb = following(planted, hips.limbs[i] as Limb, next, pull);
      if (limb === null) return null;
      limbs.push(limb);
    }
    // With nothing left on the floor the figure would fall back on it, and the planted feet would go along.
    return Math.min(carried, ...limbs.map(lowestOf)) <= pull.ground ? { offset: next, limbs } : null;
  });
};

const mean = (points: readonly Vec3[]): Vec3 =>
  points.length === 0 ? [0, 0, 0] : scale3(points.reduce(add3), 1 / points.length);

const DECIMALS = 1e4;
const forFile = (value: number): number => nearestWhole(value * DECIMALS) / DECIMALS;

/** The part of a way after which the root is still where a file can put it. A grounded figure finds its height by itself. */
const withinPlaces = (way: Vec3, { pose, grounded }: Posture): Vec3 => {
  const from = figureOf(pose).root?.position ?? [0, 0, 0];
  const along = (axis: 0 | 1 | 2): number => Math.min(FARTHEST_PLACE - from[axis], Math.max(-FARTHEST_PLACE - from[axis], way[axis]));
  return [along(0), grounded ? way[1] : along(1), along(2)];
};

/** The pose with its root moved. A grounded figure finds its height by itself. */
const withRootMoved = ({ pose, grounded }: Posture, [x, y, z]: Vec3): PoseSpecInput => {
  const figure = figureOf(pose);
  const [atX, atY, atZ] = figure.root?.position ?? [0, 0, 0];
  const position: [number, number, number] = [forFile(atX + x), grounded ? atY : forFile(atY + y), forFile(atZ + z)];
  return { ...pose, figure: { ...figure, root: { ...figure.root, position } } };
};

/** The planted limbs in whole degrees, or null if one of them cannot be written so. */
const writtenLimbs = ({ limbs }: Hips, { planted, floor, maxTurn, bends }: HipPull, posture: Posture): readonly WrittenLimb[] | null => {
  const written = limbs.flatMap((limb, i) => {
    const { limb: before, holds } = planted[i] as Planted;
    const next = inWholeDegrees(limb, {
      before, toRoot: posture.toRoot, hand: 'held',
      // A planted knee is on the floor or near it, wherever rounding puts it: the figure stands on it.
      allows: (candidate) =>
        isWithinTurn(candidate, before, maxTurn) && (holds === 'middle' || jointsOf(candidate)[0][1] >= floor - NOISE) &&
        bends.every(({ root, degrees }) => root !== before.bones[0].def.id || Math.abs(bendOf(candidate) - degrees) <= ROUNDED_BEND),
    });
    return next === null ? [] : [withTip(next, before, posture)];
  });
  return written.length === limbs.length ? written : null;
};

/** What a planted foot or hand has by joint angles would go along with the shin or forearm, so it gets its direction first. */
const heldInRoom = (posture: Posture, planted: readonly Planted[]): Posture => {
  const riding = planted.map(({ limb }) => limb.bones[2].def.id).filter((id) => posture.aim[id] === undefined);
  return riding.length === 0 ? posture : postureOf(riding.reduce((pose, id) => setBoneMode(pose, id, 'aim'), posture.pose));
};

const plantedLimbs = (posture: Posture, anchors: Anchors): readonly Planted[] =>
  LIMB_ROOTS.flatMap((root) => plantedOf(posture, anchors, root));

interface HipOptions extends Anchors {
  readonly maxTurn: number;
  readonly bends?: readonly Bend[];
}

/** Whether hips that got so far are worth a change of the pose. */
type IsWorth = (offset: Vec3, target: Vec3, by: number) => boolean;

/** The pose with its hips so far along a way as the planted limbs let them. */
const movedHips = (given: Posture, way: Vec3, { planted, places, maxTurn, bends = [] }: HipOptions, isWorth: IsWorth): PoseSpecInput => {
  if (planted.some((landmark) => TRUNK.includes(landmark))) return given.pose;
  const posture = heldInRoom(given, plantedLimbs(given, { planted, places }));
  const { skeleton, grounded } = posture;
  const limbs = plantedLimbs(posture, { planted, places });
  const carried = lowestWithout(skeleton, limbs.flatMap(({ limb }) => limb.bones.map(({ def }) => def.id)));
  const { bounds: { minY }, scale: stature } = skeleton;
  const ground = grounded ? minY + CARRIES * stature : Infinity;
  const pull: HipPull = { planted: limbs, carried, floor: Math.min(0, minY), ground, stature, maxTurn, bends };
  // Nothing holds the hips up in the air but a planted limb.
  const target = withinPlaces(grounded && limbs.length === 0 ? [way[0], 0, way[2]] : way, posture);
  const start: Hips = { offset: [0, 0, 0], limbs: limbs.map(({ limb }) => limb) };
  const hips = advanced(start, target, pull).at;
  if (!isWorth(hips.offset, target, LEAST_WAY * stature)) return given.pose;
  const written = writtenLimbs(hips, pull, posture);
  if (written === null) return given.pose;
  // Rounding moves the planted joints a little against the hips. The hips take that, so that hands and feet stay.
  const missed = mean(written.map(({ limb }, i) => missedBy(limbs[i] as Planted, limb)));
  const offset = withinPlaces(add3(hips.offset, missed), posture);
  if (!isWorth(offset, target, NOISE)) return given.pose;
  const next = withRootMoved({ ...posture, pose: written.reduce(withLimb, posture.pose) }, offset);
  return keepsPlanted({ ...posture.skeleton, landmarks: places }, next, planted) ? next : given.pose;
};

/** The pose with its hips pulled along a way. */
export const pullHips = (given: Posture, way: Vec3, options: HipOptions): PoseSpecInput =>
  movedHips(given, way, options, (offset, target, by) => isNearer(offset, [0, 0, 0], target, by));

interface BendOptions {
  readonly bends: readonly Bend[];
  /** Whether the other planted limbs keep their bend, or bend and stretch as far as they can. */
  readonly others: 'stay' | 'follow';
}

const asLongAsNow = (planted: Planted): Reach => {
  const distance = len3(sub3(planted.point, planted.limb.start));
  return { ...planted, reach: { min: distance, max: distance } };
};

/**
 * The hips moved the shortest way after which these limbs are bent so, and every other planted one reaches its place. A nearly
 * straight limb needs no way worth a pull for that: 5 degrees make it shorter by a thousandth.
 */
export const bendOver = (posture: Posture, planted: readonly LandmarkId[], { bends, others }: BendOptions): PoseSpecInput => {
  const { landmarks: places } = posture.skeleton;
  const bent = bends.map(({ root, distance }): Reach =>
    ({ limb: limbOf(posture, root), point: places[LIMB_JOINTS[root][1]], reach: { min: distance, max: distance } }));
  const isBent = ({ limb }: Planted): boolean => bends.some(({ root }) => root === limb.bones[0].def.id);
  const held = plantedLimbs(posture, { planted, places }).map((limb) => (others === 'stay' && !isBent(limb) ? asLongAsNow(limb) : limb));
  const way = withinReach([0, 0, 0], [...held, ...bent]);
  return movedHips(posture, way, { planted, places, maxTurn: 180, bends }, () => true);
};
