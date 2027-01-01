/** Stretches of a straight line, and what convex shapes take of it. */
import type { Bounds } from '../../core/types.js';
import type { Vec2 } from '../../core/vec2.js';
import type { Outline } from './convex.js';

/** From one place on a line to another, in shares of it. */
export type Span = readonly [from: number, to: number];

const areBeside = (a: Vec2, b: Vec2, { minX, maxX, minY, maxY }: Bounds): boolean =>
  (a[0] < minX && b[0] < minX) || (a[0] > maxX && b[0] > maxX) || (a[1] < minY && b[1] < minY) || (a[1] > maxY && b[1] > maxY);

/** The stretch of the way from `a` to `b` that lies in a convex shape. This is asked some ten thousand times for one picture, so it makes nothing but the answer. */
export const spanIn = (a: Vec2, b: Vec2, { corners, box }: Outline): Span | null => {
  if (areBeside(a, b, box)) return null;
  const [[ax, ay], [bx, by]] = [a, b];
  let [from, to] = [0, 1];
  let [px, py] = corners[corners.length - 1] as Vec2;
  for (let i = 0; i < corners.length; i += 1) {
    const q = corners[i] as Vec2;
    const [x, y] = [q[0] - px, q[1] - py];
    // How far inside this edge the two ends lie: see `inward`.
    const atA = x * (ay - py) - y * (ax - px);
    const atB = x * (by - py) - y * (bx - px);
    [px, py] = q;
    if (atA < 0 && atB < 0) return null;
    if (atA < 0) from = Math.max(from, atA / (atA - atB));
    else if (atB < 0) to = Math.min(to, atA / (atA - atB));
    if (from >= to) return null;
  }
  return [from, to];
};

/** What is left of some stretches without another one. Most are cut off as a whole or not at all. */
export const cutOut = (spans: readonly Span[], hole: Span | null): readonly Span[] => {
  if (hole === null) return spans;
  const [start, end] = hole;
  const left: Span[] = [];
  for (const span of spans) {
    const [from, to] = span;
    if (start >= to || end <= from) left.push(span);
    else {
      if (from < start) left.push([from, start]);
      if (end < to) left.push([end, to]);
    }
  }
  return left;
};

/** Stretches of one line, with those that overlap made one. */
export const joined = (spans: readonly Span[]): readonly Span[] =>
  spans.length < 2 ? spans : [...spans].sort((a, b) => a[0] - b[0]).reduce<readonly Span[]>((all, span) => {
    const last = all.at(-1);
    if (last === undefined || span[0] > last[1]) return [...all, span];
    return [...all.slice(0, -1), [last[0], Math.max(last[1], span[1])]];
  }, []);
