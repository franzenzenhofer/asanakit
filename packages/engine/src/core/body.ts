/**
 * The measures of the body: where its parts are and how thick they are.
 *
 * The rig (`rig.ts`) says how long the bones are. This table says what sits on them, once, for every
 * consumer: the drawing, the 3D scene, the physics and the keypoints. All numbers are fractions of
 * stature (1.0 = sole to crown) unless a comment says otherwise. How wide a pen line is belongs to a
 * style (`render/styles.ts`), not to the body.
 */
import { rotateVec3 } from './quat.js';
import { BONE_IDS, type BoneId, type BoneSegment } from './types.js';
import { add3, scale3, type Vec3 } from './vec3.js';

/**
 * Where the centre of the head lies along the head bone: 0 is the neck, 1 the crown. The middle, because
 * the bone is 0.13 long and the head 0.124 high, so only there the head ends at the crown.
 */
export const HEAD_CENTRE_ALONG = 0.5;

/**
 * Half the size of the head, an ellipsoid in the frame of the head bone. `side` (toward the ears) and
 * `up` (toward the crown) are the oval of the traditional figure, `docs/design/figure-reference.png`.
 * A front view cannot show `front` (toward the face): it is the depth the 3D skull has always had.
 */
export const HEAD_RADII = { side: 0.046, up: 0.062, front: 0.0495 } as const;

/**
 * The sticks of the 3D figure, thin on purpose: a stick figure as a solid, not measured flesh. All bones
 * have this one thickness today; the table below is per bone because a thigh and a forearm need not.
 */
const STICK_RADIUS = 0.016;

/** Every bone that is drawn as a limb. The head is an ellipsoid, see `HEAD_RADII`. */
export type LimbId = Exclude<BoneId, 'head'>;

/** How thick each bone is, as the radius of a capsule around it. */
export const BONE_RADII = Object.fromEntries(
  BONE_IDS.filter((id) => id !== 'head').map((id) => [id, STICK_RADIUS]),
) as Readonly<Record<LimbId, number>>;

/*
 * Points that are no joints. Each is measured from the start of its bone in the figure's rest position
 * (standing, arms down, palms forward): x toward the figure's left, y up, z forward. They are written for
 * the left side, like the rig; `bodyPoint` mirrors them for the right.
 */

/**
 * From the ankle to the heel. The foot bone slopes from the ankle down to the toe; the heel is as low as
 * the toe, so that heel and toe span a flat sole a figure can stand on.
 */
export const HEEL: Vec3 = [0, -0.031, -0.03];

/**
 * From the wrist to the thumb and to the little finger: 0.3 of a hand's length past the end of the hand
 * bone, fanned out by 55 degrees. An estimate for the spread of a hand, not a measured one. With the palms
 * forward the thumb is on the outer side.
 */
export const THUMB: Vec3 = [0.0135, -0.0645, 0];
export const LITTLE_FINGER: Vec3 = [-0.0135, -0.0645, 0];

/** Where a point of the table above is on a solved bone, in a figure of the given scale. */
export const bodyPoint = (bone: BoneSegment, [x, y, z]: Vec3, scale: number): Vec3 => {
  const atRest: Vec3 = [bone.side === 'right' ? -x : x, y, z];
  return add3(bone.start, rotateVec3(bone.orientation, scale3(atRest, scale)));
};
