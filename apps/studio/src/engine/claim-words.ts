/** What a pose says must be true of it, in the words of a teacher, for the moment when a change has made it false. */
import { completePose, validatePose, type Expectation, type Finding, type LandmarkId, type PoseSpecInput, type RelationId } from '@franzenzenhofer/asanakit-engine';

const CENTRE: Partial<Record<LandmarkId, string>> = {
  hipCenter: 'hips', waist: 'waist', chest: 'chest', neckBase: 'neck', headCenter: 'head', headTop: 'top of the head',
};

/** Without the side. A finger and the hand are one here, and so are the toes and the foot. */
const ONE_SIDE: Readonly<Record<string, string>> = {
  shoulder: 'shoulder', elbow: 'elbow', wrist: 'wrist', handTip: 'hand', hipJoint: 'hip', knee: 'knee', ankle: 'ankle', toe: 'foot',
};

const pointName = (point: LandmarkId): string => {
  const centre = CENTRE[point];
  if (centre !== undefined) return centre;
  const name = ONE_SIDE[point.slice(0, -1)];
  if (name === undefined) throw new Error(`"${point}" has no name for a teacher`);
  return `${point.endsWith('L') ? 'left' : 'right'} ${name}`;
};

type Words<Value> = (value: Value) => string;

/** Two points. `of` a pair such as both wrists is one word: "the wrists". */
const both = ([one, other]: readonly [LandmarkId, LandmarkId]): string => {
  const [first, second] = [pointName(one), pointName(other)];
  const isPair = one.slice(0, -1) === other.slice(0, -1);
  if (!isPair) return `the ${first} and the ${second}`;
  const name = first.replace(/^(left|right) /, '');
  return `the ${name === 'foot' ? 'feet' : `${name}s`}`;
};

/** One line for each relation of the format. A new one does not compile without its words. */
const WORDS: { readonly [Id in RelationId]: Words<NonNullable<Expectation[Id]>> } = {
  touch: (pair) => `${both(pair)} no longer touch`,
  apart: (pair) => `${both(pair)} are too near to each other`,
  onFloor: (point) => `the ${pointName(point)} is no longer on the floor`,
  offFloor: (point) => `the ${pointName(point)} is too near to the floor`,
  level: (pair) => `${both(pair)} are no longer level`,
  stacked: ([upper, lower]) => `the ${pointName(upper)} is no longer over the ${pointName(lower)}`,
  straight: (joint) => `the ${pointName(joint)} is no longer straight`,
  bent: (joint) => `the ${pointName(joint)} is no longer bent enough`,
  twist: () => 'the chest is no longer turned far enough',
  faces: (way) => `the chest no longer faces ${way}`,
};

const wordsFor = <Id extends RelationId>(relation: Id, claim: Expectation): string => {
  const value = claim[relation];
  if (value === undefined) throw new Error(`the claim has no "${relation}"`);
  return (WORDS[relation] as Words<typeof value>)(value);
};

/** The words for a claim that is false, or undefined for any other finding of lint. */
export const claimWords = (finding: Finding): string | undefined => {
  if (finding.code === 'expect-false') return wordsFor(finding.relation, finding.claim);
  if (finding.code === 'expect-order') return `the ${pointName(finding.upper)} is no longer above the ${pointName(finding.lower)}`;
  return undefined;
};

/** Everything that this asana asks for and does not have now, as one sentence, or undefined when it has all of it. */
export const lostClaims = (pose: PoseSpecInput): string | undefined => {
  const words = validatePose(completePose(pose)).flatMap((finding) => claimWords(finding) ?? []);
  return words.length === 0 ? undefined : `Different from what this asana asks for: ${words.join('; ')}.`;
};
