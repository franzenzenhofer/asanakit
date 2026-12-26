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

/** How thick a segment of an arm or a leg is at its two joints, as radii. */
export interface EndRadii {
  readonly start: number;
  readonly end: number;
}

/*
 * The joints of an arm and a leg, as radii. Two segments that meet share the one of their joint, so a limb has no
 * step. Estimates for a slender body, chosen by eye and not measured: a thigh is clearly thicker than a forearm,
 * and every limb gets thinner toward its tip.
 */
const SHOULDER = 0.027;
const ELBOW = 0.021;
const WRIST = 0.014;
const HIP = 0.042;
const KNEE = 0.029;
const ANKLE = 0.018;

const UPPER_ARM: EndRadii = { start: SHOULDER, end: ELBOW };
const FOREARM: EndRadii = { start: ELBOW, end: WRIST };
const THIGH: EndRadii = { start: HIP, end: KNEE };
const SHIN: EndRadii = { start: KNEE, end: ANKLE };

/**
 * The shape of the arms and legs in a drawing that shows a body: each segment is the hull of a ball at its start and
 * a ball at its end. The trunk, the hands and the feet have tables of their own below. The 3D figure is made of the
 * sticks above.
 */
export const LIMB_RADII: Readonly<Partial<Record<BoneId, EndRadii>>> = {
  upperArmL: UPPER_ARM,
  forearmL: FOREARM,
  thighL: THIGH,
  shinL: SHIN,
  upperArmR: UPPER_ARM,
  forearmR: FOREARM,
  thighR: THIGH,
  shinR: SHIN,
};

/** Half the size of an ellipsoid, in the frame of the bone it belongs to. */
export interface EllipsoidRadii {
  /** Toward the figure's left and right. */
  readonly side: number;
  /** Toward the front and the back. */
  readonly front: number;
  /** Toward the head, in a figure that stands with its arms down. On the spine it rounds off the two ends of the trunk. */
  readonly up: number;
}

/**
 * The trunk and the neck at the five joints of the spine, from below: the middle of the hips, the waist, the lower
 * ribs, the line of the shoulders, the base of the head. Estimates for a slender adult, chosen by eye like the limbs and
 * not measured. The trunk is clearly wider than deep, or a twist would not show. Two values come from the limbs: at the
 * hips and at the shoulders `up` is the radius of the joint beside it, so the seat and the shoulders are level.
 */
export const TRUNK_SECTIONS = [
  { side: 0.115, front: 0.05, up: HIP },
  { side: 0.068, front: 0.043, up: 0.03 },
  { side: 0.078, front: 0.053, up: 0.03 },
  { side: 0.056, front: 0.042, up: SHOULDER },
  { side: 0.027, front: 0.027, up: 0.02 },
] as const satisfies readonly EllipsoidRadii[];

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
 * From the wrist to the thumb, spread away from the palm, and to the root of the little finger on the other edge of the
 * palm. Estimates chosen by eye, not measured. With the palms forward the thumb is on the outer side.
 */
export const THUMB: Vec3 = [0.032, -0.036, 0];
export const LITTLE_FINGER: Vec3 = [-0.016, -0.045, 0];

/**
 * From the ankle to the outer toes. In a line figure the stroke of a foot ends here and not at the end of its bone: from
 * the front that bone hides behind the leg, and a foot is drawn as a short stroke down and a little outward.
 */
export const OUTER_TOES: Vec3 = [0.024, HEEL[1], 0.082];

/** Where a point of the table above is on a solved bone, in a figure of the given scale. */
export const bodyPoint = (bone: BoneSegment, [x, y, z]: Vec3, scale: number): Vec3 => {
  const atRest: Vec3 = [bone.side === 'right' ? -x : x, y, z];
  return add3(bone.start, rotateVec3(bone.orientation, scale3(atRest, scale)));
};

/** An ellipsoid of a hand or a foot, with its centre as a point of the table above. */
export interface BodyPart {
  readonly at: Vec3;
  readonly radii: EllipsoidRadii;
}

/** Parts with everything between them. */
export type ConvexPiece = readonly BodyPart[];

const ball = (at: Vec3, radius: number): BodyPart => ({ at, radii: { side: radius, up: radius, front: radius } });

const PALM: BodyPart = { at: [0, -0.03, 0], radii: { side: 0.022, up: 0.02, front: 0.009 } };
const FINGERS: BodyPart = { at: [-0.001, -0.055, 0], radii: { side: 0.016, up: 0.013, front: 0.007 } };

/** A flat palm that ends in closed fingers, and the thumb beside it. */
const HAND: readonly ConvexPiece[] = [
  [ball([0, 0, 0], WRIST), PALM],
  [PALM, FINGERS],
  [ball([0.008, -0.018, 0], 0.009), ball(THUMB, 0.008)],
];

/** A part of the foot that lies on the sole, `up` above it. */
const onSole = (x: number, z: number, radii: EllipsoidRadii): BodyPart => ({ at: [x, HEEL[1] + radii.up, z], radii });

/** The back of the foot. It lies over the lower end of the shin when a foot that stands on its toes is seen from behind. */
export const HEEL_PAD = onSole(0, HEEL[2] + 0.016, { side: 0.016, up: 0.013, front: 0.016 });
const FOREFOOT = onSole(0.003, 0.056, { side: 0.027, up: 0.009, front: 0.017 });
const TOES = onSole(0, 0.077, { side: 0.022, up: 0.007, front: 0.014 });

/** A flat sole from the heel to the toes, with the instep rising to the ankle. The big toe is the longest. */
const FOOT: readonly ConvexPiece[] = [
  [ball([0, 0, 0], ANKLE), HEEL_PAD, FOREFOOT],
  [FOREFOOT, TOES],
];

/**
 * The shape of the hands and feet in a drawing that shows a body. The first piece begins with the ball of the wrist or the
 * ankle, in which the limb ends. Estimates chosen by eye like the limbs, with a slightly small hand: the rig has no
 * fingers, and the end of its hand bone is what touches the floor.
 */
export const HAND_AND_FOOT_PIECES: Readonly<Partial<Record<BoneId, readonly ConvexPiece[]>>> = {
  handL: HAND,
  handR: HAND,
  footL: FOOT,
  footR: FOOT,
};
