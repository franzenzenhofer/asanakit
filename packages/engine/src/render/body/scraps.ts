/**
 * Scraps: what other parts leave of a limb, when it is too small to tell of what it is a piece and hangs on nothing.
 *
 * A piece of a forearm beside its elbow is small too, but the upper arm goes on from there, and together they are an arm. So
 * islands that touch at a joint count as one, and only what is small after that is left out.
 */
import type { RenderContext } from '../context.js';
import { type Island, overlap } from './remainder.js';

/** How many units of the picture one stature is. */
export const statureOf = ({ proj, skeleton }: RenderContext): number => proj.s * skeleton.scale;

/** A piece of a part, and what is left of the part it grows out of. */
export interface Piece {
  readonly island: Island;
  readonly parents: readonly Island[];
  readonly isTip: boolean;
}

/** The islands that hang together. */
const clustersOf = (pieces: readonly Piece[]): Set<Island>[] => {
  const clusterOf = new Map(pieces.map(({ island }) => [island, new Set([island])]));
  for (const { island, parents } of pieces) for (const parent of parents) {
    const [own, its] = [clusterOf.get(island), clusterOf.get(parent)];
    if (own === undefined || its === undefined || own === its || !overlap(island.shore, parent.shore)) continue;
    for (const member of its) clusterOf.set(member, own.add(member));
  }
  return [...new Set(clusterOf.values())];
};

/**
 * What an island counts, in the squares of a length: its area without a rim of `RIM`. A splinter is long and may have the area of a
 * hand, and it is nothing but rim.
 */
const coreOf = ({ area, length }: Island, stature: number): number => area - RIM * stature * length;

/** In statures: a splinter twice as wide is left out, however long it is. */
const RIM = 0.004;

/**
 * In squares of a stature, the smallest core of what hangs on nothing. For a limb it is about that of half a hand: of less nobody can tell
 * what it is, and it looks like dirt on the paper. A hand or a foot has a shape of its own, so less of it is enough.
 */
const SMALLEST = { limb: 0.0003, tip: 0.00012 };

/** A far arm that looks out beside the near one by a hair is a splinter, although it hangs on its shoulder. */
export const isSplinter = (island: Island, stature: number): boolean => coreOf(island, stature) <= 0;

/** In statures: the area of a wide piece of a limb for each unit of the way round it. */
const WIDE = 0.008;

/** Whether it may be nothing but a strip beside something else. */
export const isNarrow = ({ area, length }: Island, stature: number): boolean => area < WIDE * stature * length;

/** Whether these are too small to stand alone, in a picture with this many units for one stature. */
export const isSmall = (islands: Iterable<Island>, stature: number, kind: keyof typeof SMALLEST = 'limb'): boolean =>
  [...islands].reduce((sum, island) => sum + coreOf(island, stature), 0) < SMALLEST[kind] * stature ** 2;

/** Everything but the pieces that hang on nothing and are too small to stand alone. */
export const withoutScraps = (pieces: readonly Piece[], stature: number): ReadonlySet<Island> => {
  const tips = new Set(pieces.filter(({ isTip }) => isTip).map(({ island }) => island));
  const kindOf = (cluster: ReadonlySet<Island>): 'limb' | 'tip' => ([...cluster].some((island) => tips.has(island)) ? 'tip' : 'limb');
  return new Set(clustersOf(pieces).filter((cluster) => !isSmall(cluster, stature, kindOf(cluster))).flatMap((cluster) => [...cluster]));
};
