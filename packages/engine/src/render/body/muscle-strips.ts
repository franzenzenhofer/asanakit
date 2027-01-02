/**
 * Where a muscle lies on the skin. A muscle table says beside which bone a muscle runs (`anatomy/muscles.ts`); here it
 * becomes a strip on the surface of the drawn body, in space. So a strip never leaves the outline, and turns, bends and
 * twists with the body.
 *
 * The body is a row of rings: round ones along an arm or a leg, oval ones along the spine. A strip is a row of rungs, each
 * an arc on such a ring.
 */
import { boneOn, isInTheMiddle, type Outward } from '../../anatomy/muscle-bones.js';
import type { MuscleDef, MusclePiece } from '../../anatomy/muscles.js';
import { angleAbout, axisAngleDeg, conjugateQuat, mulQuat, type Quat, rotateVec3, rotationTo, slerpQuat } from '../../core/quat.js';
import type { BoneId, Skeleton } from '../../core/types.js';
import { len3, sub3, type Vec3 } from '../../core/vec3.js';
import { spineCurve, type Station } from '../../core/spine-curve.js';
import type { MuscleSide } from '../../format/muscle-entry.js';
import { ballRadius, limbRing, seatRing, type Ring, trunkRing } from './skin-rings.js';

/** The width of a muscle at one place: an arc on a ring. The angles are in radians, 0 is the front, a quarter turn the left. */
export interface Rung {
  readonly ring: Ring;
  readonly middle: number;
  readonly half: number;
  /** What `half` would be there if the strip did not narrow to nothing at its ends. */
  readonly full: number;
  /** The width of the muscle on the skin there. */
  readonly width: number;
  /** How far along the bone it lies, 0 at its start and 1 at its end. On the trunk it counts the bones from the hips. */
  readonly along: number;
}

export interface Strip {
  readonly on: BoneId | 'torso';
  /** From where to where it runs, in the measure of `Rung.along`. */
  readonly span: readonly [number, number];
  /** The length of the whole muscle in space, over the middle of the rings. */
  readonly length: number;
  /** The stretch of the muscle that lies on this part of the body, in shares of its way: all of it, but for one that goes on over a joint. */
  readonly share: readonly [from: number, to: number];
  /** The share of its way over which it evens out the steps between one kind of ring and the next. 0 if all its rings are of one kind. */
  readonly evenOver: number;
  /** The rung at a share of the way of the whole muscle, from 0 to 1. */
  readonly rungAt: (share: number) => Rung;
}

/** What a piece of the table says at one place. */
type Lie = Pick<MusclePiece, 'lateral' | 'sagittal' | 'width'>;

/** In radians: half of the most that a muscle goes round a limb. The rest is where the limb is grown to the body. */
const MOST_ROUND = 0.65 * Math.PI;

const TRUNK: readonly string[] = ['pelvis', 'spine', 'thorax', 'neck'];

const isOnTrunk = ({ bone }: MusclePiece): boolean => TRUNK.includes(bone);

/** How wide a strip still is at a share of its way: full in the middle, and round at its two ends. */
const fullness = (share: number, [start, end]: MuscleDef['rounds']): number => {
  // A share is computed, so the last one may be a last bit more than 1.
  const rounded = (way: number, over: number): number => (over === 0 || way >= over ? 1 : Math.sqrt(1 - (1 - Math.max(way, 0) / over) ** 2));
  return Math.min(rounded(share, start), rounded(1 - share, end));
};

/** The arc of a muscle on a ring: in its direction from the bone, and as wide as it is thick. */
const arcOn = ({ left, front }: Ring, { lateral, sagittal, width }: Lie, scale: number): Pick<Rung, 'middle' | 'half'> => {
  const [side, depth] = [len3(left), len3(front)];
  const middle = Math.atan2(lateral / side, sagittal / depth);
  const perRadian = Math.hypot(side * Math.cos(middle), depth * Math.sin(middle));
  return { middle, half: Math.min((width * scale) / 2 / perRadian, MOST_ROUND) };
};

/** A place on a strip where the table says how the muscle lies. */
interface Knot extends Lie {
  readonly along: number;
}

const lieBetween = (a: Lie, b: Lie, part: number): Lie => {
  const between = (key: keyof Lie): number => a[key] + (b[key] - a[key]) * part;
  return { lateral: between('lateral'), sagittal: between('sagittal'), width: between('width') };
};

const lieAt = (knots: readonly Knot[], share: number): Knot => {
  const [first, last] = [knots[0], knots.at(-1)] as [Knot, Knot];
  const along = first.along + (last.along - first.along) * share;
  const isPassed = ({ along: at }: Knot): boolean => (last.along > first.along ? at <= along : at >= along);
  const i = Math.min(Math.max(knots.filter(isPassed).length - 1, 0), knots.length - 2);
  const [a, b] = [knots[i], knots[i + 1]] as [Knot, Knot];
  const part = a.along === b.along ? 0 : (along - a.along) / (b.along - a.along);
  return { along, ...lieBetween(a, b, part) };
};

/** Steps in which the way along a strip is measured. */
const STEPS = 8;

const rungOn = (ring: Ring, { along, ...lie }: Knot, full: number, scale: number): Rung => {
  const { middle, half } = arcOn(ring, lie, scale);
  return { ring, middle, half: half * full, full: half, width: lie.width * scale * full, along };
};

/** What a strip is made with. */
interface Make extends Pick<MuscleDef, 'rounds'> {
  readonly scale: number;
}

const stripOver = (on: Strip['on'], knots: readonly Knot[], ringAt: (along: number, share: number) => Ring, { scale, rounds }: Make): Strip => {
  const rungAt = (share: number): Rung => {
    const knot = lieAt(knots, share);
    return rungOn(ringAt(knot.along, share), knot, fullness(share, rounds), scale);
  };
  const centres = Array.from({ length: STEPS + 1 }, (_, i) => rungAt(i / STEPS).ring.centre);
  return {
    on,
    span: [lieAt(knots, 0).along, lieAt(knots, 1).along],
    share: [0, 1],
    evenOver: 0,
    length: centres.slice(1).reduce((sum, centre, i) => sum + len3(sub3(centre, centres[i] as Vec3)), 0),
    rungAt,
  };
};

const knotOf = (piece: MusclePiece, outward: Outward, along: number): Knot => {
  const { lateral, sagittal, width } = along === piece.t1 ? { ...piece, ...piece.atEnd } : piece;
  return { along, lateral: outward * lateral, sagittal, width };
};

/** Down: where an arm or a leg points at rest, and the axis about which it twists. */
const DOWN: Vec3 = [0, -1, 0];

/**
 * The frame of a limb as it would be without its twist, which is what is left of its turn in the joint when the shortest way from
 * hanging to where it points is taken away. The twist comes in toward the end of the way, where the muscle holds on to the bone.
 */
const untwisted = (id: BoneId, { bones, rig }: Skeleton): ((share: number) => Quat) => {
  const { orientation } = bones[id];
  const parent = rig.bones.find((bone) => bone.id === id)?.parent ?? null;
  const turn = parent === null ? orientation : mulQuat(conjugateQuat(bones[parent].orientation), orientation);
  const swing = rotationTo(DOWN, rotateVec3(turn, DOWN));
  const around = angleAbout(DOWN, mulQuat(conjugateQuat(swing), turn));
  // Half a turn and a bit is a little less than half a turn the other way.
  const twist = around - 360 * Math.round(around / 360);
  return (share) => mulQuat(orientation, axisAngleDeg(DOWN, twist * (share ** 2 - 1)));
};

/** Where the table says how a muscle lies on one bone of a limb. A piece that does not say how it ends runs evenly to where the next one begins. */
const knotsOnLimb = (pieces: readonly MusclePiece[], outward: Outward): Knot[] => pieces.flatMap((piece, i) => {
  const end = piece.atEnd ?? pieces[i + 1] ?? piece;
  return [knotOf(piece, outward, piece.t0), knotOf({ ...piece, atEnd: end }, outward, piece.t1)];
});

/** The pieces on one bone of a limb are one strip. */
const limbStrip = (pieces: readonly [MusclePiece, ...MusclePiece[]], outward: Outward, skeleton: Skeleton, { isHeldAbove, rounds }: MuscleDef): Strip => {
  const bone = boneOn(pieces[0].bone, outward);
  const knots = knotsOnLimb(pieces, outward);
  const frameAt = isHeldAbove === true ? untwisted(bone, skeleton) : undefined;
  return stripOver(bone, knots, (along, share) => limbRing(bone, along, skeleton, frameAt?.(share)), { scale: skeleton.scale, rounds });
};

/** The pieces of a muscle that lie on limbs, bone by bone. */
const onLimbs = (pieces: readonly MusclePiece[]): (readonly [MusclePiece, ...MusclePiece[]])[] => {
  const bones = new Map<MusclePiece['bone'], [MusclePiece, ...MusclePiece[]]>();
  for (const piece of pieces.filter((each) => !isOnTrunk(each))) {
    const before = bones.get(piece.bone);
    if (before === undefined) bones.set(piece.bone, [piece]);
    else before.push(piece);
  }
  return [...bones.values()];
};

/** The pieces on the bones of the trunk are one strip. It keeps the table's place in the middle of each piece and runs evenly between. */
const trunkStrip = (pieces: readonly MusclePiece[], outward: Outward, skeleton: Skeleton, { rounds }: MuscleDef): Strip[] => {
  const [first, last] = [pieces[0], pieces.at(-1)];
  if (first === undefined || last === undefined) return [];
  const on = ({ bone }: MusclePiece, t: number): number => TRUNK.indexOf(bone) + t;
  const knots = [
    knotOf(first, outward, on(first, first.t0)),
    ...pieces.map((piece) => knotOf(piece, outward, on(piece, (piece.t0 + piece.t1) / 2))),
    knotOf(last, outward, on(last, last.t1)),
  ];
  const curve = spineCurve(skeleton);
  return [stripOver('torso', knots, (along) => trunkRing(curve, along, skeleton), { scale: skeleton.scale, rounds })];
};

const OUTWARD: Readonly<Record<MuscleSide, readonly Outward[]>> = { both: [1, -1], left: [1], right: [-1] };

/** From the trunk to the ball of the hip and from there to the thigh the rings change their size and place. */
const EVEN_OVER_HIP = 0.2;

/** Where the muscle comes to the seat it lies so much as on the trunk, and the rest as on the thigh. */
const FROM_TRUNK = 0.3;

/** In shares of the way: what is this near to the next piece lies on it. The last bit of a length differs between machines, and it must not decide on which. */
const AT_BORDER = 1e-9;

/** How far the leg is bent forward in the hip, in radians: so much of the ball of the joint lies open behind. */
const openBehind = (frame: Quat, leg: Quat): number => {
  const [x, y, z] = rotateVec3(conjugateQuat(frame), rotateVec3(leg, DOWN));
  const level = Math.sqrt(x * x + z * z);
  return z <= 0 ? 0 : (Math.atan2(level, -y) * z) / level;
};

/**
 * How a muscle turns from the pelvis to a leg that is turned about its own length: over an open seat on the way there, and where there is
 * none on its way down the thigh. `frameAt` is its frame at a share of that way.
 */
const overSeat = (thigh: BoneId, pelvis: Quat, skeleton: Skeleton): { readonly open: number; readonly bulge: number; readonly frameAt: (onWay: number) => Quat } => {
  const [leg, lateTurn] = [skeleton.bones[thigh].orientation, untwisted(thigh, skeleton)];
  const open = openBehind(pelvis, leg);
  const bulge = Math.min(open / (Math.PI / 2), 1);
  return { open, bulge, frameAt: (onWay) => slerpQuat(lateTurn(onWay), leg, bulge) };
};

/** How the muscle lies on a ring of the seat. That is a larger ball than the thigh is thick, and the muscle goes as far round it. */
const lieOnSeat = (ring: Ring, lie: Lie, thickness: number): Lie => ({ ...lie, width: (lie.width * len3(ring.left)) / thickness });

/**
 * A muscle from the trunk over the seat to the thigh. Down the pelvis it lies on the rings of the trunk. Then it runs round the
 * ball of the hip, on rings that turn from the frame of the pelvis into that of the thigh, and the more the hip is bent the longer
 * is that way. It ends on the rings of the thigh. It is one muscle, in two strips, because two parts of the body carry it.
 */
const overHip = ({ pieces, rounds }: MuscleDef, outward: Outward, skeleton: Skeleton): Strip[] => {
  const [above, ...onLimb] = pieces;
  const below = { ...(onLimb[0] as MusclePiece), t1: (onLimb.at(-1) as MusclePiece).t1 };
  const [curve, { bones, scale }] = [spineCurve(skeleton), skeleton];
  const [thigh, pelvis] = [boneOn(below.bone, outward), (curve[0] as Station).orientation];
  const { open, bulge, frameAt } = overSeat(thigh, pelvis, skeleton);
  const [onTrunk, onThigh] = [[above], onLimb].map((each) => knotsOnLimb(each, outward)) as [Knot[], Knot[]];
  const ways = [Math.abs(above.t1 - above.t0) * bones.pelvis.length, open * ballRadius(thigh) * scale, (below.t1 - below.t0) * bones[thigh].length] as const;
  const length = ways[0] + ways[1] + ways[2];
  const [hip, end] = [ways[0] / length, (ways[0] + ways[1]) / length];
  const rungAt = (share: number): Rung => {
    if (share < hip - AT_BORDER) {
      const knot = lieAt(onTrunk, share / hip);
      return rungOn(trunkRing(curve, knot.along, skeleton), knot, fullness(share, rounds), scale);
    }
    if (share < end - AT_BORDER) {
      const turned = Math.max((share - hip) / (end - hip), 0);
      const ring = seatRing(bones[thigh], slerpQuat(pelvis, frameAt(0), turned), { inward: -outward * bulge * Math.cos((Math.PI / 2) * turned), scale });
      const lie = lieBetween(onThigh[0] as Knot, onTrunk.at(-1) as Knot, FROM_TRUNK * (1 - turned));
      return rungOn(ring, { along: below.t0, ...lieOnSeat(ring, lie, ballRadius(thigh) * scale) }, fullness(share, rounds), scale);
    }
    const onWay = Math.max((share - end) / (1 - end), 0);
    const knot = lieAt(onThigh, onWay);
    return rungOn(limbRing(thigh, knot.along, skeleton, frameAt(onWay)), knot, fullness(share, rounds), scale);
  };
  return [
    { on: 'torso', span: [above.t0, above.t1], share: [0, end], evenOver: EVEN_OVER_HIP, length, rungAt },
    { on: thigh, span: [below.t0, below.t1], share: [end, 1], evenOver: EVEN_OVER_HIP, length, rungAt },
  ];
};

/** Whether both sides of a muscle are one, as the two halves of the straight belly muscle. */
export const isOverTheMiddle = ({ pieces }: MuscleDef): boolean => pieces.every(({ bone, lateral }) => isInTheMiddle(bone) && lateral === 0);

/**
 * A limb muscle lies on both limbs, a trunk muscle on both sides of the middle, or once if it lies in the middle. With a
 * side, only what lies on that side of the figure.
 */
export const stripsOf = (muscle: MuscleDef, skeleton: Skeleton, side: MuscleSide = 'both'): Strip[] => {
  const { pieces } = muscle;
  const sides: readonly Outward[] = isOverTheMiddle(muscle) ? [1] : OUTWARD[side];
  if (muscle.isOverHip) return sides.flatMap((outward) => overHip(muscle, outward, skeleton));
  const [trunk, limbs] = [pieces.filter(isOnTrunk), onLimbs(pieces)];
  // One that goes on from the trunk to a limb is round only where it begins and ends, not at the joint between the two.
  const [start, end] = muscle.rounds;
  const [above, below]: readonly [MuscleDef['rounds'], MuscleDef['rounds']] = trunk.length > 0 && limbs.length > 0 ? [[start, 0], [0, end]] : [muscle.rounds, muscle.rounds];
  return sides.flatMap((outward) => [
    ...trunkStrip(trunk, outward, skeleton, { ...muscle, rounds: above }),
    ...limbs.map((onBone) => limbStrip(onBone, outward, skeleton, { ...muscle, rounds: below })),
  ]);
};
