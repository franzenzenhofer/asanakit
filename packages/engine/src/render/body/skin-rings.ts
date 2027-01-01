/**
 * The skin of the body as a row of rings: round ones along an arm or a leg, oval ones along the spine, and turned ones over the
 * ball of a joint.
 */
import { type EndRadii, LIMB_RADII } from '../../core/body.js';
import { type Quat, rotateVec3 } from '../../core/quat.js';
import { type Station, STATIONS_PER_BONE } from '../../core/spine-curve.js';
import type { BoneId, BoneSegment, Skeleton } from '../../core/types.js';
import { add3, dot3, len3, lerp3, normalize3, scale3, sub3, type Vec3 } from '../../core/vec3.js';

/** Once round the body: an ellipse in space. */
export interface Ring {
  readonly centre: Vec3;
  /** The half axes, toward the figure's left and toward its front in the rest position. */
  readonly left: Vec3;
  readonly front: Vec3;
  /** How much the skin leans toward the end of a limb there, because the limb gets thinner. */
  readonly lean: Vec3;
}

/** Beyond the joint in which a limb begins it is a ball, so a muscle may begin above the hip. */
const ballShare = (along: number, length: number, radius: number): number =>
  along >= 0 ? 1 : Math.sqrt(Math.max(1 - ((along * length) / radius) ** 2, 0));

/** The smallest ring on a ball, as a share of its radius. At the pole there is none. */
const LAST_RING = 1e-3;

const radiiOf = (id: BoneId): EndRadii => {
  const radii = LIMB_RADII[id];
  if (radii === undefined) throw new Error(`The body table has no limb ${id} for a muscle to lie on`);
  return radii;
};

/** The radius of the ball in which a limb begins, in statures. */
export const ballRadius = (id: BoneId): number => radiiOf(id).start;

/** Once round a limb. Flesh that does not turn with the bone has a frame of its own. */
export const limbRing = (id: BoneId, along: number, { bones, scale }: Skeleton, frame: Quat = bones[id].orientation): Ring => {
  const radii = radiiOf(id);
  const { start, end, length } = bones[id];
  const share = ballShare(along, length, radii.start * scale);
  const radius = scale * (radii.start + (radii.end - radii.start) * Math.max(along, 0)) * share;
  // On the ball the skin leans back, the more the nearer to its pole.
  const lean = along < 0 ? (along * length) / (radii.start * scale * Math.max(share, LAST_RING)) : ((radii.start - radii.end) * scale) / length;
  return {
    centre: lerp3(start, end, along),
    left: rotateVec3(frame, [radius, 0, 0]),
    front: rotateVec3(frame, [0, 0, radius]),
    lean: scale3(normalize3(sub3(end, start)), lean),
  };
};

/** In statures: how far the flesh of the seat reaches from the ball of the hip toward the middle of the body. */
const SEAT = 0.036;

/**
 * Once round the ball of a hip, in any frame: with a bent hip the skin runs over it from the trunk to the thigh. `inward` says which
 * way the middle of the body is, and how much of the seat lies open: there the two sides of it nearly meet.
 */
export const seatRing = ({ id, start }: BoneSegment, frame: Quat, { inward, scale }: { readonly inward: number; readonly scale: number }): Ring => {
  const [radius, more] = [ballRadius(id) * scale, (SEAT * scale) / 2];
  return {
    centre: add3(start, rotateVec3(frame, [inward * more, 0, 0])),
    left: rotateVec3(frame, [radius + Math.abs(inward) * more, 0, 0]),
    front: rotateVec3(frame, [0, 0, radius]),
    lean: [0, 0, 0],
  };
};

/** The ring of the trunk at a place between two stations of the curve. */
export const trunkRing = (curve: readonly Station[], along: number, { scale }: Skeleton): Ring => {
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
export const facingPart = ({ left, front, lean }: Ring, toCamera: Vec3): { readonly middle: number; readonly half: number } => {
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
