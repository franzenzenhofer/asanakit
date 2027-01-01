/** The ready variations of an asana that is being changed: which there are, and what becomes of the asana when one is taken. */
import { completePose, diffPoses, isSymmetric, mirrorPose, type ComparedFields, type HistoryField, type PoseSpec, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { variationsOf, type Related } from './variations.js';

export interface ReadyVariation extends Pick<Related, 'id' | 'view' | 'origin'> {
  /** What the open asana was made from. */
  readonly isOriginal: boolean;
}

interface OpenAsana {
  readonly id: string;
  /** What it was made from, in exactly that version: the one that has its id now can be another. */
  readonly base: PoseSpecInput | undefined;
  readonly own: readonly Related[];
}

/** The original first, then the others that were made from it, those of the teacher last. */
export const readyVariations = ({ id, base, own }: OpenAsana): readonly ReadyVariation[] => [
  ...(base === undefined ? [] : [{ id: base.id, view: { pose: completePose(base) }, origin: 'library' as const, isOriginal: true }]),
  ...variationsOf(base?.id ?? id, own).filter((other) => other.id !== id).map((other) => ({ ...other, isOriginal: false })),
];

/** The fields that somebody writes. All others belong to the drawing. */
const WORDS = [
  'sanskrit', 'translation', 'aliases', 'family', 'difficulty', 'description', 'tags', 'breath', 'drishti', 'cues',
  'counterposes', 'cautions', 'modifications', 'references', 'source',
] as const satisfies readonly (keyof ComparedFields)[];

const HISTORY = ['derivedFrom', 'updated', 'by', 'review'] as const satisfies readonly HistoryField[];

const isSame = (one: unknown, other: unknown): boolean => JSON.stringify(one) === JSON.stringify(other);

const isOfOtherProgram = (key: string): boolean => key.startsWith('x-');

/** Those of the document that it has, and `undefined` for one it has not: that takes away what the variation has there. */
const pick = (pose: PoseSpecInput, keys: readonly string[]): Partial<PoseSpecInput> =>
  Object.fromEntries(keys.map((key) => [key, pose[key as keyof PoseSpecInput]]));

/**
 * The open asana as this variation is: its figure, its props, its view, and its words. The asana stays itself, with its id, its
 * name and its history. What the teacher wrote stays too: that is what neither the original nor a ready variation says, so the
 * words of the variation that was taken before do not count for it. `known` are all of them.
 */
export const takeVariation = (pose: PoseSpecInput, variation: PoseSpec, known: readonly PoseSpec[]): PoseSpecInput => {
  const whole = completePose(pose);
  const written = WORDS.filter((field) => known.every((other) => !isSame(other[field], whole[field])));
  const taken = Object.fromEntries(Object.entries(variation).filter(([key]) => !isOfOtherProgram(key))) as unknown as PoseSpecInput;
  return { ...taken, ...pick(pose, ['id', 'name', ...HISTORY, ...written, ...Object.keys(pose).filter(isOfOtherProgram)]) };
};

const isWord = (field: string): boolean => field === 'id' || field === 'name' || WORDS.some((word) => word === field);

/** Whether the pictures of both are the same. What an asana says of itself is in no picture, and some of it leaves with a change. */
export const looksLike = (one: PoseSpec, other: PoseSpec): boolean =>
  diffPoses(one, other).every((difference) => difference.type === 'field' && (difference.field === 'expect' || isWord(difference.field)));

export const hasSides = (pose: PoseSpecInput): boolean => !isSymmetric(completePose(pose));

/** Left becomes right, in the figure, its props and what is said about its sides. The words stay as they are. */
export const mirrored = (pose: PoseSpecInput): PoseSpecInput => mirrorPose(pose);
