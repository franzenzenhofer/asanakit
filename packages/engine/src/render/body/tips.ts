/**
 * Hands and feet that others leave little of. They are what an asana is often about: the soles that meet under the hands,
 * the hand that holds the foot. A gap as wide as everywhere would take them away as a whole, so it is narrower for them.
 */
import type { RenderContext } from '../context.js';
import { areApart, isIn } from './convex.js';
import { coverOf, type Figure, islandsOf, NARROWEST } from './figures.js';
import { isHandOrFoot } from './hands-feet.js';
import type { OutlinesAt } from './parts.js';
import type { Cover, Island } from './remainder.js';
import { isSmall, isSplinter, statureOf } from './scraps.js';

/** In gaps: as narrow as it gets, and on a printed page still a white line. */
const CLOSE = 0.5;

/** In gaps: so much larger is each cover of a part than the one before it, so that no two have an edge in common (`region.ts`). */
const OWN_MARGIN = 1e-5;

/** In gaps: as far a tip goes on under the one that it touches, or the paper would shine through between them. */
const UNDER = 0.1;

/** Soles and palms that meet have two tones, so they need no gap to be told apart. */
const meets = (tip: Figure, front: Figure): boolean =>
  front.part !== 'torso' && isHandOrFoot(front.part) && front.part.slice(0, -1) === tip.part.slice(0, -1);

/** The same part where it is near the tip, which comes closer to it. */
const closeTo = (tip: Figure) => (front: Figure): Figure => {
  const gap = CLOSE * front.gap;
  const margin = meets(tip, front) ? -UNDER * front.gap : gap;
  const isNear = ({ narrow }: Cover): boolean => tip.outlines.some(({ box }) => !areApart(box, narrow.box));
  const covers = front.covers().flatMap((cover, i) =>
    isNear(cover) ? [coverOf(front.cover[i] as OutlinesAt, margin + i * OWN_MARGIN * gap, NARROWEST * gap)] : []);
  return { ...front, gap, covers: () => covers };
};

/** What is left of a hand or a foot with a narrow gap round it, or null if that is too small to be seen for what it is. */
export const closelyLeft = (tip: Figure, fronts: readonly Figure[], ctx: RenderContext): readonly Island[] | null => {
  // Most of them lie behind others as a whole, and then no gap is too wide.
  if (tip.outlines.every((own) => fronts.some(({ outlines }) => outlines.some((other) => isIn(own, other))))) return null;
  const stature = statureOf(ctx);
  const islands = islandsOf(tip, fronts.map(closeTo(tip)), ctx)?.filter((island) => !isSplinter(island, stature)) ?? [];
  return isSmall(islands, stature, 'tip') ? null : islands;
};
