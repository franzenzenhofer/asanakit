import { editDistance } from '../format/nearest.js';
import { byDistance } from './closest.js';
import { foldAll, type Fields, type SearchablePose } from './fields.js';
import { spellingsOf, type Spelling, type Spellings } from './spelling.js';

/** In a shorter word, one other letter makes another word: crow and cow. */
const SHORTEST_WORD_WITH_A_SLIP = 5;

/** Every translation, family and tag comes after every name. */
const PLACES_IN_A_NAME = 5;

/** Where a query stands in a text, 0 for the best place. */
const placeIn = (text: Spelling, query: Spelling): number => {
  const [all = ''] = text.tails;
  const [asked = ''] = query.tails;
  if (all === asked) return 0;
  if (all.startsWith(asked)) return 1;
  if (text.tails.some((tail) => tail.startsWith(asked))) return 2;
  if (all.includes(asked)) return 3;
  return query.words.every((word) => text.words.some((other) => other.startsWith(word))) ? 4 : Infinity;
};

/** How well a query fits. Smaller is better, and the first number counts first. */
interface Fit {
  /** The place, then whether it is spelled as typed. */
  readonly rank: number;
  /** 1 when query and text both end with a stage and it is not the same one: I is the beginning of II, and not meant. */
  readonly otherStage: 0 | 1;
  /** The letters of the text that the query does not have. */
  readonly missing: number;
}

const compare = (one: Fit, other: Fit): number =>
  one.rank - other.rank || one.otherStage - other.otherStage || one.missing - other.missing;

/** By sound every stage is a number: I, A and one are 1. */
const stageOf = ({ words }: Spelling): string | undefined => words.at(-1)?.match(/^\d+$/)?.[0];

const otherStageIn = (text: Spelling, query: Spelling): 0 | 1 => {
  const [has, asked] = [stageOf(text), stageOf(query)];
  return has !== undefined && asked !== undefined && has !== asked ? 1 : 0;
};

const missingIn = ({ tails: [all = ''] }: Spelling, { tails: [asked = ''] }: Spelling): number => all.length - asked.length;

const fitsIn = (texts: readonly Spellings[], query: Spellings, first: number): readonly Fit[] => texts.flatMap(({ typed, sound }) => {
  // By sound, where Warrior III is as long as Warrior I.
  const missing = missingIn(sound, query.sound);
  const otherStage = otherStageIn(sound, query.sound);
  return [
    { rank: first + 2 * placeIn(typed, query.typed), otherStage, missing },
    { rank: first + 2 * placeIn(sound, query.sound) + 1, otherStage, missing },
  ];
}).filter(({ rank }) => rank < Infinity);

/** The best fit of a pose, or none when the query does not find it. */
const fitOf = ({ names, others }: Fields, query: Spellings): Fit | undefined => {
  const inNames = fitsIn(names, query, 0);
  const fits = inNames.length > 0 ? inNames : fitsIn(others, query, 2 * PLACES_IN_A_NAME);
  return fits.toSorted(compare)[0];
};

const isNearly = (word: string, meant: string): boolean =>
  meant.startsWith(word)
  || (word.length >= SHORTEST_WORD_WITH_A_SLIP && Math.abs(word.length - meant.length) <= 1 && editDistance(word, meant) <= 1);

const isFoundWithSlips = ({ names }: Fields, query: Spellings): boolean =>
  names.some(({ sound }) => query.sound.words.every((word) => sound.words.some((meant) => isNearly(word, meant))));

/**
 * The poses a query finds, best first: a pose whose whole name is the query, then a name that starts with it, has a
 * later word that starts with it, contains it, or has all its words apart, and last a translation, a family or a tag.
 * Among equals the spelling that was typed goes first, then every stage but another one than the query ends with, then the name
 * of which least is missing, then the order the poses came in.
 *
 * Names are `name`, `sanskrit`, `aliases` and `id`. Accents and the usual ways to spell a sound do not count. Only when
 * nothing is found, one slip in each longer word is forgiven, and the closest name goes first. An empty query finds every pose.
 */
export const searchPoses = <P extends SearchablePose>(query: string, poses: readonly P[]): readonly P[] => {
  const wanted = spellingsOf(query);
  if (wanted.typed.words.length === 0) return poses;
  const folded = foldAll(poses);
  const found = folded.flatMap(({ pose, fields }) => {
    const fit = fitOf(fields, wanted);
    return fit === undefined ? [] : [{ pose, fit }];
  });
  if (found.length === 0) return byDistance(wanted, folded.filter(({ fields }) => isFoundWithSlips(fields, wanted)));
  return found.sort((one, other) => compare(one.fit, other.fit)).map(({ pose }) => pose);
};
