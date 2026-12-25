/** The points of an SVG path as it is printed, for tests that measure in a picture. */
export type Point = readonly [number, number];

const ARC_STEPS = 12;

/** The points of an arc after its start: at most half a circle, clockwise in the picture, as every arc round a limb is. */
const arcPoints = ([x0, y0]: Point, radius: number, [x1, y1]: Point): Point[] => {
  const [dx, dy] = [(x1 - x0) / 2, (y1 - y0) / 2];
  const half = Math.hypot(dx, dy);
  if (half === 0) return [];
  // From the middle of the chord to the centre, which lies to the right of a clockwise way.
  const off = Math.sqrt(Math.max(radius * radius - half * half, 0)) / half;
  const [cx, cy] = [x0 + dx - dy * off, y0 + dy + dx * off];
  const start = Math.atan2(y0 - cy, x0 - cx);
  const turn = (Math.atan2(y1 - cy, x1 - cx) - start + 4 * Math.PI) % (2 * Math.PI);
  return Array.from({ length: ARC_STEPS }, (_, i): Point => {
    const angle = start + (turn * (i + 1)) / ARC_STEPS;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  });
};

/** Every point of a path made of straight lines and round ends. */
export const pathPoints = (d: string): Point[] =>
  [...d.matchAll(/([MLA])([^A-Z]+)/g)].reduce<Point[]>((points, [, command, written = '']) => {
    const numbers = written.split(',').map(Number);
    const to = numbers.slice(-2) as unknown as Point;
    if (command !== 'A') return [...points, to];
    if (numbers[3] !== 0 || numbers[4] !== 1) throw new Error(`Not a small clockwise arc: ${written}`);
    return [...points, ...arcPoints(points.at(-1) as Point, numbers[0] as number, to)];
  }, []);
