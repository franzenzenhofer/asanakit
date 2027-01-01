/** How a strip of skin lies in the picture, as a net of points, and how large a patch is there. */
import type { Vec2 } from '../../core/vec2.js';
import type { Vec3 } from '../../core/vec3.js';
import { arcInSight, areaOf, type Band, inside } from './muscle-regions.js';
import { onRing, type Strip } from './muscle-strips.js';
import type { IsSeen, Net } from './patch-net.js';

/** Points across a patch are this many steps apart. */
const ACROSS = 8;

/** Everything a strip is laid into the picture with. */
export interface Sight {
  readonly toCamera: Vec3;
  readonly inPicture: (point: Vec3) => Vec3;
  /** In statures: between a patch and the edge of the body. */
  readonly margin: number;
  readonly isSeen: IsSeen;
}

/** Across a patch the net is straight, so that stripes are, and as deep as the skin. */
export const netOf = ({ rungAt }: Strip, [first, last]: Band, rows: number, { toCamera, inPicture, margin }: Sight): Net =>
  Array.from({ length: rows + 1 }, (_, i) => {
    const rung = rungAt(first + ((last - first) * i) / rows);
    const ring = inside(rung.ring, margin);
    const arc = arcInSight({ ...rung, ring }, toCamera);
    if (arc === null) return null;
    const [from, to] = arc;
    const [[left, top], [right, bottom]] = [inPicture(onRing(ring, from)), inPicture(onRing(ring, to))];
    return Array.from({ length: ACROSS + 1 }, (__, j): Vec3 => {
      const share = j / ACROSS;
      const depth = inPicture(onRing(ring, from + (to - from) * share))[2];
      return [left + (right - left) * share, top + (bottom - top) * share, depth];
    });
  });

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
