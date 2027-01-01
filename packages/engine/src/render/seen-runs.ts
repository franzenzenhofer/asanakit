/** What is seen of a line that runs behind a body. */
import { dist, lerp, type Vec2 } from '../core/vec2.js';
import { type Outline } from './body/convex.js';
import { joined, type Span, spanInside } from './body/spans.js';

interface Way {
  /** So far, in units of the picture, a hidden stretch is drawn on at both ends, and nobody sees where the pen was lifted. */
  readonly spare: number;
  /** Whether the line ends where it begins. */
  readonly closed: boolean;
}

/** In `spare`: a shorter piece between two parts of a body is a dot that says nothing. */
const SHORTEST = 6;

/** How far along the way each of its points is. */
const lengthsOf = (way: readonly Vec2[]): number[] => {
  let sum = 0;
  return way.map((point, i) => (sum += i === 0 ? 0 : dist(way[i - 1] as Vec2, point)));
};

/** The stretches of the way that lie under these shapes, as lengths from its start. */
const hiddenOn = (way: readonly Vec2[], lengths: readonly number[], over: readonly Outline[]): readonly Span[] =>
  joined(way.slice(1).flatMap((b, i): Span[] => {
    const [a, start, end] = [way[i] as Vec2, lengths[i] as number, lengths[i + 1] as number];
    const under = over.map((shape) => spanInside({ from: a, to: b }, shape, 0)).filter((span) => span !== null);
    return under.map(([from, to]) => [start + from * (end - start), to === 1 ? end : start + to * (end - start)]);
  }));

const pointAt = (way: readonly Vec2[], lengths: readonly number[], at: number): Vec2 => {
  const next = Math.max(1, lengths.findIndex((length) => length >= at));
  const [before, after] = [lengths[next - 1] as number, lengths[next] as number];
  return lerp(way[next - 1] as Vec2, way[next] as Vec2, after === before ? 0 : (at - before) / (after - before));
};

/** The pieces of a way that no shape lies over, or null if none of them hides a stretch worth lifting the pen for. */
export const seenRuns = (way: readonly Vec2[], over: readonly Outline[], { spare, closed }: Way): readonly (readonly Vec2[])[] | null => {
  const lengths = lengthsOf(way);
  const whole = lengths.at(-1) as number;
  const hidden = hiddenOn(way, lengths, over)
    .map(([from, to]): Span => [from === 0 ? 0 : from + spare, to === whole ? whole : to - spare]).filter(([from, to]) => to > from);
  if (hidden.length === 0) return null;
  const edges = [0, ...hidden.flat(), whole];
  const seen = Array.from({ length: edges.length / 2 }, (_, i): Span => [edges[2 * i] as number, edges[2 * i + 1] as number]);
  const runs = seen.filter(([from, to]) => to > from).map(([from, to]) => ({
    length: to - from,
    points: [pointAt(way, lengths, from), ...way.filter((_, i) => (lengths[i] as number) > from && (lengths[i] as number) < to), pointAt(way, lengths, to)],
  }));
  const [first, last] = [runs[0], runs.at(-1)];
  // The pen that goes round a mat does not stop at the corner where it began.
  if (closed && first !== undefined && last !== undefined && first !== last && hidden[0]?.[0] !== 0 && hidden.at(-1)?.[1] !== whole) {
    runs.splice(-1, 1);
    runs[0] = { length: first.length + last.length, points: [...last.points, ...first.points.slice(1)] };
  }
  return runs.filter(({ length }) => length > SHORTEST * spare).map(({ points }) => points);
};
