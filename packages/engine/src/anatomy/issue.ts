import type { BoneId, LandmarkId, Side } from '../core/types.js';
import type { Expectation } from '../format/expect.js';
import type { RelationId } from '../format/relations.js';
import type { BodySide } from '../format/vocabulary.js';
import type { Channel } from './rom.js';

/** Everything lint can find. A new code needs its data in `IssueData` and its sentence in `issue-message.ts`. */
export const ISSUE_CODES = [
  'joint-range',
  'joint-cannot',
  'leg-turned-out',
  'cervical-rotation',
  'cervical-bend',
  'below-ground',
  'no-ground-contact',
  'contact-off-ground',
  'expect-false',
  'expect-order',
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

/** An entry of `expect`, and where it stands in the list, counted from 0. */
export interface ClaimData {
  readonly index: number;
  readonly claim: Expectation;
}

/** A claim of `expect` that the figure does not keep. */
export interface ExpectData extends ClaimData {
  readonly relation: RelationId;
  /**
   * What the figure has instead: a distance or a height in units of its height at scale 1, or degrees for `straight`,
   * `bent`, `twist`, `faces` and the four ways, such as `forward`. For `faces` it is the angle between the front of the trunk and the way it should look.
   * Null for `twist` and `faces` where the figure has nothing to measure them by: the shoulders are on the line of the trunk,
   * and for a way where the one landmark is straight over the other.
   */
  readonly measured: number | null;
  /** The most or the least that would do, in the same unit, already multiplied by the scale of the figure. */
  readonly limit: number;
}

/** A `stacked` whose first landmark is not the higher one. */
export interface OrderData extends ClaimData {
  readonly upper: LandmarkId;
  readonly lower: LandmarkId;
  /** How far `upper` is below `lower`, in units of the figure's height at scale 1, never negative. */
  readonly drop: number;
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
  /** A folded leg turned out further than its hip goes alone: `folded-leg.ts`. The bone is the thigh and the limit the one of the hip. */
  'leg-turned-out': AngleData;
  'cervical-rotation': NeckData;
  'cervical-bend': NeckData;
  /** The gap is how deep the figure sinks. */
  'below-ground': GroundData;
  /** The gap is how high the figure floats. */
  'no-ground-contact': GroundData;
  /** The gap is how high the contact point is above the lowest point of the figure. */
  'contact-off-ground': GroundData;
  'expect-false': ExpectData;
  'expect-order': OrderData;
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
