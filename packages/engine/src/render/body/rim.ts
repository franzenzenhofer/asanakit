/** The stretches of the line round the head that are seen, where a shoulder, an arm or the trunk lies in front of it. */
import { lerp, type Vec2 } from '../../core/vec2.js';
import type { RenderContext } from '../context.js';
import { ringOfHead } from '../head.js';
import type { BodyPart } from './part.js';
import { joined, lengthOf } from './strand.js';
import { coversOf, type Scene, seenOf } from './visibility.js';

/** In statures: a shorter piece of the head is a dot. */
const LEAST = 0.012;

/** The open stretches, or null if nothing lies over the head: then the pen goes round it in one movement. */
export const headOpenings = (head: BodyPart, scene: Scene, ctx: RenderContext): readonly (readonly Vec2[])[] | null => {
  const [piece] = head.pieces;
  const covers = piece === undefined ? [] : coversOf(head, piece, scene).filter(({ part }) => scene.precedence(head, part) < 0);
  if (covers.length === 0) return null;
  const ring = ringOfHead(ctx);
  const depth = head.pieces[0]?.rounds[0]?.centre[2] ?? 0;
  let isWhole = true;
  const stretches = ring.slice(1).flatMap((to, i) => {
    const from = ring[i] as Vec2;
    const { visible } = seenOf({ from, to, depths: [depth, depth] }, head, { covers, outside: [[0, 1]], scene });
    isWhole = isWhole && visible[0]?.[0] === 0 && visible[0][1] === 1;
    return visible.map((span) => ({ points: span.map((share) => lerp(from, to, share)), creases: [false] }));
  });
  if (isWhole) return null;
  return joined(stretches, LEAST * 0.1 * scene.unit).filter((line) => lengthOf(line) >= LEAST * scene.unit).map(({ points }) => points);
};
