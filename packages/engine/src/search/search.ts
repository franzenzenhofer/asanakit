import type { PoseSpec } from '../format/index.js';
import { editDistance } from '../format/nearest.js';
import { spellingsOf, type Spelling, type Spellings } from './spelling.js';

/** What a pose is found by. */
export type SearchablePose = Pick<PoseSpec, 'id' | 'name' | 'sanskrit' | 'translation' | 'aliases' | 'tags'>;

interface Fields {
  readonly names: readonly Spellings[];
  readonly others: readonly Spellings[];
}

/** In a shorter word, one other letter makes another word: crow and cow. */
const SHORTEST_WORD_WITH_A_SLIP = 5;

/** A pose is never changed in place, so its folded names stay true, and only the first key stroke folds them. */
const folded = new WeakMap<SearchablePose, Fields>();

const spell = (texts: readonly (string | undefined)[]): readonly Spellings[] =>
  texts.flatMap((text) => (text === undefined ? [] : [spellingsOf(text)]));

const fieldsOf = (pose: SearchablePose): Fields => {
  const known = folded.get(pose);
  if (known !== undefined) return known;
  const { id, name, sanskrit, translation, aliases, tags } = pose;
  const fields = { names: spell([name, sanskrit, ...aliases, id]), others: spell([translation, ...tags]) };
  folded.set(pose, fields);
  return fields;
};

/** Every translation and tag comes after every name. */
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

/** Smaller is better: the place counts first, then whether it is spelled as typed. */
const rankIn = (texts: readonly Spellings[], query: Spellings): number =>
  Math.min(...texts.flatMap(({ typed, sound }) => [2 * placeIn(typed, query.typed), 2 * placeIn(sound, query.sound) + 1]));

const rankOf = (pose: SearchablePose, query: Spellings): number => {
  const { names, others } = fieldsOf(pose);
  const rank = rankIn(names, query);
  return rank < Infinity ? rank : 2 * PLACES_IN_A_NAME + rankIn(others, query);
};

const isNearly = (word: string, meant: string): boolean =>
  meant.startsWith(word)
  || (word.length >= SHORTEST_WORD_WITH_A_SLIP && Math.abs(word.length - meant.length) <= 1 && editDistance(word, meant) <= 1);

const isFoundWithSlips = (pose: SearchablePose, query: Spellings): boolean =>
  fieldsOf(pose).names.some(({ sound }) => query.sound.words.every((word) => sound.words.some((meant) => isNearly(word, meant))));

/**
 * The poses a query finds, best first: a pose whose whole name is the query, then a name that starts with it, has a
 * later word that starts with it, contains it, or has all its words apart, and last a translation or a tag.
 * Among equals the spelling that was typed goes first, then the order the poses came in.
 *
 * Names are `name`, `sanskrit`, `aliases` and `id`. Accents and the usual ways to spell a sound do not count. Only when
 * nothing is found, one slip in each longer word is forgiven. An empty query finds every pose.
 */
export const searchPoses = <P extends SearchablePose>(query: string, poses: readonly P[]): readonly P[] => {
  const wanted = spellingsOf(query);
  if (wanted.typed.words.length === 0) return poses;
  const found = poses.map((pose) => ({ pose, rank: rankOf(pose, wanted) })).filter(({ rank }) => rank < Infinity);
  if (found.length === 0) return poses.filter((pose) => isFoundWithSlips(pose, wanted));
  return found.sort((a, b) => a.rank - b.rank).map(({ pose }) => pose);
};
