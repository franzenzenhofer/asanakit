/**
 * A pen mark with gaps in it. The mark is made in one go and cut afterwards, so its pieces keep the swing and the weight of
 * the whole line. Each new end is round, like the two ends the pen itself makes.
 */
import { add, dot, len, lerp, scale, sub, type Vec2 } from '../core/vec2.js';
import type { Gap } from './gaps.js';

/** What is left of a line of this length, piece by piece. Its own two ends reach beyond their points, so they have no limit. */
const piecesBetween = (gaps: readonly Gap[], length: number): Gap[] => {
  const starts = [-Infinity, ...gaps.map(([, to]) => to)];
  const ends = [...gaps.map(([from]) => from), Infinity];
  return starts
    .map((start, i): Gap => [start, ends[i] as number])
    .filter(([start, end]) => end > 0 && start < length);
};

/** The points of a ruled line from `a` to `b`, piece by piece. */
export const ruledPieces = (a: Vec2, b: Vec2, gaps: readonly Gap[]): Vec2[][] => {
  const length = len(sub(b, a));
  return piecesBetween(gaps, length).map(([start, end]) => [
    start <= 0 ? a : lerp(a, b, start / length),
    end >= length ? b : lerp(a, b, end / length),
  ]);
};

/** Steps along half a circle: as round as the ends the pen makes. */
const END_STEPS = 12;

/** Round from `p` to `q`, over the point that lies straight ahead. */
const roundEnd = (p: Vec2, q: Vec2, ahead: Vec2): Vec2[] => {
  const middle = lerp(p, q, 0.5);
  const spoke = sub(p, middle);
  const forward = scale(ahead, len(spoke));
  return Array.from({ length: END_STEPS + 1 }, (_, i): Vec2 => {
    const angle = (Math.PI * i) / END_STEPS;
    return add(middle, add(scale(spoke, Math.cos(angle)), scale(forward, Math.sin(angle))));
  });
};

/** The part of an outline up to `limit` in the direction `ahead`, with a round end there. A mark is a band: it crosses once. */
const cutAt = (outline: readonly Vec2[], ahead: Vec2, limit: number): Vec2[] => {
  if (!Number.isFinite(limit)) return [...outline];
  const beyond = outline.map((point) => dot(point, ahead) - limit);
  const kept: Vec2[] = [];
  let leftAt: Vec2 | undefined;
  // It begins at a point that is kept, so the way out always comes before the way back in.
  const first = beyond.findIndex((by) => by <= 0);
  for (let step = 0; step < outline.length; step += 1) {
    const i = (first + step) % outline.length;
    const next = (i + 1) % outline.length;
    const [here, there] = [beyond[i] as number, beyond[next] as number];
    if (here <= 0) kept.push(outline[i] as Vec2);
    if (here <= 0 === there <= 0) continue;
    const border = lerp(outline[i] as Vec2, outline[next] as Vec2, here / (here - there));
    if (here <= 0) leftAt = border;
    else if (leftAt !== undefined) kept.push(...roundEnd(leftAt, border, ahead));
  }
  return kept;
};

/** The outlines of what is left of a mark that was made along the line from `a` to `b`. */
export const penPieces = (outline: readonly Vec2[], [a, b]: readonly [Vec2, Vec2], gaps: readonly Gap[]): Vec2[][] => {
  const length = len(sub(b, a));
  const along = scale(sub(b, a), 1 / length);
  const root = dot(a, along);
  return piecesBetween(gaps, length).map(([start, end]) =>
    cutAt(cutAt(outline, along, root + end), scale(along, -1), -(root + start)));
};
