/**
 * What lies over what in a filled body. Each pair of parts that overlap is asked for itself, as in an outlined body
 * (`precedence.ts`), so that the two never say different things: a hand behind the back may belong to an arm that is nearer
 * than the back with its middle. The order in which they are painted follows from the pairs.
 */
import type { RenderContext } from '../context.js';
import { HEAD_KEY, headDepth, trunkDepth } from '../depths.js';
import { type Deep, inPaintOrder } from '../paint-order.js';
import { bodyParts, type PartId } from './part.js';
import { precedenceIn } from './precedence.js';

/** Whether the first part lies over the second. */
export type IsOver = (front: PartId, behind: PartId) => boolean;

export interface Pile {
  /** From the one that is painted first to the one that is painted last. */
  readonly parts: readonly PartId[];
  readonly isOver: IsOver;
}

/** Behind the name of every bone, so at one depth the trunk covers the arms as it covers the legs. */
const TRUNK_KEY = '~torso';

const deep = (part: PartId, ctx: RenderContext): Deep & { readonly part: PartId } => {
  if (part === 'torso') return { part, key: TRUNK_KEY, depth: trunkDepth(ctx.skeleton) };
  return part === 'head' ? { part, key: HEAD_KEY, depth: headDepth(ctx) } : { part, key: part, depth: ctx.skeleton.bones[part].depth };
};

/** These in their order, except that whatever lies under a part goes down before it. Where parts lie over each other in a ring, it is broken where it is met first. */
const laidDown = (parts: readonly PartId[], isOver: IsOver): PartId[] => {
  const begun = new Set<PartId>();
  const laid: PartId[] = [];
  const lay = (part: PartId): void => {
    if (begun.has(part)) return;
    begun.add(part);
    for (const other of parts) if (!begun.has(other) && isOver(part, other)) lay(other);
    laid.push(part);
  };
  parts.forEach(lay);
  return laid;
};

/** What each part lies over, as far as the two overlap. */
const overlapsOf = (ctx: RenderContext): Map<PartId, Set<PartId>> => {
  const parts = bodyParts(ctx);
  const precedence = precedenceIn(parts, ctx);
  const under = new Map(parts.map(({ id }) => [id, new Set<PartId>()]));
  parts.forEach((a, i) => {
    for (const b of parts.slice(i + 1)) {
      const lead = precedence(a, b);
      if (lead > 0) under.get(a.id)?.add(b.id);
      if (lead < 0) under.get(b.id)?.add(a.id);
    }
  });
  return under;
};

/** Two parts that never overlap may still be so near that there is a gap between them. It is taken out of the one that is painted first. */
export const pileOf = (ctx: RenderContext): Pile => {
  const under = overlapsOf(ctx);
  const isOver: IsOver = (front, behind) => under.get(front)?.has(behind) === true;
  const byDepth = inPaintOrder([...under.keys()].map((id) => deep(id, ctx))).map(({ part }) => part);
  const parts = laidDown(byDepth, isOver);
  parts.forEach((front, place) => {
    for (const behind of parts.slice(0, place)) if (!isOver(behind, front)) under.get(front)?.add(behind);
  });
  return { parts, isOver };
};
