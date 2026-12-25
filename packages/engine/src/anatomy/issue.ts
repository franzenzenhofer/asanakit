import type { BoneId, LandmarkId, Side } from '../core/types.js';
import type { BodySide } from '../format/vocabulary.js';
import type { Channel } from './rom.js';

/** Everything lint can find. A new code needs its data in `IssueData` and its sentence in `issue-message.ts`. */
export const ISSUE_CODES = [
  'joint-range',
  'joint-cannot',
  'cervical-rotation',
  'cervical-bend',
  'below-ground',
  'no-ground-contact',
  'contact-off-ground',
  'side-missing',
  'side-needless',
] as const;

export type IssueCode = (typeof ISSUE_CODES)[number];

/** A joint that turned further than it can. All angles are in degrees, not rounded, signed like the channel. */
export interface AngleData {
  /** The bone the joint moves: the shin for the knee. `jointName` gives the joint its name. */
  readonly bone: BoneId;
  readonly side: Side;
  readonly channel: Channel;
  readonly measured: number;
  /** The end of the range that was passed. */
  readonly limit: number;
  /** How far past the limit, never negative. */
  readonly beyond: number;
}

/**
 * The head against the chest. The angle is what the bones `neck` and `head` do together, and the limit is what both
 * can do together, so neither is found at one bone. A bend is positive forward and to the left.
 */
export interface NeckData extends AngleData {
  readonly bone: 'neck';
  readonly side: 'center';
}

/** A point of the body that is not where the ground is. */
export interface GroundData {
  /** The point that should touch: the declared contact, or else the lowest named point of the figure. */
  readonly landmark: LandmarkId;
  readonly side: Side;
  /** The distance in units of the figure's height at scale 1, never negative. The code says which way. */
  readonly gap: number;
}

/** A figure that is not the same on both sides. */
export interface AsymmetryData {
  /** The point that is farthest from where the mirror image of the figure has it. */
  readonly landmark: LandmarkId;
  readonly side: Side;
  /** In units of the figure's height at scale 1, never negative. */
  readonly distance: number;
}

/** What each code measures. */
export interface IssueData {
  'joint-range': AngleData;
  /** A movement the joint does not have at all, so its limit is 0. */
  'joint-cannot': AngleData;
  'cervical-rotation': NeckData;
  'cervical-bend': NeckData;
  /** The gap is how deep the figure sinks. */
  'below-ground': GroundData;
  /** The gap is how high the figure floats. */
  'no-ground-contact': GroundData;
  /** The gap is how high the contact point is above the lowest point of the figure. */
  'contact-off-ground': GroundData;
  /** The pose has no `shows`, and its figure has a left and a right side. */
  'side-missing': AsymmetryData;
  /** The pose has `shows`, and its figure is the same on both sides. */
  'side-needless': { readonly shows: BodySide };
}

/** An error is a body that cannot exist, or a pose that says something wrong about itself. A warning is a body that few people have. */
export type Severity = 'error' | 'warning';

/** What a check found, as data. `code` tells which data there is. Does not compile while a code has no data. */
export type Finding = {
  readonly [Code in IssueCode]: { readonly code: Code; readonly severity: Severity } & IssueData[Code];
}[IssueCode];

/** A finding with the English sentence that lint prints. */
export type Issue = Finding & { readonly message: string };
