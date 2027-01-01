/** How far from the anatomical model a muscle may be, and which ones are farther, each with its reason. */
import type { Comparison } from './compare.js';
import type { Part } from './model.js';

/**
 * The model is one man, measured in cells of 0.025 bones by 6 degrees, and how its limbs are laid into ours moves an angle by up
 * to 7 degrees. Nearer than this to it would be no nearer to the truth. A bone of the trunk is about half as long as one of a
 * limb, so the same way on the skin is twice the share of it.
 */
export const LIMITS = {
  /** Where it begins and ends, in shares of the bone. */
  endOnLimb: 0.1,
  endOnTrunk: 0.2,
  /** Of the width in the model. */
  width: 0.15,
  /** The middle, in degrees round the bone. */
  middle: 10,
  /** At least so much of ours lies on the muscle, and covers so much of it. */
  onIt: 0.8,
  covers: 0.7,
} as const;

/** Where our skin ends: that of the trunk at the line of the hips and at the head, that of a limb at its far joint. What a muscle has beyond it is no error. */
const SKIN: Readonly<Record<'torso' | 'limb', readonly [from: number, to: number]>> = { torso: [0, 4], limb: [-Infinity, 1] };

const onSkin = (place: number, part: Part): number => {
  const [from, to] = SKIN[part === 'torso' ? 'torso' : 'limb'];
  return Math.min(Math.max(place, from), to);
};

/** Taken off a difference before it is compared: a place that is computed may be a last bit off. */
const LAST_BITS = 1e-9;

/** What is outside the limits, in words with numbers. */
export const faultsOf = ({ part, ours, model, error, overlap }: Comparison): string[] => {
  const end = part === 'torso' ? LIMITS.endOnTrunk : LIMITS.endOnLimb;
  const off = (key: 'begins' | 'ends'): number => ours[key] - onSkin(model[key], part);
  const isOver = (difference: number, limit: number): boolean => Math.abs(difference) - LAST_BITS > limit;
  return [
    ...(['begins', 'ends'] as const).filter((key) => isOver(off(key), end)).map((key) => `${key} ${off(key).toFixed(2)}`),
    ...(isOver(error.width, LIMITS.width) ? [`width ${(error.width * 100).toFixed(0)}%`] : []),
    ...(isOver(error.middle, LIMITS.middle) ? [`middle ${error.middle.toFixed(0)} degrees`] : []),
    ...(overlap !== undefined && overlap.onIt < LIMITS.onIt ? [`on it ${(overlap.onIt * 100).toFixed(0)}%`] : []),
    ...(overlap !== undefined && overlap.covers < LIMITS.covers ? [`covers ${(overlap.covers * 100).toFixed(0)}%`] : []),
  ];
};

export const placeName = ({ id, part }: Pick<Comparison, 'id' | 'part'>): string => `${id} on ${part}`;

/** Our hip joints stand 0.085 of the height from the middle, those of the model 0.051, and E13-04 decides about them. */
const HIP = 'E13-04: our hip joints stand too far out, and what runs over them cannot lie right on both sides before that is decided';

/** The muscles that are outside the limits, and why. */
export const OUTSIDE: Readonly<Record<string, string>> = {
  'deltoid on upperArmL': 'E13-06',
  'rotatorCuff on torso': 'E13-06',
  'biceps on upperArmL': 'E13-06',
  'triceps on upperArmL': 'E13-06',
  'forearmFlexors on forearmL': 'E13-06',
  'pectoralis on torso': 'E13-07',
  'latissimus on torso': 'E13-08',
  'trapezius on torso': 'E13-08',
  'serratus on torso': 'E13-07',
  'erectorSpinae on torso': 'E13-08',
  'rectusAbdominis on torso': 'E13-07',
  'obliques on torso': 'E13-07',
  'gluteus on torso': HIP,
  'gluteus on thighL': HIP,
  'hipFlexors on torso': HIP,
  'hipFlexors on thighL': HIP,
  'gastrocnemius on shinL': 'E13-05',
  'tibialisAnterior on shinL': 'E13-05',
};
