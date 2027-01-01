import type { BoneId, LandmarkId } from '../core/types.js';
import type { ContentHash } from './hash.js';
import type { MuscleEntry } from './muscle-entry.js';
import type { LimitKey, RelationId } from './relations.js';
import type { MuscleId } from './vocabulary.js';

/** The way to a value in a document: keys of maps, and numbers of list entries counted from 0. */
export type Path = readonly (string | number)[];

/** What may stand at a place of a document, as data. */
export type Allowed =
  | { readonly what: 'number'; readonly whole: boolean; readonly min?: number; readonly max?: number }
  | { readonly what: 'text'; readonly mayBeEmpty: boolean }
  | { readonly what: 'id' }
  /** The hash of a document: `sha256:` and 64 lowercase hexadecimal digits. */
  | { readonly what: 'hash' }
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

/** A document that a problem is about. */
export interface DocumentRef {
  readonly kind: string;
  readonly id: string;
}

/** What each code of a problem knows. A new code needs its data here and its sentence in `problem-message.ts`. */
export interface ProblemData {
  // The text itself
  /** Bytes that are no character in UTF-8. */
  'not-utf-8': object;
  'yaml-syntax': { readonly reason: SyntaxReason };
  'yaml-version': { readonly received: string };
  'several-documents': object;
  /** A line `...` after a document of a file with several, where only a line `---` stands between two. */
  'end-mark': object;
  'empty-text': object;
  'no-map': object;
  anchor: object;
  alias: object;
  tag: object;
  'merge-key': object;
  /** Half of a character that needs two UTF-16 units, as an escape in a text can make it. */
  'half-character': object;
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
  /** A text with a character that XML, and so a picture, cannot hold. `character` is its number, such as `U+0000`. */
  'character-forbidden': { readonly character: string };
  /** `nearest` holds the id this text would make, if it makes one. */
  'not-an-id': { readonly received: string; readonly nearest: readonly string[] };
  /** A text that is no `sha256:` with 64 lowercase hexadecimal digits. */
  'not-a-hash': { readonly received: string };
  /** A text that is no day of the calendar as `YYYY-MM-DD`. */
  'not-a-date': { readonly received: string };
  'wrong-length': { readonly received: number; readonly allowed: Allowed };

  // Values that contradict each other
  'joint-and-aim': { readonly bone: BoneId };
  'azimuth-at-pole': { readonly bone: BoneId; readonly azimuth: number; readonly elevation: number };
  'axis-twice': { readonly names: readonly [string, string] };
  /** A list of muscles has `muscle` twice: as `first`, and then as `entry`. Each of them means both sides or one. */
  'muscle-twice': { readonly muscle: MuscleId; readonly entry: MuscleEntry; readonly first: MuscleEntry };

  // Entries of `expect` that no figure could answer
  'not-one-relation': { readonly found: readonly RelationId[] };
  /** `limit` is the one this relation has, if it has any. */
  'limit-of-another': { readonly received: LimitKey; readonly relation: RelationId; readonly limit?: LimitKey };
  'landmark-twice': { readonly landmark: LandmarkId };
  'twist-of-zero': object;

  // Fields of a sheet that contradict each other
  /** A step names a pose that is not in the list `poses` of its sheet. `nearest` holds the ids of the list that are close to it. */
  'pose-not-in-sheet': { readonly received: string; readonly nearest: readonly string[] };
  /** The list `poses` of a sheet has two entries with this id. */
  'pose-twice': { readonly pose: string };
  /** A step is held for so many breaths or for so many seconds. */
  'count-and-seconds': object;

  /** On paper: the sheet asks for `wanted` pages at most and has `needed` at least, then with so many figures in a row. */
  'too-many-pages': { readonly wanted: number; readonly needed: number; readonly columns: number };

  // The list of a collection or a backup, and the documents of its file
  /** The list `items` names this document twice. */
  'item-twice': DocumentRef;
  /** A collection or a backup after the first document of a file. */
  'header-not-first': { readonly kind: string };
  /** Two documents of a file are the same thing, and nothing says why. `first` is the number of the one that counts. */
  'document-twice': DocumentRef & { readonly first: number };
  /** The list names a document that is not in the file. */
  'document-missing': DocumentRef;
  /** The document in the file has the hash `found` and not the one the list says. */
  'document-changed': DocumentRef & { readonly hash: ContentHash; readonly found: ContentHash };
  /** There are several versions of the document, and nothing says by hash which one is meant. */
  'which-version': DocumentRef;
  /** A document of the file that the list does not name, and that no other document names by its hash. */
  'document-not-listed': DocumentRef;
  /** A backup without the base of a variation. Without `hash` the variation does not say which exact base it means. */
  'base-not-in-file': { readonly base: string; readonly hash?: ContentHash };

  // Documents among each other
  /** A sheet that should be drawn only names this pose. */
  'pose-not-carried': { readonly pose: string };
  /** A sheet names a pose that nobody has. */
  'unknown-pose': { readonly pose: string };
  /** A sheet outside a library does not say which exact pose it means. `found` is the hash of the pose there is, if one is at hand. */
  'pose-not-pinned': { readonly pose: string; readonly found?: ContentHash };
  /** The sheet was made with the pose with `hash`, and the pose has the hash `found`. */
  'pose-changed': { readonly pose: string; readonly hash: ContentHash; readonly found: ContentHash };
  /** A step asks for a side of a pose that has no `shows`. */
  'pose-without-side': { readonly section: string; readonly step: number; readonly pose: string };
  /** A pose names a counterpose that is not among the poses it is checked with. */
  'unknown-counterpose': { readonly pose: string };
  /** A variation where only a whole pose can be read, because its base is not at hand. */
  'base-needed': object;
  /** A variation names a base nobody has. */
  'unknown-base': { readonly base: string };
  /** The base is a variation itself, of `itsBase`. */
  'base-is-variation': { readonly base: string; readonly itsBase: string };
  /** A variation outside a library does not say which exact base it means. `found` is the hash of the base there is, if one is at hand. */
  'base-not-pinned': { readonly base: string; readonly found?: ContentHash };
  /** The variation was made for the base with `hash`, and the base has the hash `found`. */
  'base-changed': { readonly base: string; readonly hash: ContentHash; readonly found: ContentHash };
  /** A file of a library that was built at once names this pose by a hash, which only `readLibrary` can compare. */
  'hash-not-compared': { readonly id: string };
  'duplicate-id': { readonly kind: string; readonly id: string; readonly firstFile: string };
  'no-library-file': object;
}

export type ProblemCode = keyof ProblemData;

/** What is wrong, as data. `code` tells which data there is. */
export type Fault = { readonly [Code in ProblemCode]: { readonly code: Code } & ProblemData[Code] }[ProblemCode];

/** Where it is wrong. Only a document that was read from a text has lines. Both numbers count from 1, in the whole file. */
export interface Place {
  /** The file, when a whole library was read. The name of a single document stands in the error itself. */
  readonly file?: string;
  /** Which document of a file with several, counted from 1. */
  readonly document?: number;
  readonly path: Path;
  readonly line?: number;
  readonly column?: number;
}

/** One thing that is wrong with a document: the data for a program, and one English line made from it for a person. */
export type Problem = Fault & Place & { readonly message: string };
