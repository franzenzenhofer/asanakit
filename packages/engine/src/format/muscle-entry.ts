import { BODY_SIDES, MUSCLE_IDS, type BodySide, type MuscleId } from './vocabulary.js';

/*
 * How a pose names a muscle: by its id for both sides, or with the letter of one side at the end, as bones and landmarks have
 * it. Every entry is made here from the list of the muscles, and whoever needs the parts of one asks here.
 */

/** It lies in the middle of the body, so it has no form with a side. */
const IN_THE_MIDDLE = 'rectusAbdominis' satisfies MuscleId;

const LETTERS = { left: 'L', right: 'R' } as const satisfies Readonly<Record<BodySide, string>>;

/** What stands in `muscles.engaged` and `muscles.stretched`: `quadriceps`, `quadricepsL` or `quadricepsR`. */
export type MuscleEntry = MuscleId | `${Exclude<MuscleId, typeof IN_THE_MIDDLE>}${(typeof LETTERS)[BodySide]}`;

/** The side of the figure a muscle is meant on. One in the middle of the body is always meant as a whole, so as `both`. */
export type MuscleSide = BodySide | 'both';

export interface MuscleOnSide {
  readonly muscle: MuscleId;
  readonly side: MuscleSide;
}

/** The entry for a muscle on one side or on both. A muscle in the middle of the body has one entry, whatever the side. */
export const muscleEntry = (muscle: MuscleId, side: MuscleSide): MuscleEntry =>
  (side === 'both' || muscle === IN_THE_MIDDLE ? muscle : `${muscle}${LETTERS[side]}`);

const PARTS: ReadonlyMap<MuscleEntry, MuscleOnSide> = new Map(MUSCLE_IDS.flatMap((muscle) => {
  const sides: readonly MuscleSide[] = muscle === IN_THE_MIDDLE ? ['both'] : ['both', ...BODY_SIDES];
  return sides.map((side) => [muscleEntry(muscle, side), { muscle, side }] as const);
}));

/** Every entry a list of muscles can have: each muscle for both sides, and then for the left and the right one. */
export const MUSCLE_ENTRIES: readonly MuscleEntry[] = [...PARTS.keys()];

/** Which muscle an entry means, and on which side of the figure. */
export const muscleAndSide = (entry: MuscleEntry): MuscleOnSide => {
  const parts = PARTS.get(entry);
  if (parts === undefined) throw new Error(`there is no muscle "${String(entry)}"`);
  return parts;
};

const sidesIn = (side: MuscleSide): readonly BodySide[] => (side === 'both' ? BODY_SIDES : [side]);

/** The sides on which a list names a muscle: none, one or both. */
export const namedSides = (list: readonly MuscleEntry[], muscle: MuscleId): readonly BodySide[] =>
  list.map(muscleAndSide).filter((named) => named.muscle === muscle).flatMap(({ side }) => sidesIn(side));

/** The entry for these sides of a muscle, or none when there is no side. */
const entryFor = (muscle: MuscleId, sides: readonly BodySide[]): readonly MuscleEntry[] => {
  const [first] = sides;
  return first === undefined ? [] : [muscleEntry(muscle, sides.length === BODY_SIDES.length ? 'both' : first)];
};

/** What a list names, on the sides only that pass. An entry of which one side is left becomes the entry for that side. */
const narrowed = (list: readonly MuscleEntry[], passes: (muscle: MuscleId, side: BodySide) => boolean): MuscleEntry[] =>
  list.flatMap((entry) => {
    const { muscle, side } = muscleAndSide(entry);
    return entryFor(muscle, sidesIn(side).filter((one) => passes(muscle, one)));
  });

/** What both lists name, side by side: `quadriceps` and `quadricepsL` agree on the left one. */
export const inBothLists = (list: readonly MuscleEntry[], other: readonly MuscleEntry[]): MuscleEntry[] =>
  narrowed(list, (muscle, side) => namedSides(other, muscle).includes(side));

/** What the first list names and the other does not, side by side: `quadriceps` without `quadricepsL` is the right one. */
export const notInOther = (list: readonly MuscleEntry[], other: readonly MuscleEntry[]): MuscleEntry[] =>
  narrowed(list, (muscle, side) => !namedSides(other, muscle).includes(side));

/** The list with this entry in it too. A muscle whose other side is there already becomes one entry for both, in the same place. */
export const withMuscle = (list: readonly MuscleEntry[], entry: MuscleEntry): MuscleEntry[] => {
  const { muscle, side } = muscleAndSide(entry);
  const named = namedSides(list, muscle);
  if (named.length === 0) return [...list, entry];
  const sides = BODY_SIDES.filter((one) => named.includes(one) || sidesIn(side).includes(one));
  return list.flatMap((each) => (muscleAndSide(each).muscle === muscle ? entryFor(muscle, sides) : [each]));
};

const OTHER_SIDE: Readonly<Record<MuscleSide, MuscleSide>> = { left: 'right', right: 'left', both: 'both' };

/** The same muscle on the other side of the body. */
export const mirrorMuscle = (entry: MuscleEntry): MuscleEntry => {
  const { muscle, side } = muscleAndSide(entry);
  return muscleEntry(muscle, OTHER_SIDE[side]);
};
