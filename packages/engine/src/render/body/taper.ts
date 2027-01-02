/**
 * A part of the body in the picture: two balls of different size and everything between them.
 *
 * A camera without perspective sees a ball as a disc of the same radius from everywhere, and what lies between two balls
 * as what lies between their discs. So the shape follows from the two discs alone. A limb that points at the
 * camera is short by itself, and from its end it is one disc.
 */
import { add, dot, len, lerp, scale, sub, type Vec2 } from '../../core/vec2.js';
import { arcTo, CLOSE, lineTo, moveTo } from '../path.js';

export interface Disc {
  readonly centre: Vec2;
  readonly radius: number;
}

export interface Taper {
  readonly from: Disc;
  readonly to: Disc;
}

/** The directions in which a taper lies in the picture, all of length 1. */
interface Directions {
  readonly along: Vec2;
  /** From the centre of either disc to where the left and the right side touch it, seen on the way from `from` to `to`. */
  readonly left: Vec2;
  readonly right: Vec2;
}

/** None when one disc lies inside the other: then there is no side that touches both. */
const directionsOf = ({ from, to }: Taper): Directions | null => {
  const way = sub(to.centre, from.centre);
  const distance = len(way);
  const thinner = from.radius - to.radius;
  if (distance <= Math.abs(thinner)) return null;
  const along = scale(way, 1 / distance);
  // A side stands at right angles to both of its spokes, so they lean toward the thinner end by this much.
  const lean = thinner / distance;
  const forward = scale(along, lean);
  // The picture has y down, so this is a quarter turn to the left.
  const sideways = scale([along[1], -along[0]], Math.sqrt(1 - lean * lean));
  return { along, left: add(forward, sideways), right: sub(forward, sideways) };
};

const onRim = ({ centre, radius }: Disc, direction: Vec2): Vec2 => add(centre, scale(direction, radius));

/** Clockwise round the disc to its rim in this direction, by half a circle or less. */
const roundTo = (disc: Disc, direction: Vec2): string =>
  arcTo({ radius: disc.radius, turn: 'clockwise', part: 'small' }, onRim(disc, direction));

const discPath = (disc: Disc): string =>
  moveTo(onRim(disc, [1, 0])) + roundTo(disc, [-1, 0]) + roundTo(disc, [1, 0]) + CLOSE;

/** Each end is drawn as two arcs that meet at its tip. One arc would be lost where it is nearly a whole circle. */
export const taperPath = (taper: Taper): string => {
  const { from, to } = taper;
  const directions = directionsOf(taper);
  if (directions === null) return discPath(from.radius > to.radius ? from : to);
  const { along, left, right } = directions;
  return [
    moveTo(onRim(from, left)),
    lineTo(onRim(to, left)),
    roundTo(to, along),
    roundTo(to, right),
    lineTo(onRim(from, right)),
    roundTo(from, scale(along, -1)),
    roundTo(from, left),
    CLOSE,
  ].join('');
};

/** Degrees from corner to corner in an outline of corners. With twice as much the end of a thigh has edges at the size of a printed page. */
const CORNER_STEP = 5.625;

/** The way round a disc from one direction to another, clockwise, as the directions of its corners: half a circle at most. */
const waysRound = (from: Vec2, to: Vec2): Vec2[] => {
  const turn = Math.acos(Math.min(1, Math.max(-1, dot(from, to))));
  const steps = Math.max(1, Math.ceil((turn * 180) / Math.PI / CORNER_STEP - 1e-6));
  return Array.from({ length: steps + 1 }, (_, i) => {
    if (i === 0 || i === steps) return i === 0 ? from : to;
    const angle = (turn * i) / steps;
    // The picture has y down, so a clockwise turn goes from x to y.
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return [from[0] * cos - from[1] * sin, from[0] * sin + from[1] * cos];
  });
};

/** The corners round one end of a taper, as directions from its centre. */
interface End {
  readonly disc: Disc;
  readonly ways: readonly Vec2[];
}

const QUARTERS: readonly Vec2[] = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]];

/** The ends that the outline goes round, clockwise in the picture. It is only one where the other lies inside it. */
const endsOf = (taper: Taper): End[] => {
  const { from, to } = taper;
  const directions = directionsOf(taper);
  if (directions === null) {
    return [{ disc: from.radius > to.radius ? from : to, ways: QUARTERS.slice(1).flatMap((direction, i) => waysRound(QUARTERS[i] as Vec2, direction).slice(1)) }];
  }
  const { along, left, right } = directions;
  const back = scale(along, -1);
  return [
    { disc: to, ways: [...waysRound(left, along), ...waysRound(along, right).slice(1)] },
    { disc: from, ways: [...waysRound(right, back), ...waysRound(back, left).slice(1)] },
  ];
};

/**
 * The same shape as `taperPath`, as corners clockwise in the picture: one outline for each margin, by which it is moved outward. A margin does not
 * change the directions of the corners, so they are worked out once. Worked out for each, discs that touch from inside would be one shape
 * here and another there, by rounding.
 */
export const taperAt = (taper: Taper): ((margins: readonly number[]) => Vec2[][]) => {
  let ends: readonly End[] | null = null;
  return (margins) => {
    const known = (ends ??= endsOf(taper));
    return margins.map((margin) => known.flatMap(({ disc: { centre, radius }, ways }) => ways.map((way) => onRim({ centre, radius: radius + margin }, way))));
  };
};

/** The same for a shape that is asked for once. */
export const taperOutline = (taper: Taper, margin: number): Vec2[] => taperAt(taper)([margin])[0] as Vec2[];

/**
 * The part of a taper that lies farther than `distance` from its start, or null. It begins with a disc of its own, so the
 * whole of it is beyond.
 */
export const taperBeyond = ({ from, to }: Taper, distance: number): Taper | null => {
  const length = len(sub(to.centre, from.centre));
  // Its first disc has the radius it has there: r = from + (to - from) * share, and centre - r is to lie at `distance`.
  const share = (distance + from.radius) / (length + from.radius - to.radius);
  if (!(share >= 0 && share < 1)) return null;
  const first: Disc = { centre: lerp(from.centre, to.centre, share), radius: from.radius + (to.radius - from.radius) * share };
  return { from: first, to };
};
