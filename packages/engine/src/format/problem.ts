import type { BoneId, LandmarkId } from '../core/types.js';
import type { LimitKey, RelationId } from './relations.js';

/** The way to a value in a document: keys of maps, and numbers of list entries counted from 0. */
export type Path = readonly (string | number)[];

/** What may stand at a place of a document, as data. */
export type Allowed =
  | { readonly what: 'number'; readonly whole: boolean; readonly min?: number; readonly max?: number }
  | { readonly what: 'text'; readonly mayBeEmpty: boolean }
  | { readonly what: 'id' }
  /** A day of the calendar as `YYYY-MM-DD`. */
  | { readonly what: 'date' }
  | { readonly what: 'true-or-false' }
  | { readonly what: 'words'; readonly words: readonly string[] }
  /** With `count` it has exactly so many entries, such as the two landmarks of a relation. */
  | { readonly what: 'list'; readonly of: Allowed; readonly count?: number }
  | { readonly what: 'numbers'; readonly count: number }
  | { readonly what: 'map'; readonly keys: readonly string[] }
  /** A map whose `type` decides about its other keys: a prop or an annotation. */
  | { readonly what: 'typed-map'; readonly types: readonly string[] }
  | { readonly what: 'either'; readonly options: readonly Allowed[] };

/** Why a text is no YAML, in the terms of what its author has to do. */
export type SyntaxReason =
  | 'tab' | 'indent' | 'nested-key' | 'no-colon' | 'not-closed' | 'open-quote' | 'no-comma' | 'first-letter' | 'leftover' | 'escape' | 'other';

/** A value and what may stand in its place. A missing value and an empty one are `undefined` and `null`. */
export interface Mismatch {
  readonly received: unknown;
  readonly allowed: Allowed;
}

/** A word that is not on the list, with the words of the list that are close to it, the closest only. */
export interface UnknownWord {
  readonly received: string;
  readonly allowed: Extract<Allowed, { readonly what: 'words' }>;
  readonly nearest: readonly string[];
}

/** What each code of a problem knows. A new code needs its data here and its sentence in `problem-message.ts`. */
export interface ProblemData {
  // The text itself
  'yaml-syntax': { readonly reason: SyntaxReason };
  'yaml-version': { readonly received: string };
  'several-documents': object;
  'empty-text': object;
  'no-map': object;
  anchor: object;
  alias: object;
  tag: object;
  'merge-key': object;
  'key-no-word': object;
  'key-forbidden': object;
  /** The line on which the same key stands for the first time. */
  'key-twice': { readonly firstLine: number };

  // What the document says it is
  'wrong-version': { readonly received: unknown; readonly allowed: number };
  'wrong-kind': { readonly received: string; readonly wanted: readonly string[] };

  // Keys and values
  /** `belongs` holds the maps in which this very key is right. */
  'unknown-key': UnknownWord & { readonly belongs: readonly Path[] };
  missing: { readonly allowed: Allowed };
  'wrong-type': Mismatch;
  'unknown-word': UnknownWord;
  'out-of-range': { readonly received: number; readonly allowed: Allowed };
  'not-whole': { readonly received: number; readonly allowed: Allowed };
  'not-finite': object;
  'no-text': object;
  /** `nearest` holds the id this text would make, if it makes one. */
  'not-an-id': { readonly received: string; readonly nearest: readonly string[] };
  /** A text that is no day of the calendar as `YYYY-MM-DD`. */
  'not-a-date': { readonly received: string };
  'wrong-length': { readonly received: number; readonly allowed: Allowed };

  // Values that contradict each other
  'joint-and-aim': { readonly bone: BoneId };
  'azimuth-at-pole': { readonly bone: BoneId; readonly azimuth: number; readonly elevation: number };
  'axis-twice': { readonly names: readonly [string, string] };

  // Entries of `expect` that no figure could answer
  'not-one-relation': { readonly found: readonly RelationId[] };
  /** `limit` is the one this relation has, if it has any. */
  'limit-of-another': { readonly received: LimitKey; readonly relation: RelationId; readonly limit?: LimitKey };
  'landmark-twice': { readonly landmark: LandmarkId };
  'twist-of-zero': object;

  // Documents among each other
  'unknown-pose': { readonly section: string; readonly step: number; readonly pose: string };
  /** A step asks for a side of a pose that has no `shows`. */
  'pose-without-side': { readonly section: string; readonly step: number; readonly pose: string };
  /** A pose names a counterpose that is not among the poses it is checked with. */
  'unknown-counterpose': { readonly pose: string };
  'duplicate-id': { readonly kind: string; readonly id: string; readonly firstFile: string };
  'no-library-file': object;
}

export type ProblemCode = keyof ProblemData;

/** What is wrong, as data. `code` tells which data there is. */
export type Fault = { readonly [Code in ProblemCode]: { readonly code: Code } & ProblemData[Code] }[ProblemCode];

/** Where it is wrong. Only a document that was read from a text has lines. Both numbers count from 1. */
export interface Place {
  /** The file, when a whole library was read. The name of a single document stands in the error itself. */
  readonly file?: string;
  readonly path: Path;
  readonly line?: number;
  readonly column?: number;
}

/** One thing that is wrong with a document: the data for a program, and one English line made from it for a person. */
export type Problem = Fault & Place & { readonly message: string };
