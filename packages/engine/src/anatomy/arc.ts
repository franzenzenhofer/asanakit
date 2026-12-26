/** Parts of a full turn, in degrees: which rolls of a bone are possible is a few of them, seldom one. */
import { FULL_TURN, normalizeDeg } from '../core/angles.js';

/** From `from` on by `length` degrees. A length of 0 is one roll alone. */
export interface Arc {
  readonly from: number;
  readonly length: number;
}

export const WHOLE_TURN: Arc = { from: 0, length: FULL_TURN };

/** Two ends this near to each other are one, in degrees: rounding must not part an arc from the roll at its end. */
const ONE_END = 1e-6;

/** The rolls that two arcs share. Round a circle they can overlap at both ends. */
export const sharedArcs = (a: Arc, b: Arc): readonly Arc[] => {
  if (b.length >= FULL_TURN) return [a];
  const ahead = normalizeDeg(b.from - a.from);
  return [ahead - FULL_TURN, ahead, ahead + FULL_TURN].flatMap((start) => {
    const [from, to] = [Math.max(0, start), Math.min(a.length, start + b.length)];
    return to - from < -ONE_END ? [] : [{ from: a.from + from, length: Math.max(0, to - from) }];
  });
};

export const middleOf = ({ from, length }: Arc): number => from + length / 2;

/** The arcs between the rolls where something can change, as far as it holds in the middle of them. */
export const arcsWhere = (changes: readonly number[], holds: (roll: number) => boolean): readonly Arc[] => {
  const ends = changes.map(normalizeDeg).sort((a, b) => a - b);
  const [first] = ends;
  if (first === undefined) return holds(0) ? [WHOLE_TURN] : [];
  return ends.map((from, i): Arc => ({ from, length: (ends[i + 1] ?? first + FULL_TURN) - from }))
    .filter((arc) => arc.length > 0 && holds(middleOf(arc)));
};
