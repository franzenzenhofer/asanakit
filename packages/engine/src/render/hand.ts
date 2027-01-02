/**
 * The 2D view is a DRAWING.
 *
 * That is the whole point of it: it is not a screenshot of the 3D model and it
 * is not a CAD plot. It is the picture that goes on paper, and a picture on
 * paper was drawn with a pen - so a line here is not a line, it is a STROKE. It
 * has a body: it swells where the pen pressed and tapers where it lifted, and it
 * wanders a hair off the ruler on the way.
 *
 * `perfect-freehand` lays the ink - the pen tldraw draws with, kept in `vendor/`
 * so that it never changes under us. It takes the points a hand moved through and
 * gives back the OUTLINE of the mark that hand would leave, which is why these
 * come back filled rather than stroked: a real pen mark is a shape, not a path
 * with a width.
 *
 * What this module owns is the two things the ink cannot know:
 *
 *  - the WANDER. perfect-freehand will faithfully draw whatever it is given,
 *    including a perfectly straight line - so the way bends first, in one or two
 *    slow bows whose size is a hash of the stroke's own geometry. Never a random number: a library whose
 *    renders are byte-golden cannot have a random anything. The same line draws
 *    the same on every machine forever, and two different bones still draw
 *    differently, which is exactly what a hand does.
 *  - `hand`, one style token: how much of a hand is in the line at all. 0 is a
 *    ruler, for anyone who wants the technical plot back; 1 is a pen held loosely.
 */
import { dot, fromPolar, len, scale, sub, type Vec2 } from '../core/vec2.js';
import { bandAlong, bandRound } from './band.js';
import type { Outline } from './body/convex.js';
import { type Ellipse, placed } from './ellipse.js';
import type { Gap } from './gaps.js';
import { cutAt, type Edge, penPieces, ruledPieces } from './lifted-mark.js';
import { CLOSE, polyline } from './path.js';
import { seenRuns } from './seen-runs.js';
import { num } from './svg.js';
import { getStroke } from './vendor/perfect-freehand.js';

/** A hash, not a random number - see above. Same geometry in, same wander out. */
const noise = (seed: number, salt: number): number => {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

const seedOf = (points: readonly Vec2[]): number => {
  let seed = 0;
  for (const [x, y] of points) seed += num(x) * 0.731 + num(y) * 1.317;
  return seed;
};

/** How far a hand strays from the ruler, as a fraction of the stroke's own length. */
const WANDER = 0.018;

/** How far a loosely held pen may stray from a line of this length. */
export const strayOf = (length: number): number => WANDER * length;

/** Points along a stroke: enough for the pen to breathe, few enough that it stays a line. */
const SAMPLES = 8;

/**
 * How much of its stray a hand puts into one bow from end to end, and into a swing to one side and then to the other. An arm that
 * moves a pen cannot do more on the way from one joint to the next: points that stray each by itself leave a line with kinks.
 */
const BOW = 0.75;
const SWING = 0.3;

/**
 * The nib. perfect-freehand's `size` is the full width of the mark at full
 * pressure, and it draws a body around the line rather than centring a stroke on
 * it - so a pen asked for the old stroke-width comes out FATTER than the ruled
 * line it replaced. It is trimmed back to match.
 */
const NIB = 0.62;

/** Thinning gives the mark a living weight; the easing puts the swell in its middle. */
const PEN = {
  thinning: 0.3,
  smoothing: 0.62,
  streamline: 0.45,
  easing: (t: number): number => Math.sin((t * Math.PI) / 2),
} as const;

/**
 * The mark is made at this nib size and then scaled to the picture.
 * perfect-freehand has limits in absolute units (it skips every point in the
 * last 3 units of a stroke), so a stroke on a sheet laid out in millimetres lost
 * its body and came back as a blob. A nib this large keeps those limits far below
 * the length of any bone, and makes the mark the same at every picture size.
 */
const PEN_SPACE_NIB = 100;

/** The points round the mark a pen of this width leaves on its way. */
const markRound = (points: readonly Vec2[], width: number): Vec2[] => {
  const scale = PEN_SPACE_NIB / (width * NIB);
  const stroke = getStroke(
    points.map(([x, y]): Vec2 => [x * scale, y * scale]),
    { size: PEN_SPACE_NIB, ...PEN },
  );
  return stroke.map(([x, y]): Vec2 => [x / scale, y / scale]);
};

/** perfect-freehand hands back the outline of the mark; close it, and it is fillable. */
const outline = (points: readonly Vec2[], width: number): string => {
  const round = markRound(points, width);
  return round.length === 0 ? '' : polyline(round) + CLOSE;
};

/**
 * Walk from a to b the way a hand walks it: nearly straight, bowing a little.
 * The ends are pinned - a bone must begin and end exactly at its joint, or the
 * skeleton would come apart at the seams.
 */
const wander = (a: Vec2, b: Vec2, hand: number): Vec2[] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return [a, b];

  const seed = seedOf([a, b]);
  const [nx, ny] = [-dy / length, dx / length];
  const [bow, swing] = [BOW * noise(seed, 1), SWING * noise(seed, 2)].map((share) => share * hand * strayOf(length)) as [number, number];

  return Array.from({ length: SAMPLES + 1 }, (_, i): Vec2 => {
    const t = i / SAMPLES;
    const off = bow * Math.sin(t * Math.PI) + swing * Math.sin(t * 2 * Math.PI);
    return [a[0] + dx * t + nx * off, a[1] + dy * t + ny * off];
  });
};

/** One movement of the pen: round a shape and back to its start, or along an open line. */
export interface PenLine {
  readonly points: readonly Vec2[];
  readonly closed: boolean;
}

const ruled = ({ points, closed }: PenLine): string => polyline(points) + (closed ? CLOSE : '');

export interface Ink {
  /** How much of a hand is in the line. 0 is a ruler. */
  readonly hand: number;
  /** The width of the pen, in picture units. */
  readonly width: number;
}

/** The pressure of a pen on its way: a mark is this much of the width that was asked for. Measured, for the length of a bone. */
const PRESSED = 0.75;

/** The width a line has on the paper. */
export const inkWidth = ({ hand, width }: Ink): number => (hand <= 0 ? width : width * PRESSED);

/**
 * A drawn stroke: the OUTLINE of the mark a pen would leave. FILL it, do not
 * stroke it. With `hand: 0` you get the bare geometry back, to stroke as you like.
 * In the gaps, lengths from `a`, the pen is lifted.
 */
export const drawnLine = (a: Vec2, b: Vec2, ink: Ink, gaps: readonly Gap[] = []): string => {
  if (ink.hand <= 0) return ruledPieces(a, b, gaps).map(polyline).join('');
  const way = wander(a, b, ink.hand);
  if (gaps.length === 0) return outline(way, ink.width);
  return penPieces(markRound(way, ink.width), [a, b], gaps).map((piece) => polyline(piece) + CLOSE).join('');
};

/** The way of the pen along a line with corners, in one movement. */
const walk = ({ points, closed }: PenLine, hand: number): readonly Vec2[] => {
  const corners = closed ? [...points, points[0] as Vec2] : points;
  if (hand <= 0) return corners;
  return corners.slice(1).flatMap((b, i) => wander(corners[i] as Vec2, b, hand).slice(i === 0 ? 0 : 1));
};

/** So far, in widths of the pen, a line goes on under what hides it. Its end is round and reaches a little farther. */
const UNDER = 0.4;

/** The cosine of 30 degrees: a sharper turn is a corner, and less is a step round a bolster. */
const CORNER = 0.866;

const isCorner = (before: Vec2, at: Vec2, after: Vec2): boolean => {
  const [a, b] = [sub(at, before), sub(after, at)];
  return dot(a, b) < CORNER * len(a) * len(b);
};

/** The lines from corner to corner. A hand stops in a corner and starts again: in one movement it would round it off. */
const sidesOf = ({ points, closed }: PenLine): PenLine[] => {
  const at = (i: number): Vec2 => points[i % points.length] as Vec2;
  const inside = points.map((_, i) => i).filter((i) => closed || (i > 0 && i < points.length - 1));
  const corners = inside.filter((i) => isCorner(at(i + points.length - 1), at(i), at(i + 1)));
  const [first] = corners;
  if (first === undefined) return [{ points, closed }];
  const ends = closed ? [...corners, first + points.length] : [0, ...corners, points.length - 1];
  return ends.slice(1).map((end, i) => {
    const start = ends[i] as number;
    return { points: Array.from({ length: end - start + 1 }, (_, step) => at(start + step)), closed: false };
  });
};

/** A line with corners, drawn side by side. Where it runs under one of these shapes for a while, the pen is lifted. */
export const drawnPolygon = (line: PenLine, ink: Ink, over: readonly Outline[] = []): string => {
  if (line.points.length < 2) return '';
  const runsOf = (side: PenLine): readonly (readonly Vec2[])[] | null => {
    const way = walk(side, ink.hand);
    return (over.length === 0 ? null : seenRuns(way, over, { spare: ink.width * UNDER, closed: side.closed })) ?? (ink.hand <= 0 ? null : [way]);
  };
  if (ink.hand <= 0) return runsOf(line)?.map(polyline).join('') ?? ruled(line);
  return sidesOf(line).flatMap((side) => runsOf(side) ?? []).map((run) => outline(run, ink.width)).join('');
};

/** Places round a head: between two of them it turns by three degrees, and at the size of a printed page it is round. */
const RING = 120;

/** A skull is not struck with a compass: the hand strays in two slow waves, twice and three times round it, and comes back to its beginning without a corner. */
const WAVES = [2, 3] as const;

/** The way a hand goes round a skull, back to where it began. */
export const ring = (ellipse: Ellipse, hand: number): Vec2[] => {
  const seed = seedOf([ellipse.centre, ellipse.across, ellipse.down]);

  return Array.from({ length: RING + 1 }, (_, i): Vec2 => {
    const t = (i / RING) * Math.PI * 2;
    // The wander rides on the radius, so the skull breathes instead of wobbling.
    const r = WAVES.reduce((sum, wave) => sum + 0.25 * WANDER * hand * Math.sin(wave * t + Math.PI * noise(seed, wave)), 1);
    return placed(ellipse, [Math.cos(t) * r, Math.sin(t) * r]);
  });
};

/** A mark along a part of such a way. A ruler gives the bare line, to be stroked. */
export const drawnAlong = (points: readonly Vec2[], ink: Ink): string => 
  (ink.hand <= 0 ? polyline(points) : polyline(bandAlong(points, inkWidth(ink))) + CLOSE);

/** The pieces of an outline that lie past one of these edges. They overlap where they lie past two, so no seam is seen. */
const past = (edges: readonly Edge[], shape: readonly Vec2[]): Vec2[][] => {
  if (edges.some((edge) => shape.every((point) => edge(point) >= 0))) return [[...shape]];
  return edges.map((edge) => cutAt(shape, (point) => -edge(point))).filter((piece) => piece.length > 2);
};

/** The outline that a compass would draw, as the band between two ellipses. */
const ruledBand = ({ centre, across, down }: Ellipse, width: number): Vec2[] => {
  const grown = (half: Vec2, by: number): Vec2 => scale(half, 1 + by / len(half));
  const [outer = [], inner = []] = [width / 2, -width / 2].map((by) => {
    const edge = { centre, across: grown(across, by), down: grown(down, by) };
    return Array.from({ length: RING + 1 }, (_, i) => placed(edge, fromPolar((i * 360) / RING, 1)));
  });
  return [...outer, ...inner.reverse()];
};

/** A drawn skull - the pen goes round, and comes back onto its own beginning. Where something lies over it the pen is lifted. */
export const drawnEllipse = (ellipse: Ellipse, ink: Ink, clear: readonly (readonly Edge[])[] = []): string => {
  const mark = ink.hand <= 0 ? ruledBand(ellipse, ink.width) : bandRound(ring(ellipse, ink.hand).slice(0, -1), inkWidth(ink));
  const pieces = clear.reduce<Vec2[][]>((all, edges) => all.flatMap((piece) => past(edges, piece)), [mark]);
  return pieces.map((piece) => polyline(piece) + CLOSE).join('');
};
