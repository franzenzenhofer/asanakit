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

/** How many letters to add, drop, change or swap with their neighbour to get from one word to the other. */
export const editDistance = (from: string, to: string): number => {
  // The cell of a row and a column is the distance between the first letters of both words, that many of each.
  const rows: number[][] = [Array.from({ length: to.length + 1 }, (_, column) => column)];
  const cell = (row: number, column: number): number => rows[row]?.[column] ?? Infinity;
  for (let i = 1; i <= from.length; i += 1) {
    rows.push([i]);
    for (let j = 1; j <= to.length; j += 1) {
      const change = cell(i - 1, j - 1) + (from[i - 1] === to[j - 1] ? 0 : 1);
      const isSwap = from[i - 1] === to[j - 2] && from[i - 2] === to[j - 1];
      const swap = isSwap ? cell(i - 2, j - 2) + 1 : Infinity;
      rows[i]?.push(Math.min(cell(i - 1, j) + 1, cell(i, j - 1) + 1, change, swap));
    }
  }
  return cell(from.length, to.length);
};

/** The words of a list a misspelled word may stand for. One letter in three may be wrong, not more. */
const closest = (word: string, words: readonly string[]): readonly string[] => {
  const meant = plain(word);
  const near = words
    .map((candidate) => ({ candidate, name: plain(candidate) }))
    .map(({ candidate, name }) => ({ candidate, distance: editDistance(meant, name), limit: Math.floor(Math.max(meant.length, name.length) / 3) }))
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
