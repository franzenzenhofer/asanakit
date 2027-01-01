/** How far from the anatomical model a muscle may be, and which ones are farther, each with its reason. */
import type { Comparison } from './compare.js';
import { edgesOff, type Level, onSkin } from './levels.js';

/**
 * The model is one man, measured in cells of 0.025 bones by 6 degrees, and how its limbs are laid into ours moves an angle by up
 * to 7 degrees. Nearer than this to it would be no nearer to the truth. A bone of the trunk is about half as long as one of a
 * limb, so the same way on the skin is twice the share of it.
 */
export const LIMITS = {
  /** Where it begins and ends, in shares of the bone. */
  endOnLimb: 0.1,
  endOnTrunk: 0.2,
  /** Of the width in the model, in degrees round the bone: a slender body has narrower muscles, which is no error. At least one cell. */
  width: 0.15,
  cell: 6,
  /** The middle, in degrees round the bone. */
  middle: 10,
  /** At least so much of ours lies on the muscle, and covers so much of it. */
  onIt: 0.8,
  covers: 0.7,
  /** In degrees round the bone: each of its two edges, in every tenth of its way. Two cells. */
  edge: 12,
  /** Farther round a limb no muscle of ours goes, because there the limb is grown to the body. Where that of the model is so much wider that ours cannot be within the limit at both edges, the edges are not compared. */
  mostRound: 234,
} as const;

/** Taken off a difference before it is compared: a place that is computed may be a last bit off. */
const LAST_BITS = 1e-9;

const edgeFaults = (levels: readonly Level[]): string[] => levels.filter(({ model: [from, to] }) => to - from <= LIMITS.mostRound + 2 * LIMITS.edge).flatMap((level): string[] => {
  const off = edgesOff(level);
  if (off === null) return [`nothing at ${level.at.toFixed(2)}`];
  return off.some((edge) => Math.abs(edge) > LIMITS.edge) ? [`edges at ${level.at.toFixed(2)} off by ${off.join(' and ')} degrees`] : [];
});

/** What is outside the limits, in words with numbers. */
export const faultsOf = ({ part, ours, model, error, overlap, levels = [] }: Comparison): string[] => {
  const end = part === 'torso' ? LIMITS.endOnTrunk : LIMITS.endOnLimb;
  const off = (key: 'begins' | 'ends'): number => ours[key] - onSkin(model[key], part);
  const wider = ours.degrees - model.degrees;
  const isOver = (difference: number, limit: number): boolean => Math.abs(difference) - LAST_BITS > limit;
  return [
    ...(['begins', 'ends'] as const).filter((key) => isOver(off(key), end)).map((key) => `${key} ${off(key).toFixed(2)}`),
    ...(isOver(wider, Math.max(LIMITS.width * model.degrees, LIMITS.cell)) ? [`width ${wider.toFixed(0)} degrees`] : []),
    ...(isOver(error.middle, LIMITS.middle) ? [`middle ${error.middle.toFixed(0)} degrees`] : []),
    ...(overlap !== undefined && overlap.onIt < LIMITS.onIt ? [`on it ${(overlap.onIt * 100).toFixed(0)}%`] : []),
    ...(overlap !== undefined && overlap.covers < LIMITS.covers ? [`covers ${(overlap.covers * 100).toFixed(0)}%`] : []),
    ...edgeFaults(levels),
  ];
};

export const placeName = ({ id, part }: Pick<Comparison, 'id' | 'part'>): string => `${id} on ${part}`;

/** Our hip joints stand 0.085 of the height from the middle, those of the model 0.051, and E13-04 decides about them. */
const HIP = 'E13-04: our hip joints stand too far out, and what runs over them cannot lie right on both sides before that is decided';

/** The muscles that are outside the limits, and why. */
export const OUTSIDE: Readonly<Record<string, string>> = {
  'gluteus on torso': HIP,
  'gluteus on thighL': HIP,
  'hipFlexors on torso': HIP,
  'hipFlexors on thighL': HIP,
};
