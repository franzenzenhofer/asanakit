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
const RIM = 0.001;

/**
 * In squares of a stature, the smallest core of what hangs on nothing: about that of two fingers. Of less nobody can tell what it is, and it
 * looks like dirt on the paper.
 */
const SMALLEST = 0.00012;

/** A far arm that looks out beside the near one by a hair is a splinter, although it hangs on its shoulder. */
export const isSplinter = (island: Island, stature: number): boolean => coreOf(island, stature) <= 0;

/** How wide a long island is. */
const widthOf = ({ area, length }: Island): number => (2 * area) / length;

/** In gaps: how wide and how long round a strip may be that says nothing, if more of its part is seen elsewhere. */
const BESIDE_MORE = { width: 2.5, length: 60 };

/** In gaps: the same where it is all that is seen of its part. A long strip is a far leg beside the near one. */
const ALONE = { width: 1, length: 40 };

/**
 * A strip between two gaps, as of a knee that looks out on the far side of an arm. The gaps are as wide as it is, and they look like one
 * line drawn twice.
 */
export const isSliver = (island: Island, all: readonly Island[], gap: number): boolean => {
  const isMoreSeen = all.some((other) => other.area > island.area && widthOf(other) >= BESIDE_MORE.width * gap);
  const { width, length } = isMoreSeen ? BESIDE_MORE : ALONE;
  return widthOf(island) < width * gap && island.length < length * gap;
};

/** Whether these are too small to stand alone, in a picture with this many units for one stature. */
export const isSmall = (islands: Iterable<Island>, stature: number): boolean =>
  [...islands].reduce((sum, island) => sum + coreOf(island, stature), 0) < SMALLEST * stature ** 2;

/** Everything but the pieces that hang on nothing and are too small to stand alone. */
export const withoutScraps = (pieces: readonly Piece[], stature: number): ReadonlySet<Island> =>
  new Set(clustersOf(pieces).filter((cluster) => !isSmall(cluster, stature)).flatMap((cluster) => [...cluster]));
