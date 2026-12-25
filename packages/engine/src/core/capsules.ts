/**
 * The body as capsules, one for each bone: the solid shape of a figure, for whoever has to know what it touches.
 * The measures come from `body.ts`; what is decided here is which capsule stands for the head and for a foot.
 */
import { BONE_RADII, bodyPoint, HEAD_RADII, HEEL } from './body.js';
import { headFrame } from './head.js';
import type { BoneSegment, Skeleton } from './types.js';
import { add3, len3, midpoint3, normalize3, scale3, sub3, type Vec3 } from './vec3.js';

/** A cylinder with a half ball on each end, in world space. */
export interface Capsule {
  readonly centre: Vec3;
  /** Unit vector along the cylinder. */
  readonly direction: Vec3;
  /** Half of the cylinder, without the half balls. */
  readonly halfLength: number;
  readonly radius: number;
}

interface Segment {
  readonly start: Vec3;
  readonly end: Vec3;
  readonly radius: number;
}

/**
 * The head is an ellipsoid, and its capsule runs from the chin to the crown: exactly as high as the head, for a
 * headstand, and as deep, for a figure lying on its back or its face.
 */
const headSegment = (skeleton: Skeleton): Segment => {
  const { centre, up } = headFrame(skeleton);
  const reach = scale3(up, (HEAD_RADII.up - HEAD_RADII.front) * skeleton.scale);
  return { start: sub3(centre, reach), end: add3(centre, reach), radius: HEAD_RADII.front * skeleton.scale };
};

/**
 * A foot stands on its sole, not on the bone from the ankle to the toe: that bone slopes, and a figure standing
 * on nothing but its toe caps tips straight over. So its capsule runs from the heel to the toe, flat along the sole.
 */
const segmentOf = (bone: BoneSegment, skeleton: Skeleton): Segment => {
  if (bone.id === 'head') return headSegment(skeleton);
  const isFoot = bone.id === 'footL' || bone.id === 'footR';
  return {
    start: isFoot ? bodyPoint(bone, HEEL, skeleton.scale) : bone.start,
    end: bone.end,
    radius: BONE_RADII[bone.id] * skeleton.scale,
  };
};

/** Very far from the origin rounding takes a bone its length. It is a ball then, and for a ball any direction is right. */
const BALL_DIRECTION: Vec3 = [0, 1, 0];

export const bodyCapsules = (skeleton: Skeleton): Capsule[] =>
  Object.values(skeleton.bones).map((bone) => {
    const { start, end, radius } = segmentOf(bone, skeleton);
    const along = sub3(end, start);
    const length = len3(along);
    const direction = length === 0 ? BALL_DIRECTION : normalize3(along);
    return { centre: midpoint3(start, end), direction, halfLength: length / 2, radius };
  });
