/** Rims: where a trunk looks out beside the arm that grows out of it, and not far enough for a gap between the two. */
import type { RenderContext } from '../context.js';
import { comesForward, type Figure, NARROWEST, openingFrom, type Stack } from './figures.js';
import type { PartId } from './parts.js';
import type { Island } from './remainder.js';
import { goingOn, rimsBeside, type Sizes } from './uncovered.js';

/** In gaps: how long a trunk has to look out by a hair to have a rim, and how far before that the gap ends. */
const RIM = { least: 3, more: 5 };

/** In gaps: as far a rim reaches into what is drawn of the trunk, or a hair would decide whether the two meet. */
const INTO = 0.25;

/** What is drawn of a trunk beside one of its limbs, with no gap between. */
const rimsAt = (trunk: Figure, limb: Figure, fronts: readonly Figure[], ctx: RenderContext): Island[] => {
  const sizes = openingFrom(limb, 'start', ctx)?.at([-limb.gap, 0, (1 + NARROWEST + INTO) * limb.gap]);
  if (sizes === undefined) return [];
  const grounds = rimsBeside(sizes as unknown as Sizes, trunk.outlines, { least: RIM.least * limb.gap, more: RIM.more * limb.gap });
  return comesForward(trunk, { grounds, fronts: fronts.filter((other) => other !== limb) }, ctx);
};

/** These with all that goes on from them, piece by piece. */
const grownFrom = (drawn: readonly Island[], found: readonly Island[]): readonly Island[] => {
  const next = goingOn(found, drawn);
  return next.length === 0 ? drawn : grownFrom([...drawn, ...next], found.filter((island) => !next.includes(island)));
};

/**
 * A back that looks out behind its arm by a hair goes on along the arm, with no gap between: the two are one body. Cut off where it gets
 * too narrow for a gap it would end in a spike.
 */
export const withRims = ({ figures, isOver }: Stack, left: ReadonlyMap<PartId, readonly Island[]>, ctx: RenderContext): ReadonlyMap<PartId, readonly Island[]> => {
  const own = left.get('torso');
  const drawn = figures.filter(({ part }) => left.get(part)?.length !== 0);
  const trunk = drawn.find(({ part }) => part === 'torso');
  if (own === undefined || trunk === undefined) return left;
  const fronts = drawn.filter(({ part }) => isOver(part, 'torso'));
  const limbs = fronts.filter(({ part, parent }) => part !== 'head' && parent === 'torso');
  return new Map([...left, ['torso', grownFrom(own, limbs.flatMap((limb) => rimsAt(trunk, limb, fronts, ctx)))]]);
};
