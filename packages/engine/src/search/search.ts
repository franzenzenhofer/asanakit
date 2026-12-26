import { editDistance } from '../format/nearest.js';
import { byDistance } from './closest.js';
import { foldAll, type Fields, type SearchablePose } from './fields.js';
import { spellingsOf, type Spelling, type Spellings } from './spelling.js';

/** In a shorter word, one other letter makes another word: crow and cow. */
const SHORTEST_WORD_WITH_A_SLIP = 5;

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

const rankOf = ({ names, others }: Fields, query: Spellings): number => {
  const rank = rankIn(names, query);
  return rank < Infinity ? rank : 2 * PLACES_IN_A_NAME + rankIn(others, query);
};

const isNearly = (word: string, meant: string): boolean =>
  meant.startsWith(word)
  || (word.length >= SHORTEST_WORD_WITH_A_SLIP && Math.abs(word.length - meant.length) <= 1 && editDistance(word, meant) <= 1);

const isFoundWithSlips = ({ names }: Fields, query: Spellings): boolean =>
  names.some(({ sound }) => query.sound.words.every((word) => sound.words.some((meant) => isNearly(word, meant))));

/**
 * The poses a query finds, best first: a pose whose whole name is the query, then a name that starts with it, has a
 * later word that starts with it, contains it, or has all its words apart, and last a translation or a tag.
 * Among equals the spelling that was typed goes first, then the order the poses came in.
 *
 * Names are `name`, `sanskrit`, `aliases` and `id`. Accents and the usual ways to spell a sound do not count. Only when
 * nothing is found, one slip in each longer word is forgiven, and the closest name goes first. An empty query finds every pose.
 */
export const searchPoses = <P extends SearchablePose>(query: string, poses: readonly P[]): readonly P[] => {
  const wanted = spellingsOf(query);
  if (wanted.typed.words.length === 0) return poses;
  const folded = foldAll(poses);
  const found = folded.map(({ pose, fields }) => ({ pose, rank: rankOf(fields, wanted) })).filter(({ rank }) => rank < Infinity);
  if (found.length === 0) return byDistance(wanted, folded.filter(({ fields }) => isFoundWithSlips(fields, wanted)));
  return found.sort((a, b) => a.rank - b.rank).map(({ pose }) => pose);
};
