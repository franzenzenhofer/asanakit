/**
 * The ink round a head: a band of one width beside the way of the hand. The pen that draws the bones evens its way out and trails behind it, which
 * suits a line from one joint to the next. Going round, it would arrive beside its own beginning, and there the skull would have a corner.
 */
import { add, normalLeft, scale, sub, type Vec2 } from '../core/vec2.js';

/** Corners of the round end of a band, without the two on its edges. */
const CAP = [1, 2, 3, 4, 5].map((i) => (i * Math.PI) / 6);

/** To the left of the way at each of its points, all of length 1. `before` and `after` are the points beside its two ends. */
const leftsOf = (way: readonly Vec2[], { before, after }: { readonly before: Vec2; readonly after: Vec2 }): Vec2[] =>
  way.map((_, i) => normalLeft(way[i - 1] ?? before, way[i + 1] ?? after));

const edgesOf = (way: readonly Vec2[], lefts: readonly Vec2[], half: number): readonly [Vec2[], Vec2[]] => [
  way.map((point, i) => add(point, scale(lefts[i] as Vec2, half))), way.map((point, i) => sub(point, scale(lefts[i] as Vec2, half))),
];

/** From one edge round the end to the other one. `out` is the way the line would go on. */
const capAt = (point: Vec2, side: Vec2, out: Vec2, half: number): Vec2[] =>
  CAP.map((angle) => add(point, add(scale(side, half * Math.cos(angle)), scale(out, half * Math.sin(angle)))));

/** The outline of the ink along an open way. Its ends are round. */
export const bandAlong = (way: readonly Vec2[], width: number): Vec2[] => {
  const [start, end] = [way[0], way.at(-1)] as [Vec2, Vec2];
  const lefts = leftsOf(way, { before: start, after: end });
  const [left, right] = edgesOf(way, lefts, width / 2);
  const [first, last] = [lefts[0], lefts.at(-1)] as [Vec2, Vec2];
  // A quarter turn back from its left side is the way itself.
  const onward = ([x, y]: Vec2): Vec2 => [y, -x];
  return [...left, ...capAt(end, last, onward(last), width / 2), ...right.toReversed(), ...capAt(start, scale(first, -1), scale(onward(first), -1), width / 2)];
};

/** The outline of the ink along a way that ends where it begins: out along one edge, and back along the other. Its first point is not repeated. */
export const bandRound = (way: readonly Vec2[], width: number): Vec2[] => {
  const [left, right] = edgesOf(way, leftsOf(way, { before: way.at(-1) as Vec2, after: way[0] as Vec2 }), width / 2);
  return [...left, left[0] as Vec2, right[0] as Vec2, ...right.toReversed()];
};
