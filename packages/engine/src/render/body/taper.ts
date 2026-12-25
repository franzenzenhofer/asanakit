/**
 * A part of the body in the picture: two balls of different size and everything between them.
 *
 * A camera without perspective sees a ball as a disc of the same radius from everywhere, and what lies between two balls
 * as what lies between their discs. So the shape follows from the two discs alone. A limb that points at the
 * camera is short by itself, and from its end it is one disc.
 */
import { add, dot, len, lerp, scale, sub, type Vec2 } from '../../core/vec2.js';
import { arcTo, CLOSE, lineTo, moveTo, polyline } from '../path.js';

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

/**
 * The line round a segment that grows out of the trunk: both sides and the round tip. It is open at `from`, because the
 * trunk is round there itself. A segment that points at the camera has no sides, so its line is the whole disc.
 */
export const openTaperPath = (taper: Taper): string => {
  const { from, to } = taper;
  const directions = directionsOf(taper);
  if (directions === null) return taperPath(taper);
  const { along, left, right } = directions;
  return [
    moveTo(onRim(from, left)),
    lineTo(onRim(to, left)),
    roundTo(to, along),
    roundTo(to, right),
    lineTo(onRim(from, right)),
  ].join('');
};

const thinned = ({ centre, radius }: Disc, by: number): Disc => ({ centre, radius: Math.max(radius - by, 0) });

/** The room between the two lines of a segment. */
export const insideOf = ({ from, to }: Taper, lineWidth: number): Taper => ({
  from: thinned(from, lineWidth / 2),
  to: thinned(to, lineWidth / 2),
});

/**
 * The paper to lay down where the next segment joins at `from`, so that its round end draws no line across this one: the
 * room between the two lines of this segment, from the joint until just past that round end, or all of it when it is
 * too short for that. Farther on the lines of the next segment stay: in a fold they are the crease.
 */
export const openingPath = (taper: Taper, lineWidth: number): string => {
  const { from } = taper;
  const inside = insideOf(taper, lineWidth);
  const directions = directionsOf(inside);
  if (directions === null) return taperPath(inside);

  const { along, left, right } = directions;
  const alongOf = (point: Vec2): number => dot(sub(point, from.centre), along);
  const reach = from.radius + lineWidth;
  const [start, end] = [onRim(inside.from, left), onRim(inside.to, left)];
  if (alongOf(end) < reach) return taperPath(inside);
  // Both sides are equally long, so what cuts one of them straight across cuts the other.
  const share = (reach - alongOf(start)) / (alongOf(end) - alongOf(start));
  const cut = (side: Vec2): Vec2 => lerp(onRim(inside.from, side), onRim(inside.to, side), share);
  return polyline([start, cut(left), cut(right), onRim(inside.from, right)]) + CLOSE;
};
