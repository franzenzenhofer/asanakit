/** The caps of the limbs that do not have the tone of the trunk (`root-cut.ts`), as paths that are drawn over them in that tone. */
import type { Vec2 } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { CLOSE, polyline } from '../path.js';
import { type Figure, islandsOf } from './figures.js';
import type { PartId } from './parts.js';
import type { IsOver, Pile } from './pile.js';
import { type Island, overlap, wholeIslands } from './remainder.js';
import { capOf } from './root-cut.js';
import { isSmall, statureOf } from './scraps.js';

const pathOf = (outlines: readonly (readonly Vec2[])[]): string => outlines.map((corners) => polyline(corners) + CLOSE).join('');

/** What a cap is looked at with. */
interface Surroundings {
  readonly trunk: Figure;
  /** What lies over the limb. */
  readonly fronts: readonly Figure[];
  /** What is drawn of the trunk and of the limb. Only a crumb has to ask. */
  readonly beside: () => readonly Island[];
  readonly isOver: IsOver;
}

/**
 * The cap of one limb, or null for a part that needs none. It is a piece of the trunk, so it keeps clear of what lies over the limb as the trunk does.
 * A crumb of it that looks out behind an arm and hangs on nothing is left out, as of every part.
 */
export const rootCap = (part: PartId, { trunk, fronts, beside, isOver }: Surroundings, ctx: RenderContext): string | null => {
  const cap = capOf(part, isOver, ctx);
  if (cap === null) return null;
  const piece: Figure = { ...trunk, outlines: [cap], pieces: [{ at: () => [cap.corners], isNeck: false }] };
  const islands = islandsOf(piece, fronts, ctx) ?? wholeIslands([cap]);
  const isCrumb = (island: Island): boolean => isSmall([island], statureOf(ctx)) && !beside().some(({ shore }) => overlap(island.shore, shore));
  return pathOf(islands.filter((island) => !isCrumb(island)).flatMap(({ outlines }) => outlines));
};

/** The caps of a body without gaps. What lies over them is painted over them. */
export const wholeCaps = ({ parts, isOver }: Pile, ctx: RenderContext): ReadonlyMap<PartId, string> =>
  new Map(parts.flatMap((part) => {
    const cap = capOf(part, isOver, ctx);
    return cap === null ? [] : [[part, pathOf([cap.corners])] as const];
  }));
