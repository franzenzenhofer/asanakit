/*
 * What an entry of `expect` can say about a figure, and the limit each relation has. The schema, the check of lint and
 * the sentences about a false claim all read this one table.
 */

/** The two limits an entry can carry: at most so much, or at least so much. */
export type LimitKey = 'within' | 'atLeast';

export interface RelationLimit {
  readonly key: LimitKey;
  /** Lengths are statures and grow with the scale of the figure. Angles are degrees. */
  readonly unit: 'stature' | 'degree';
  /** The limit of an entry that gives none. Without it the entry must give one. */
  readonly usual?: number;
}

/**
 * How much air, in statures, may be under a part of the body that lies on the floor: 0.02, three centimetres under a person. Flesh and mat give
 * by about one, and whole degrees and a rig without fingers miss by the rest. One number for everything that asks whether something
 * touches the floor: the figure as a whole, `contact`, and `onFloor`.
 */
export const TOUCHES_FLOOR = 0.02;

/** The ways a part can point, seen from above and counted from where the figure faces. */
export const WAYS = ['forward', 'backward', 'leftward', 'rightward'] as const;

export type Way = (typeof WAYS)[number];

export const RELATION_IDS = [
  'touch', 'apart', 'onFloor', 'offFloor', 'level', 'stacked', 'straight', 'bent', 'twist', 'faces', ...WAYS,
] as const;

export type RelationId = (typeof RELATION_IDS)[number];

/** In the library the leg of a balance is within 13 degrees of its way. A leg that should go sideways and goes half forward is not. */
const POINTS: RelationLimit = { key: 'within', unit: 'degree', usual: 20 };

/** Section 8 of the spec gives the same numbers and says why. `twist` carries its limit itself, `faces` has a fixed one. */
export const RELATION_LIMITS: Readonly<Record<RelationId, RelationLimit | undefined>> = {
  touch: { key: 'within', unit: 'stature', usual: 0.05 },
  apart: { key: 'atLeast', unit: 'stature' },
  onFloor: { key: 'within', unit: 'stature', usual: TOUCHES_FLOOR },
  offFloor: { key: 'atLeast', unit: 'stature', usual: 0.05 },
  level: { key: 'within', unit: 'stature', usual: 0.03 },
  stacked: { key: 'within', unit: 'stature', usual: 0.05 },
  straight: { key: 'within', unit: 'degree', usual: 10 },
  bent: { key: 'atLeast', unit: 'degree', usual: 30 },
  twist: undefined,
  faces: undefined,
  forward: POINTS,
  backward: POINTS,
  leftward: POINTS,
  rightward: POINTS,
};

/** The limits of an angle in an entry. Less than a degree is a length that was written by mistake. */
export const BEND_LIMITS = { min: 1, max: 180 } as const;

/** The joints that only bend, by the landmark that sits on them. */
export const HINGE_LANDMARKS = ['kneeL', 'kneeR', 'elbowL', 'elbowR'] as const;

export type HingeLandmark = (typeof HINGE_LANDMARKS)[number];

/** Where the front of the trunk can look. */
export const FACINGS = ['up', 'down'] as const;

export type Facing = (typeof FACINGS)[number];
