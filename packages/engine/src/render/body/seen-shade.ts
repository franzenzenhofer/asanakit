/**
 * The shade over the back of a filled head, as far as it is seen. An arm before the head cuts it, and what looks out on the other side of the arm
 * is a dark grey patch that belongs to nothing. So only pieces large enough to be the back of a head are drawn. Without a shade
 * the head has the tone of the trunk, and a scrap of it between the hands goes on from the body.
 */
import { add, dist, lerp, scale, type Vec2 } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { backOfHead, headOutline, headShape } from '../head-shape.js';
import { CLOSE, polyline } from '../path.js';
import { clockwise, type Outline, outlineOf } from './convex.js';
import { figuresOf } from './figures.js';
import type { Pile } from './pile.js';
import { remainderOf } from './remainder.js';

/** The share of the head that a piece of the shade has to fill. */
const LEAST = 0.055;

/** Each strip is this much larger than the one before it, in units of the picture, so that no two have an edge in common (`region.ts`). */
const OWN_MARGIN = 1e-4;

/** The shade is a moon, which is not convex. Its edge runs along the back and comes home over the crown, so strips from the one to the other are. */
const stripsOf = (back: readonly Vec2[]): Outline[] => {
  const last = back.length - 1;
  return Array.from({ length: back.length / 2 - 1 }, (_, i) => {
    const corners = clockwise([i, i + 1, last - i - 1, last - i].map((at) => back[at] as Vec2));
    const middle = scale(corners.reduce(add, [0, 0]), 1 / corners.length);
    return outlineOf(corners.map((corner) => lerp(middle, corner, 1 + ((i + 1) * OWN_MARGIN) / Math.max(dist(middle, corner), 1))));
  });
};

const sizeOfHead = (ctx: RenderContext): number => {
  const { across, down } = headOutline(headShape(ctx));
  return Math.PI * Math.abs(across[0] * down[1] - across[1] * down[0]);
};

/** The path of the shade, empty where too little of it is seen, or null where nothing lies over it. */
export const seenShade = ({ parts, isOver }: Pile, ctx: RenderContext): string | null => {
  const figures = figuresOf(parts, ctx);
  const head = figures.find(({ part }) => part === 'head');
  const strips = stripsOf(backOfHead(headShape(ctx)));
  if (head === undefined || strips.length === 0) return null;
  // The shade is of another tone than every part, so they cover it without a gap.
  const shade = { ...head, tone: ctx.style.head.shade };
  const pieces = remainderOf(strips, figures.filter(({ part }) => isOver(part, 'head')).flatMap((front) => front.coversFor(shade)));
  if (pieces === null) return null;
  const least = LEAST * sizeOfHead(ctx);
  return pieces.filter(({ area }) => area >= least).flatMap(({ outlines }) => outlines.map((corners) => polyline(corners) + CLOSE)).join('');
};
