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

const CURVE_STEPS = 6;

/** The points of a quadratic curve after its start. */
const curvePoints = ([x0, y0]: Point, [cx, cy]: Point, [x1, y1]: Point): Point[] =>
  Array.from({ length: CURVE_STEPS }, (_, i): Point => {
    const t = (i + 1) / CURVE_STEPS;
    const mix = (a: number, b: number, c: number): number => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
    return [mix(x0, cx, x1), mix(y0, cy, y1)];
  });

/** The points of a cubic curve after its start, found by drawing its control points together (de Casteljau). */
const cubicPoints = (from: Point, numbers: readonly number[]): Point[] => {
  const controls: readonly Point[] = [from, ...[0, 2, 4].map((i): Point => [numbers[i] as number, numbers[i + 1] as number])];
  return Array.from({ length: CURVE_STEPS }, (_, step): Point => {
    const t = (step + 1) / CURVE_STEPS;
    let points = controls;
    while (points.length > 1) {
      points = points.slice(1).map(([x, y], i): Point => {
        const [px, py] = points[i] as Point;
        return [px + (x - px) * t, py + (y - py) * t];
      });
    }
    return points[0] as Point;
  });
};

/** The points one command of a path adds to those before it. */
const pointsAfter = (from: Point, command: string, numbers: readonly number[]): Point[] => {
  const to = numbers.slice(-2) as unknown as Point;
  if (command === 'Q') return curvePoints(from, numbers.slice(0, 2) as unknown as Point, to);
  if (command === 'C') return cubicPoints(from, numbers);
  if (command !== 'A') return [to];
  if (numbers[3] !== 0 || numbers[4] !== 1) throw new Error(`Not a small clockwise arc: ${numbers.join()}`);
  return arcPoints(from, numbers[0] as number, to);
};

/** The points of one part of a path, from one M to the next. */
const contourPoints = (part: string): Point[] => {
  const points: Point[] = [];
  for (const [, command = '', written = ''] of part.matchAll(/([MLAQC])([^A-Z]+)/g)) {
    points.push(...pointsAfter(points.at(-1) as Point, command, written.split(',').map(Number)));
  }
  return points;
};

/** Finds the items less than `radius` away from a point. They are sorted into squares, so not every one is measured. */
export const nearbyIn = <Item>(items: readonly Item[], placeOf: (item: Item) => Point, radius: number): ((at: Point) => Item[]) => {
  const squares = new Map<string, Item[]>();
  const squareOf = (value: number): number => Math.floor(value / radius);
  for (const item of items) {
    const [x, y] = placeOf(item);
    const key = `${squareOf(x)} ${squareOf(y)}`;
    const square = squares.get(key);
    if (square === undefined) squares.set(key, [item]);
    else square.push(item);
  }
  return ([x, y]) =>
    [-1, 0, 1].flatMap((right) => [-1, 0, 1].flatMap((down) => squares.get(`${squareOf(x) + right} ${squareOf(y) + down}`) ?? []))
      .filter((item) => {
        const [itemX, itemY] = placeOf(item);
        return Math.hypot(itemX - x, itemY - y) < radius;
      });
};

/** The parts of a path, each as its points: a hand is several outlines that overlap. */
export const pathContours = (d: string): Point[][] => d.split(/(?=M)/).map(contourPoints);

/** How often one outline winds round a point. Asked for millions of points, so it is a loop that makes nothing new. */
export const turnsRound = (points: readonly Point[], [x, y]: Point): number => {
  let turns = 0;
  let [ax, ay] = points.at(-1) ?? [0, 0];
  for (const to of points) {
    const bx = to[0];
    const by = to[1];
    if (ay <= y !== by <= y && ax + ((y - ay) / (by - ay)) * (bx - ax) > x) turns += by > ay ? 1 : -1;
    ax = bx;
    ay = by;
  }
  return turns;
};

/** How often the outlines of a path wind round a point: SVG fills where this is not 0. */
export const windingAt = (contours: readonly (readonly Point[])[], place: Point): number => {
  let turns = 0;
  for (const points of contours) turns += turnsRound(points, place);
  return turns;
};
