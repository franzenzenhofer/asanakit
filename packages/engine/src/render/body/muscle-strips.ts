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
import { LIMB_RADII } from '../../core/body.js';
import { rotateVec3 } from '../../core/quat.js';
import type { BoneId, Skeleton } from '../../core/types.js';
import { add3, dot3, len3, lerp3, normalize3, scale3, sub3, type Vec3 } from '../../core/vec3.js';
import { spineCurve, type Station, STATIONS_PER_BONE } from '../../core/spine-curve.js';
import type { MuscleSide } from '../../format/muscle-entry.js';

/** Once round the body: an ellipse in space. */
export interface Ring {
  readonly centre: Vec3;
  /** The half axes, toward the figure's left and toward its front in the rest position. */
  readonly left: Vec3;
  readonly front: Vec3;
  /** How much the skin leans toward the end of a limb there, because the limb gets thinner. */
  readonly lean: Vec3;
}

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
  /** Its length in space, over the middle of the rings. */
  readonly length: number;
  /** The rung at a share of the way, from 0 to 1. */
  readonly rungAt: (share: number) => Rung;
}

/** What a piece of the table says at one place. */
type Lie = Pick<MusclePiece, 'lateral' | 'sagittal' | 'width'>;

/** The share of a strip, at each end, in which it narrows to nothing. */
const NARROWING = 0.3;

const TRUNK: readonly string[] = ['pelvis', 'spine', 'thorax', 'neck'];

/** How wide a strip still is at a share of its way: full in the middle, and round at both ends. */
const fullness = (share: number): number => {
  // A share is computed, so the last one may be a last bit more than 1.
  const fromEnd = Math.max(Math.min(share, 1 - share), 0) / NARROWING;
  return fromEnd >= 1 ? 1 : Math.sqrt(1 - (1 - fromEnd) ** 2);
};

/** The arc of a muscle on a ring: in its direction from the bone, and as wide as it is thick. */
const arcOn = ({ left, front }: Ring, { lateral, sagittal, width }: Lie, scale: number): Pick<Rung, 'middle' | 'half'> => {
  const [side, depth] = [len3(left), len3(front)];
  const middle = Math.atan2(lateral / side, sagittal / depth);
  const perRadian = Math.hypot(side * Math.cos(middle), depth * Math.sin(middle));
  return { middle, half: Math.min((width * scale) / 2 / perRadian, Math.PI / 2) };
};

/** Beyond the joint in which a limb begins it is a ball, so a muscle may begin above the hip. */
const ballShare = (along: number, length: number, radius: number): number =>
  along >= 0 ? 1 : Math.sqrt(Math.max(1 - ((along * length) / radius) ** 2, 0));

const limbRing = (id: BoneId, along: number, { bones, scale }: Skeleton): Ring => {
  const radii = LIMB_RADII[id];
  if (radii === undefined) throw new Error(`The body table has no limb ${id} for a muscle to lie on`);
  const { start, end, orientation, length } = bones[id];
  const radius = scale * (radii.start + (radii.end - radii.start) * Math.max(along, 0)) * ballShare(along, length, radii.start * scale);
  return {
    centre: lerp3(start, end, along),
    left: rotateVec3(orientation, [radius, 0, 0]),
    front: rotateVec3(orientation, [0, 0, radius]),
    lean: scale3(normalize3(sub3(end, start)), ((radii.start - radii.end) * scale) / length),
  };
};

/** The ring of the trunk at a place between two stations of the curve. */
const trunkRing = (curve: readonly Station[], along: number, { scale }: Skeleton): Ring => {
  const at = Math.min(Math.max(along * STATIONS_PER_BONE, 0), curve.length - 1);
  const before = Math.min(Math.floor(at), curve.length - 2);
  const [a, b] = [curve[before], curve[before + 1]] as [Station, Station];
  const axis = (of: (station: Station) => Vec3): Vec3 =>
    scale3(lerp3(rotateVec3(a.orientation, of(a)), rotateVec3(b.orientation, of(b)), at - before), scale);
  return {
    centre: lerp3(a.centre, b.centre, at - before),
    left: axis(({ section }) => [section.side, 0, 0]),
    front: axis(({ section }) => [0, 0, section.front]),
    lean: [0, 0, 0],
  };
};

/** A place on a strip where the table says how the muscle lies. */
interface Knot extends Lie {
  readonly along: number;
}

const lieAt = (knots: readonly Knot[], share: number): Knot => {
  const [first, last] = [knots[0], knots.at(-1)] as [Knot, Knot];
  const along = first.along + (last.along - first.along) * share;
  const isPassed = ({ along: at }: Knot): boolean => (last.along > first.along ? at <= along : at >= along);
  const i = Math.min(Math.max(knots.filter(isPassed).length - 1, 0), knots.length - 2);
  const [a, b] = [knots[i], knots[i + 1]] as [Knot, Knot];
  const part = a.along === b.along ? 0 : (along - a.along) / (b.along - a.along);
  const between = (key: keyof Lie): number => a[key] + (b[key] - a[key]) * part;
  return { along, lateral: between('lateral'), sagittal: between('sagittal'), width: between('width') };
};

/** Steps in which the way along a strip is measured. */
const STEPS = 8;

const stripOver = (on: Strip['on'], knots: readonly Knot[], ringAt: (along: number) => Ring, scale: number): Strip => {
  const rungAt = (share: number): Rung => {
    const { along, ...lie } = lieAt(knots, share);
    const ring = ringAt(along);
    const { middle, half } = arcOn(ring, lie, scale);
    const full = fullness(share);
    return { ring, middle, half: half * full, full: half, width: lie.width * scale * full, along };
  };
  const centres = Array.from({ length: STEPS + 1 }, (_, i) => ringAt(lieAt(knots, i / STEPS).along).centre);
  return {
    on,
    span: [lieAt(knots, 0).along, lieAt(knots, 1).along],
    length: centres.slice(1).reduce((sum, centre, i) => sum + len3(sub3(centre, centres[i] as Vec3)), 0),
    rungAt,
  };
};

const knotOf = (piece: MusclePiece, outward: Outward, along: number): Knot =>
  ({ along, lateral: outward * piece.lateral, sagittal: piece.sagittal, width: piece.width });

const limbStrip = (piece: MusclePiece, outward: Outward, skeleton: Skeleton): Strip => {
  const bone = boneOn(piece.bone, outward);
  const knots = [knotOf(piece, outward, piece.t0), knotOf(piece, outward, piece.t1)];
  return stripOver(bone, knots, (along) => limbRing(bone, along, skeleton), skeleton.scale);
};

/** The pieces on the bones of the trunk are one strip. It keeps the table's place in the middle of each piece and runs evenly between. */
const trunkStrip = (pieces: readonly MusclePiece[], outward: Outward, skeleton: Skeleton): Strip[] => {
  const [first, last] = [pieces[0], pieces.at(-1)];
  if (first === undefined || last === undefined) return [];
  const on = ({ bone }: MusclePiece, t: number): number => TRUNK.indexOf(bone) + t;
  const knots = [
    knotOf(first, outward, on(first, first.t0)),
    ...pieces.map((piece) => knotOf(piece, outward, on(piece, (piece.t0 + piece.t1) / 2))),
    knotOf(last, outward, on(last, last.t1)),
  ];
  const curve = spineCurve(skeleton);
  return [stripOver('torso', knots, (along) => trunkRing(curve, along, skeleton), skeleton.scale)];
};

const OUTWARD: Readonly<Record<MuscleSide, readonly Outward[]>> = { both: [1, -1], left: [1], right: [-1] };

/**
 * A limb muscle lies on both limbs, a trunk muscle on both sides of the middle, or once if it lies in the middle. With a
 * side, only what lies on that side of the figure.
 */
export const stripsOf = ({ pieces }: MuscleDef, skeleton: Skeleton, side: MuscleSide = 'both'): Strip[] => {
  const isSingle = pieces.every(({ bone, lateral }) => isInTheMiddle(bone) && lateral === 0);
  const sides: readonly Outward[] = isSingle ? [1] : OUTWARD[side];
  const isOnTrunk = ({ bone }: MusclePiece): boolean => TRUNK.includes(bone);
  return sides.flatMap((outward) => [
    ...trunkStrip(pieces.filter(isOnTrunk), outward, skeleton),
    ...pieces.filter((piece) => !isOnTrunk(piece)).map((piece) => limbStrip(piece, outward, skeleton)),
  ]);
};

/** The place on a ring in a direction. */
export const onRing = ({ centre, left, front }: Ring, angle: number): Vec3 =>
  add3(centre, add3(scale3(left, Math.sin(angle)), scale3(front, Math.cos(angle))));

/**
 * How far a ring must turn toward the camera to have a side that faces it. With less it is seen from its end, and what is
 * left is the last bits of the sines, which differ between machines.
 */
const SEEN_FROM_ITS_END = 1e-9;

/**
 * The part of a ring that faces the camera: the middle of it and half of its extent, in radians. Half a ring, more or less
 * of it when a limb that gets thinner points toward the camera or away from it. `toCamera` has the length 1.
 */
export const facingPart = ({ left, front, lean }: Ring, toCamera: Vec3): Pick<Rung, 'middle' | 'half'> => {
  // The skin at an angle looks along left / |left|^2 * sin + front / |front|^2 * cos, and along the lean beside it.
  const [side, depth] = [len3(left), len3(front)];
  if (side === 0 || depth === 0) return { middle: 0, half: 0 };
  const x = dot3(left, toCamera) / side ** 2;
  const y = dot3(front, toCamera) / depth ** 2;
  const across = Math.hypot(x, y);
  const outward = dot3(lean, toCamera) / Math.sqrt(side * depth);
  if (across <= Math.abs(outward) + SEEN_FROM_ITS_END) return { middle: 0, half: outward > 0 ? Math.PI : 0 };
  return { middle: Math.atan2(x, y), half: Math.acos(-outward / across) };
};
