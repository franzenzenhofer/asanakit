/**
 * A pen mark with gaps in it. The mark is made in one go and cut afterwards, so its pieces keep the swing and the weight of
 * the whole line. Each new end is cut along the line in front, so the paper between the two is a strip of one width, as an
 * illustrator leaves it. A ruled line is a stroke and no shape, and its new ends are round like its own.
 */
import { dot, len, lerp, scale, sub, type Vec2 } from '../core/vec2.js';
import type { Gap } from './gaps.js';

/** How far a point is beyond a straight edge: what is above zero is on the other side. */
export type Edge = (point: Vec2) => number;

/** Where a piece of a line begins and ends. Its own two ends reach beyond their points, so they have no limit. */
interface Piece {
  readonly start: number;
  readonly end: number;
  readonly slants: readonly [number, number];
}

/** What is left of a line of this length, piece by piece. */
const piecesBetween = (gaps: readonly Gap[], length: number): Piece[] =>
  Array.from({ length: gaps.length + 1 }, (_, i): Piece => {
    const [before, after] = [gaps[i - 1], gaps[i]];
    return { start: before?.[1] ?? -Infinity, end: after?.[0] ?? Infinity, slants: [before?.[2][1] ?? 0, after?.[2][0] ?? 0] };
  }).filter(({ start, end }) => end > 0 && start < length);

/** The points of a ruled line from `a` to `b`, piece by piece. */
export const ruledPieces = (a: Vec2, b: Vec2, gaps: readonly Gap[]): Vec2[][] => {
  const length = len(sub(b, a));
  return piecesBetween(gaps, length).map(({ start, end }) => [
    start <= 0 ? a : lerp(a, b, start / length),
    end >= length ? b : lerp(a, b, end / length),
  ]);
};

/** The part of an outline of which `beyond` says nothing above zero. */
export const cutAt = (outline: readonly Vec2[], beyond: Edge): Vec2[] =>
  outline.flatMap((point, i) => {
    const next = outline[(i + 1) % outline.length] as Vec2;
    const [here, there] = [beyond(point), beyond(next)];
    const kept = here <= 0 ? [point] : [];
    return here <= 0 === there <= 0 ? kept : [...kept, lerp(point, next, here / (here - there))];
  });

/** The outlines of what is left of a mark that was made along the line from `a` to `b`. */
export const penPieces = (outline: readonly Vec2[], [a, b]: readonly [Vec2, Vec2], gaps: readonly Gap[]): Vec2[][] => {
  const length = len(sub(b, a));
  const along = scale(sub(b, a), 1 / length);
  const right: Vec2 = [-along[1], along[0]];
  /** How far along the line a point is, seen along a line that leans by the slant. */
  const placeOf = (point: Vec2, slant: number): number => dot(sub(point, a), along) - slant * dot(sub(point, a), right);
  return piecesBetween(gaps, length).map(({ start, end, slants: [first, last] }) => {
    const until = Number.isFinite(end) ? cutAt(outline, (point) => placeOf(point, last) - end) : outline;
    return Number.isFinite(start) ? cutAt(until, (point) => start - placeOf(point, first)) : [...until];
  });
};
