/**
 * Where the eyes look: every drishti as a line in space, from between the eyes.
 *
 * The nine gazes and their names are those of https://ashtanga.yoga/primary-series-outline (format/vocabulary.ts).
 * That page says "the hand" and "between the eyebrows"; the table in https://en.wikipedia.org/wiki/Drishti_(yoga)
 * has "tips of fingers, or palm of hand" and "center of the forehead". Here the hand is the end of the hand bone.
 *
 * Which hand or foot is meant the format does not say, so the solved figure decides, and a mirrored figure decides
 * mirrored. With one leg straight and the other folded it is the foot of the straight leg: every fold over one leg
 * looks along that leg, and never at the foot that lies in half lotus on the hip. Otherwise it is the higher one,
 * which docs/library/references.md calls "upper hand" in every standing pose and which is the lifted foot. Of two at
 * one height it is the one the face is turned to, and of two that the face is turned to alike, the middle between them.
 */
import { bodyPoint, THUMB } from '../core/body.js';
import { BETWEEN_EYES, facePoint, headFrame, type HeadFrame } from '../core/head.js';
import { rotateVec3 } from '../core/quat.js';
import type { BoneSegment, Skeleton } from '../core/types.js';
import { add3, dot3, len3, midpoint3, normalize3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import type { DrishtiId } from '../format/vocabulary.js';

export interface Gaze {
  /** The point between the eyes. */
  readonly eyes: Vec3;
  /** Unit vector; zero when the target is the point between the eyes itself. */
  readonly direction: Vec3;
  /** How far the target is. Infinite when the gaze is a direction and ends nowhere. */
  readonly distance: number;
}

/** Hands or feet nearer in height than this, in statures, are at one height. */
const LEVEL = 0.03;

/** A difference of two cosines. Smaller ones do not say that a face is turned to one thing more than to another. */
const ALIKE = 0.05;

/** A leg whose thigh and shin differ by this much less, as a cosine, is the straight one of the two. */
const STRAIGHTER = 0.5;

/** What the gazes are measured from. */
interface Onlooker {
  readonly skeleton: Skeleton;
  readonly head: HeadFrame;
  readonly eyes: Vec3;
}

const toward = ({ eyes }: Onlooker, target: Vec3): Gaze => {
  const way = sub3(target, eyes);
  const distance = len3(way);
  return { eyes, direction: distance === 0 ? way : normalize3(way), distance };
};

const endless = ({ eyes }: Onlooker, direction: Vec3): Gaze => ({ eyes, direction, distance: Infinity });

/** The one of a pair that is meant, by the rule at the top of this file. */
const chosenOf = (onlooker: Onlooker, left: Vec3, right: Vec3): Vec3 => {
  const { skeleton, head } = onlooker;
  const higher = left[1] - right[1];
  if (Math.abs(higher) > LEVEL * skeleton.scale) return higher > 0 ? left : right;
  const facing = (target: Vec3): number => dot3(head.forward, toward(onlooker, target).direction);
  const nearer = facing(left) - facing(right);
  if (Math.abs(nearer) > ALIKE) return nearer > 0 ? left : right;
  return midpoint3(left, right);
};

const along = ({ start, end }: BoneSegment): Vec3 => normalize3(sub3(end, start));

/** The toes that are meant: of the straight leg, where the other one is folded. */
const toesOf = (onlooker: Onlooker): Vec3 => {
  const { bones, landmarks } = onlooker.skeleton;
  const straighter = dot3(along(bones.thighL), along(bones.shinL)) - dot3(along(bones.thighR), along(bones.shinR));
  if (Math.abs(straighter) > STRAIGHTER) return straighter > 0 ? landmarks.toeL : landmarks.toeR;
  return chosenOf(onlooker, landmarks.toeL, landmarks.toeR);
};

const thumbsOf = ({ bones, scale }: Skeleton): Vec3 =>
  midpoint3(bodyPoint(bones.handL, THUMB, scale), bodyPoint(bones.handR, THUMB, scale));

/**
 * Nose, brows and side are ways to turn the eyes in the head, not places in the room. The tip of the nose is a point
 * of the head. The brows are so near to the eyes that a line to them would lie in the face, so for them the eyes turn
 * up, and for the side they turn sideways, exactly as far as they turn down for the nose. That measure is our choice.
 */
const eyesTurned = (onlooker: Onlooker, to: Vec3): Gaze => {
  const { head, eyes } = onlooker;
  const nose = normalize3(sub3(head.nose, eyes));
  return endless(onlooker, add3(scale3(head.forward, dot3(nose, head.forward)), scale3(to, -dot3(nose, head.up))));
};

/** To the side the head is turned to, seen from the chest. A face straight ahead does not say which one is meant. */
const sideways = (onlooker: Onlooker): Gaze | null => {
  const { skeleton, head } = onlooker;
  const turned = dot3(head.forward, rotateVec3(skeleton.bones.thorax.orientation, [1, 0, 0]));
  if (Math.abs(turned) <= ALIKE) return null;
  return eyesTurned(onlooker, scale3(head.left, Math.sign(turned)));
};

const GAZES: Readonly<Record<DrishtiId, (onlooker: Onlooker) => Gaze | null>> = {
  nasagra: (onlooker) => eyesTurned(onlooker, scale3(onlooker.head.up, -1)),
  bhrumadhya: (onlooker) => eyesTurned(onlooker, onlooker.head.up),
  // The trunk is one line without a belly, so the navel lies on it.
  nabhi: (onlooker) => toward(onlooker, onlooker.skeleton.landmarks.waist),
  'angustha-madhya': (onlooker) => toward(onlooker, thumbsOf(onlooker.skeleton)),
  hastagra: (onlooker) => {
    const { handTipL, handTipR } = onlooker.skeleton.landmarks;
    return toward(onlooker, chosenOf(onlooker, handTipL, handTipR));
  },
  padayoragra: (onlooker) => toward(onlooker, toesOf(onlooker)),
  parsva: sideways,
  urdhva: (onlooker) => endless(onlooker, [0, 1, 0]),
};

/** The line of a gaze, or null where the figure does not say which side is meant. */
export const gazeOf = (drishti: DrishtiId, skeleton: Skeleton): Gaze | null => {
  const head = headFrame(skeleton);
  const eyes = facePoint(head, BETWEEN_EYES.forward, BETWEEN_EYES.rise, 0);
  return GAZES[drishti]({ skeleton, head, eyes });
};
