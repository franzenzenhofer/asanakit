/**
 * How much of a muscle is shown across its way. Where its skin faces the camera it is as wide as it looks. At the edge of the
 * body a muscle looks narrow however wide it is, and the line of the body and the paper beside it take up what is left. There it
 * is a band along the inside of the line, just wide enough to be read.
 */
import { dist, type Vec2 } from '../../core/vec2.js';
import type { Vec3 } from '../../core/vec3.js';
import type { Rung } from './muscle-strips.js';
import { facingPart, onRing, type Ring } from './skin-rings.js';

/**
 * In radians: angles that are nearer to each other are the same. The last bit of a sine differs between machines, and it must
 * not decide what is drawn.
 */
const SAME_ANGLE = 1e-9;

/** The share of its width that has to face the camera. With less the muscle is on the far side, and only its edge comes round. */
const LEAST_FACING = 0.25;

/** In radians: a muscle that goes far round a limb is seen when this much of it has come round, though it is a smaller share. */
const ENOUGH_FACING = 0.35;

/** The most that a band takes up of a thin limb. */
const MOST_OF_LIMB = 0.9;

/** An angle as the one nearest to another: the ring has no beginning. Of the two that are half a turn away it is the greater one. */
const nearTo = (angle: number, other: number): number =>
  angle - 2 * Math.PI * Math.round((angle - other - SAME_ANGLE) / (2 * Math.PI));

const within = (value: number, [least, most]: Arc): number => Math.min(Math.max(value, least), most);

/** From one angle on a ring to another. */
export type Arc = readonly [from: number, to: number];

/** What an arc is looked at with. */
export interface Look {
  readonly toCamera: Vec3;
  /** A place in the picture, and how near to the camera it is. */
  readonly inPicture: (point: Vec3) => Vec3;
  /** Picture units for one unit of the figure. */
  readonly unit: number;
  /** In statures: the least width of a band at the edge of the body. */
  readonly band: number;
  /** How tall the figure is. */
  readonly scale: number;
}

/** Half a ring in the picture runs from one edge of the body to the other: where an angle on it lies between the two, from 0 to 1. */
const placeOf = (angle: number, [first, last]: Arc): number => (1 - Math.cos(((angle - first) / (last - first)) * Math.PI)) / 2;
const angleAt = (place: number, [first, last]: Arc): number => first + (Math.acos(1 - 2 * within(place, [0, 1])) / Math.PI) * (last - first);

/** An arc made wider until it takes up this share of the way across, away from the edge of the body that is nearer to it. */
const widened = ([from, to]: Arc, least: number, facing: Arc): Arc => {
  const [a, b] = [placeOf(from, facing), placeOf(to, facing)];
  if (b - a >= least) return [from, to];
  return a <= 1 - b + SAME_ANGLE ? [from, angleAt(a + least, facing)] : [angleAt(b - least, facing), to];
};

/** Half of a ring, or what else of it faces the camera, as angles on it. */
const facingArc = (ring: Ring, toCamera: Vec3): Arc | null => {
  const { middle, half } = facingPart(ring, toCamera);
  return half === 0 ? null : [middle - half, middle + half];
};

/** Whether all of a ring is seen: one on the end of a limb that points at the camera. */
const isWhole = ([from, to]: Arc): boolean => to - from >= 2 * Math.PI - SAME_ANGLE;

/** Whether a row across a muscle has to go round with the ring, because that is seen from its end. Elsewhere it is straight. */
export const isSeenFromItsEnd = (ring: Ring, { toCamera }: Look): boolean => {
  const facing = facingArc(ring, toCamera);
  return facing !== null && isWhole(facing);
};

/**
 * How near to the camera the skin of a ring is, at a place in the picture. A patch lies inside the edge of the body, and there the
 * skin comes toward the camera steeply: between the edge and the patch it has come a good part of the way.
 */
export const skinDepth = (ring: Ring, { toCamera, inPicture }: Look): ((at: Vec2) => number) => {
  const facing = facingArc(ring, toCamera);
  if (facing === null) return () => -Infinity;
  // Of a ring that is seen from its end every place is about equally near.
  if (isWhole(facing)) {
    const depth = inPicture(ring.centre)[2];
    return () => depth;
  }
  const [[x, y], [endX, endY]] = [inPicture(onRing(ring, facing[0])), inPicture(onRing(ring, facing[1]))];
  const [wayX, wayY] = [endX - x, endY - y];
  const long = Math.max(wayX * wayX + wayY * wayY, Number.MIN_VALUE);
  return ([atX, atY]) => inPicture(onRing(ring, angleAt(((atX - x) * wayX + (atY - y) * wayY) / long, facing)))[2];
};

/** The share of the width of a limb that a muscle takes up where a rung is, as it looks from the camera and before it is made wide enough to be read. */
export const shareAcross = ({ ring, middle, half }: Rung, { toCamera }: Look): number => {
  const facing = facingArc(ring, toCamera);
  if (facing === null || isWhole(facing)) return facing === null ? 0 : 1;
  const at = nearTo(middle, (facing[0] + facing[1]) / 2);
  return placeOf(within(at + half, facing), facing) - placeOf(within(at - half, facing), facing);
};

/** The part of a rung that is shown, as angles on its ring, or null if it is on the far side of the body. */
export const shownArc = ({ ring, middle, half, full, width }: Rung, { toCamera, inPicture, unit, scale, band }: Look): Arc | null => {
  const facing = facingArc(ring, toCamera);
  if (facing === null) return null;
  const at = nearTo(middle, (facing[0] + facing[1]) / 2);
  if (within(at + full, facing) - within(at - full, facing) < Math.min(2 * full * LEAST_FACING, ENOUGH_FACING) - SAME_ANGLE) return null;
  const arc: Arc = [within(at - half, facing), within(at + half, facing)];
  const edge = (angle: number): Vec2 => {
    const [x, y] = inPicture(onRing(ring, angle));
    return [x, y];
  };
  const across = dist(edge(facing[0]), edge(facing[1]));
  if (across === 0 || isWhole(facing)) return arc;
  const fullness = full === 0 ? 0 : half / full;
  const least = Math.min(band * scale * unit * fullness, width * unit, MOST_OF_LIMB * across * fullness);
  return widened(arc, least / across, facing);
};
