/** Spikes: what is left of a forearm or a shin that lies almost wholly behind another limb. */
import type { RenderContext } from '../context.js';
import { outlineOf, sharedBy } from './convex.js';
import { type Figure, islandsOf } from './figures.js';
import { isHandOrFoot } from './hands-feet.js';
import type { Island } from './remainder.js';
import { isNarrow, isSplinter, statureOf } from './scraps.js';
import { shapeAround } from './uncovered.js';

/** The same part with more room round it, in gaps, before something behind it is wide enough to be drawn. */
const roomier = (front: Figure, more: number): Figure => ({
  ...front,
  covers: () => front.covers().map((cover) => ({ ...cover, band: cover.band + more * front.gap, wide: outlineOf(shapeAround(cover.wide, more * front.gap)([0])[0] ?? []) })),
});

/** In gaps: what is left of a limb has to reach this much farther from what hides it than the narrowest strip that is drawn. */
const REACH = 1;

/** What a part is behind, and the part it grows out of. */
export interface Place {
  readonly fronts: readonly Figure[];
  readonly parent: Figure | undefined;
}

const runsAlong = (figure: Figure, fronts: readonly Figure[], ctx: RenderContext): boolean =>
  islandsOf(figure, fronts.filter((front) => front !== figure).map((front) => roomier(front, REACH)), ctx)?.every((island) => isSplinter(island, statureOf(ctx))) === true;

/** Whether a hand or a foot that is drawn goes on from what is left of its limb. Without that it would hang in the air. */
const leadsToTip = (figure: Figure, islands: readonly Island[], fronts: readonly Figure[]): boolean => {
  const tips = fronts.filter(({ parent }) => parent === figure.part).flatMap(({ outlines }) => outlines);
  return islands.some(({ outlines }) => outlines.some((own) => tips.some((tip) => sharedBy(outlineOf(own), tip) !== null)));
};

/**
 * Whether all that is left of a forearm or a shin runs along the edge of what hides it. It would be a spike beside that. Where the
 * upper arm or the thigh runs along it too, the two are seen as one limb.
 */
export const isSpike = (figure: Figure, islands: readonly Island[], { fronts, parent }: Place, ctx: RenderContext): boolean => {
  if (parent === undefined || parent.part === 'torso' || figure.part === 'torso' || isHandOrFoot(figure.part)) return false;
  if (!islands.every((island) => isNarrow(island, statureOf(ctx)))) return false;
  if (islands.length === 0 || leadsToTip(figure, islands, fronts)) return false;
  return runsAlong(figure, fronts, ctx) && !runsAlong(parent, fronts, ctx);
};
