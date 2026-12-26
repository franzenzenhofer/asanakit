import { distancesAlong, editDistance, mostWrongLetters } from '../format/nearest.js';
import { foldAll, type Folded, type SearchablePose } from './fields.js';
import { spellingsOf, type Spelling, type Spellings } from './spelling.js';

/** How far a query is from a name. Fewer is closer, and the first number counts first. */
interface Distance {
  /** The wrong letters up to where the query ends, from the word of the name on that fits best. */
  readonly wrong: number;
  /** The letters between the query and the whole name, which tell Tree Pose from Handstand, the "Downward-Facing Tree". */
  readonly whole: number;
}

const FAR: Distance = { wrong: Infinity, whole: Infinity };

const compare = (one: Distance, other: Distance): number => one.wrong - other.wrong || one.whole - other.whole;

const closer = (one: Distance, other: Distance): Distance => (compare(other, one) < 0 ? other : one);

/** What it costs to begin at each letter of a name: nothing at the beginning of a word. It runs for every name at every key stroke. */
const fromAnyWord = ({ tails }: Spelling): readonly number[] => {
  const costs: number[] = [];
  tails.forEach((tail, word) => {
    const next = tails[word + 1] ?? '';
    for (let letter = 0; letter < tail.length - next.length; letter += 1) costs.push(letter);
  });
  return [...costs, 0];
};

/** Nobody types a long name to its end, so a query is held against the beginning of a name, and of each later word. */
const distanceIn = (text: Spelling, query: Spelling, most: number): Distance => {
  const [asked = ''] = query.tails;
  const [all = ''] = text.tails;
  const wrong = Math.min(...distancesAlong(asked, all, fromAnyWord(text), most));
  return wrong > most ? FAR : { wrong, whole: editDistance(asked, all) };
};

const distanceOf = (name: Spellings, query: Spellings, mostIn: (query: Spelling) => number): Distance =>
  closer(distanceIn(name.typed, query.typed, mostIn(query.typed)), distanceIn(name.sound, query.sound, mostIn(query.sound)));

const anyDistance = (): number => Infinity;

/** The closest pose first, however far it is. For poses that were found, but not as they are spelled. */
export const byDistance = <P extends SearchablePose>(query: Spellings, poses: readonly Folded<P>[]): readonly P[] => poses
  .map(({ pose, fields }) => ({ pose, distance: fields.names.map((name) => distanceOf(name, query, anyDistance)).reduce(closer, FAR) }))
  .sort((one, other) => compare(one.distance, other.distance))
  .map(({ pose }) => pose);

/** A name that was perhaps meant, as it is written, and the pose that has it. */
export interface CloseName<P extends SearchablePose> {
  readonly name: string;
  readonly pose: P;
}

const thirdOf = ({ tails: [asked = ''] }: Spelling): number => mostWrongLetters(asked.length);

interface Candidate<P extends SearchablePose> extends CloseName<P> {
  readonly distance: Distance;
}

/** Every name with how far it is. Copies share most names with their original, so each is measured once. */
const measureNames = <P extends SearchablePose>(query: Spellings, poses: readonly P[]): readonly (readonly Candidate<P>[])[] => {
  const measured = new Map<string, Distance>();
  return foldAll(poses).map(({ pose, fields }) => fields.written.map(({ name, spellings }) => {
    const distance = measured.get(name) ?? distanceOf(spellings, query, thirdOf);
    measured.set(name, distance);
    return { name, pose, distance };
  }));
};

const closestOf = <P extends SearchablePose>(names: readonly Candidate<P>[]): readonly Candidate<P>[] =>
  names.filter(({ distance }) => distance.wrong < Infinity).toSorted((one, other) => compare(one.distance, other.distance)).slice(0, 1);

/**
 * The names a query may have meant, closest first, for when `searchPoses` finds nothing: "virbadrasna" is close to
 * Vīrabhadrāsana. At most one letter in three is wrong. A pose stands there once, with its closest name, and a name that
 * several poses have stands there for the first of them. The id is no name a person reads, so it does not count. An empty
 * query has no closest name.
 */
export const closestNames = <P extends SearchablePose>(query: string, poses: readonly P[]): readonly CloseName<P>[] => {
  const wanted = spellingsOf(query);
  if (wanted.typed.words.length === 0) return [];
  const near = measureNames(wanted, poses).flatMap(closestOf).sort((one, other) => compare(one.distance, other.distance));
  const once = new Map<string, CloseName<P>>();
  for (const { name, pose } of near) {
    const [sound = name] = spellingsOf(name).sound.tails;
    if (!once.has(sound)) once.set(sound, { name, pose });
  }
  return [...once.values()];
};
