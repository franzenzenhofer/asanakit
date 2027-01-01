/** Stretches of an edge, each from one share of its length to another, and how they are cut and put together. */
import type { Bounds } from '../../core/types.js';
import type { Vec2 } from '../../core/vec2.js';
import { inward, type Outline } from './convex.js';

/** From one share of an edge to another. */
export type Span = readonly [from: number, to: number];

/** An edge without its depth. */
interface Way {
  readonly from: Vec2;
  readonly to: Vec2;
}

/** Most edges are far from most outlines, and their boxes say so at once. */
const isBeside = ([ax, ay]: Vec2, [bx, by]: Vec2, { minX, maxX, minY, maxY }: Bounds, margin: number): boolean =>
  (ax < minX - margin && bx < minX - margin) || (ax > maxX + margin && bx > maxX + margin)
  || (ay < minY - margin && by < minY - margin) || (ay > maxY + margin && by > maxY + margin);

/** The share of an edge inside a convex outline that is moved outward by `margin`. */
export const spanInside = ({ from: a, to: b }: Way, { corners, box }: Outline, margin: number): Span | null => {
  if (isBeside(a, b, box, Math.max(margin, 0))) return null;
  let from = 0;
  let to = 1;
  let p = corners.at(-1) as Vec2;
  for (const q of corners) {
    const least = margin === 0 ? 0 : -margin * Math.sqrt((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2);
    const atA = inward(p, q, a) - least;
    const atB = inward(p, q, b) - least;
    p = q;
    if (atA < 0 && atB < 0) return null;
    if (atA < 0) from = Math.max(from, atA / (atA - atB));
    else if (atB < 0) to = Math.min(to, atA / (atA - atB));
    if (from >= to) return null;
  }
  return [from, to];
};

/** The stretches of `span` where something holds, with their ends found by halving. */
export const spansWhere = (holds: (share: number) => boolean, [from, to]: Span, steps: number): Span[] => {
  const spans: Span[] = [];
  const at = (i: number): number => from + ((to - from) * i) / steps;
  const change = (a: number, b: number): number => {
    let [last, first] = [a, b];
    const before = holds(a);
    for (let i = 0; i < 12; i += 1) {
      const middle = (last + first) / 2;
      if (holds(middle) === before) last = middle;
      else first = middle;
    }
    return (last + first) / 2;
  };
  let start = holds(from) ? from : null;
  for (let i = 1; i <= steps; i += 1) {
    const isHeld = holds(at(i));
    if (isHeld === (start !== null)) continue;
    const place = change(at(i - 1), at(i));
    if (start !== null) spans.push([start, place]);
    start = isHeld ? place : null;
  }
  return start === null ? spans : [...spans, [start, to]];
};

export const overlap = (a: Span | null, b: Span | null): Span | null => {
  if (a === null || b === null) return null;
  const both: Span = [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
  return both[0] < both[1] ? both : null;
};

/** What is left of some spans without another one. */
export const withoutSpan = (spans: readonly Span[], [from, to]: Span): readonly Span[] => {
  if (spans.every(([a, b]) => b <= from || a >= to)) return spans;
  const left: Span[] = [];
  for (const [a, b] of spans) {
    if (Math.min(b, from) > a) left.push([a, Math.min(b, from)]);
    if (b > Math.max(a, to)) left.push([Math.max(a, to), b]);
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
