import { jointsOfBone } from '../core/skeleton.js';
import { BONE_IDS, LANDMARK_IDS, sideOf, type BoneId, type LandmarkId } from '../core/types.js';

/** More words than this at the same distance are a guess and no help. */
const MOST_WORDS = 3;

/** `Left_Knee`, `kneeLeft` and `kneeL` are one word: only letters and digits count, and the side stands at the end. */
const plain = (word: string): string => word
  .toLowerCase()
  .replace(/[^a-z0-9]/g, '')
  .replace(/^(left|right)(.+)$/, '$2$1')
  .replace(/(.)left$/, '$1l')
  .replace(/(.)right$/, '$1r');

/** What it costs to begin at each letter of a word: nothing at the first, and one more for every letter that is left out. */
const fromTheFirst = (word: string): readonly number[] => Array.from({ length: word.length + 1 }, (_, letter) => letter);

const at = (row: readonly number[], column: number): number => row[column] ?? Infinity;

/** The distances with `i` letters of the one word, made from those with one letter less, `above`, and two less, `before`. */
const nextRow = ([from, to]: readonly [string, string], i: number, above: readonly number[], before: readonly number[]): readonly number[] => {
  const row = [i];
  for (let j = 1; j <= to.length; j += 1) {
    const change = at(above, j - 1) + (from[i - 1] === to[j - 1] ? 0 : 1);
    const isSwap = i > 1 && j > 1 && from[i - 1] === to[j - 2] && from[i - 2] === to[j - 1];
    row.push(Math.min(at(above, j) + 1, at(row, j - 1) + 1, change, isSwap ? at(before, j - 2) + 1 : Infinity));
  }
  return row;
};

/**
 * How many letters to add, drop, change or swap with their neighbour to get from one word to the other as far as each of
 * its letters: to none of them, to the first, to the first two, and last to the whole word. `begin` says what it costs to
 * begin later in the other word. The answer is empty when every number is more than `most`, which a few letters show.
 */
export const distancesAlong = (from: string, to: string, begin = fromTheFirst(to), most = Infinity): readonly number[] => {
  let before: readonly number[] = [];
  let above = begin;
  for (let i = 1; i <= from.length; i += 1) {
    const row = nextRow([from, to], i, above, before);
    // The numbers never fall from one row to the next: a swap reaches over a row, but it costs one itself.
    if (Math.min(...row) > most) return [];
    [before, above] = [above, row];
  }
  return above;
};

export const editDistance = (from: string, to: string): number => distancesAlong(from, to).at(-1) ?? Infinity;

/** One letter in three may be wrong, not more: with more, most words are near to some other. */
export const mostWrongLetters = (letters: number): number => Math.floor(letters / 3);

/** The words of a list a misspelled word may stand for. */
const closest = (word: string, words: readonly string[]): readonly string[] => {
  const meant = plain(word);
  const near = words
    .map((candidate) => ({ candidate, name: plain(candidate) }))
    .map(({ candidate, name }) => ({ candidate, distance: editDistance(meant, name), limit: mostWrongLetters(Math.max(meant.length, name.length)) }))
    .filter(({ distance, limit }) => distance <= limit);
  const best = Math.min(...near.map(({ distance }) => distance));
  const found = near.filter(({ distance }) => distance === best).map(({ candidate }) => candidate);
  return found.length > MOST_WORDS ? [] : found;
};

/** The bones that turn at a landmark: the shin for the knee. The toes turn nothing, so it is the foot they end. */
const bonesAt = (landmark: string): readonly string[] => {
  const turning = BONE_IDS.filter((bone) => jointsOfBone(bone).base === landmark);
  return turning.length > 0 ? turning : BONE_IDS.filter((bone) => jointsOfBone(bone).tip === landmark);
};

const landmarksOf = (bone: string): readonly string[] =>
  BONE_IDS.filter((id) => id === bone).flatMap((id) => {
    const { base, tip } = jointsOfBone(id);
    return [tip, base].filter((landmark) => landmark !== null);
  });

/**
 * `joints` wants bones and `contact` wants landmarks, and people mix them up: they say knee and
 * mean the shin. So a word of one list leads to its neighbours on the body in the other.
 */
const neighbours = (word: string, words: readonly string[]): readonly string[] => {
  const isNamed = (id: BoneId | LandmarkId): boolean =>
    plain(id) === plain(word) || (sideOf(id) !== 'center' && plain(id.slice(0, -1)) === plain(word));
  const known = [...BONE_IDS, ...LANDMARK_IDS].filter(isNamed);
  const found = [...new Set(known.flatMap((id) => [...bonesAt(id), ...landmarksOf(id)]))].filter((id) => words.includes(id));
  return found.length > MOST_WORDS ? [] : found;
};

/** The words that were probably meant, best first; none when nothing is near enough. */
export const nearestWords = (word: string, words: readonly string[]): readonly string[] => {
  const same = words.filter((candidate) => plain(candidate) === plain(word));
  if (same.length > 0) return same;
  const near = neighbours(word, words);
  return near.length > 0 ? near : closest(word, words);
};

/** The id a text makes: "Urdhva Hastāsana" is urdhva-hastasana. None when no letter is left. */
export const idsFrom = (text: string): readonly string[] => {
  const id = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return id === '' ? [] : [id];
};
