/** How a strip of skin lies in the picture, as a net of points, and how large a patch is there. */
import { dist, type Vec2 } from '../../core/vec2.js';
import type { Vec3 } from '../../core/vec3.js';
import { areaOf, type Band, inside } from './muscle-regions.js';
import { onRing, type Strip } from './muscle-strips.js';
import type { IsSeen, Net } from './patch-net.js';
import { type Look, shownArc, skinDepth } from './shown-arc.js';

/** Points across a patch are this many steps apart. */
const ACROSS = 8;

/** So many of its rows are narrower than what counts as the width of a patch: those at its two ends. */
const WIDE = 0.6;

/** Everything a strip is laid into the picture with. */
export interface Sight extends Look {
  /** In statures: between a patch and the edge of the body. */
  readonly margin: number;
  readonly isSeen: IsSeen;
}

/** Across a patch the net is straight, so that stripes are, and as deep as the skin. */
export const netOf = ({ rungAt }: Strip, [first, last]: Band, rows: number, sight: Sight): Net =>
  Array.from({ length: rows + 1 }, (_, i) => {
    const rung = rungAt(first + ((last - first) * i) / rows);
    const ring = inside(rung.ring, sight.margin);
    const arc = shownArc({ ...rung, ring }, sight);
    if (arc === null) return null;
    const { inPicture } = sight;
    const depthAt = skinDepth(rung.ring, sight);
    const [from, to] = arc;
    const [[left, top], [right, bottom]] = [inPicture(onRing(ring, from)), inPicture(onRing(ring, to))];
    return Array.from({ length: ACROSS + 1 }, (__, j): Vec3 => {
      const share = j / ACROSS;
      const [x, y] = [left + (right - left) * share, top + (bottom - top) * share];
      return [x, y, depthAt([x, y])];
    });
  });

/** The size of the whole patch of a net, if nothing lies over it. */
export const wholeOf = (net: Net): number => net.slice(1).reduce((sum, row, i) => {
  const before = net[i];
  const corners = before === undefined || before === null || row === null ? [] : [before[0], before.at(-1), row.at(-1), row[0]];
  return sum + areaOf(corners.flatMap((corner): Vec2[] => (corner === undefined ? [] : [[corner[0], corner[1]]])));
}, 0);

/** How wide the patch of a net looks in its middle, if nothing lies over it. */
export const breadthOf = (net: Net): number => {
  const widths = net.flatMap((row) => {
    const [from, to] = [row?.[0], row?.at(-1)];
    return from === undefined || to === undefined ? [] : [dist([from[0], from[1]], [to[0], to[1]])];
  }).sort((a, b) => a - b);
  return widths[Math.floor(widths.length * WIDE)] ?? 0;
};

export const roundOf = (ring: readonly Vec2[]): number =>
  ring.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length] as Vec2;
    return sum + Math.sqrt((nextX - x) ** 2 + (nextY - y) ** 2);
  }, 0);

/** About how wide and how long a patch is: a strip of that size has the same area and the same way round it. */
export const sizeOf = (ring: readonly Vec2[]): { readonly area: number; readonly width: number } => {
  const [area, half] = [areaOf(ring), roundOf(ring) / 2];
  return { area, width: half === 0 ? 0 : (2 * area) / (half + Math.sqrt(Math.max(half * half - 4 * area, 0))) };
};
