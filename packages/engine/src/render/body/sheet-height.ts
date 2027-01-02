/**
 * How high a muscle lies over the rings of the trunk, in space. The trunk also reaches out to the shoulders and the hips, and there
 * its surface bulges over the rings. A picture lets a muscle show through such a bulge, and a sheet in space has to lie on it.
 */
import { add3, dot3, len3, normalize3, scale3, sub3, type Vec3 } from '../../core/vec3.js';
import type { Rung, Strip } from './muscle-strips.js';
import { type Band, inside } from './muscle-regions.js';
import { onRing } from './skin-rings.js';

/** How far the body lies over a place on the skin, looked for outward from it and no farther than `reach`. 0 if nothing does. */
export type Over = (place: Vec3, outward: Vec3, reach: number) => number;

/** The way up from a rung of a strip, which lies at a share of the way of its muscle, for each place from -1 to 1 across it. */
export type HeightAt = (rung: Rung, along: number) => (across: number) => Vec3;

/** Steps in which the heights are looked up, along a strip and across it. */
const ALONG = 16;
const ACROSS = 12;

/**
 * The steepest way up, as height over distance. Where the body bulges like a wall, one point would be up and the next one down, and in
 * the steep face between them two sheets that lie a hair apart would be one. So the muscle goes into such a wall and comes out above it.
 */
const STEEPEST = 2;

/**
 * The way up from an angle of a rung: where the skin looks to. On the trunk a muscle of the back goes up to the back and one of the front
 * to the front, and only one on the flank to the side: at the neck the skin looks along the shoulder, and a muscle would be drawn out on it.
 */
const upFrom = ({ ring: { left, front }, middle }: Rung, angle: number, on: Strip['on']): Vec3 => {
  const axis = (along: Vec3, share: number): Vec3 => scale3(along, share / dot3(along, along));
  const sideways = on === 'torso' ? Math.sin(middle) ** 2 : 1;
  return normalize3(add3(axis(left, sideways * Math.sin(angle)), axis(front, Math.cos(angle))));
};

interface Knot {
  readonly place: Vec3;
  height: number;
}

/**
 * Nowhere steeper than allowed: what is too high beside a low place is lowered. Raising the low place instead would lift a muscle off the
 * body. Once down the net and once up, each from its neighbours before.
 */
const smooth = (net: readonly (readonly Knot[])[]): void => {
  const lower = (knot: Knot, beside: Knot | undefined): void => {
    if (beside !== undefined) knot.height = Math.min(knot.height, beside.height + STEEPEST * len3(sub3(knot.place, beside.place)));
  };
  const pass = (rows: readonly (readonly Knot[])[]): void => rows.forEach((row, i) => {
    row.forEach((knot, k) => [-1, 0, 1].forEach((by) => lower(knot, rows[i - 1]?.[k + by])));
    row.forEach((knot, k) => lower(knot, row[k - 1]));
    for (let k = row.length - 2; k >= 0; k -= 1) lower(row[k] as Knot, row[k + 1]);
  });
  pass(net);
  pass([...net].reverse());
};

const between = (from: number, to: number, share: number): number => from + (to - from) * share;

/** The height between four knots. One for all sheets of a strip, so that a patch and the ground under it go up together. */
const heightIn = (net: readonly (readonly Knot[])[], along: number, across: number): number => {
  const [row, column] = [Math.min(Math.floor(along * ALONG), ALONG - 1), Math.min(Math.floor(across * ACROSS), ACROSS - 1)];
  const at = (i: number, k: number): number => net[i]?.[k]?.height ?? 0;
  const [down, aside] = [along * ALONG - row, across * ACROSS - column];
  return between(between(at(row, column), at(row, column + 1), aside), between(at(row + 1, column), at(row + 1, column + 1), aside), down);
};

const withinOne = (share: number): number => Math.min(Math.max(share, 0), 1);

/** What the heights of a strip are made from: its rungs as they are laid, and how far inside their rings the surface of the body is. */
export interface Ground {
  readonly on: Strip['on'];
  readonly rungAt: (share: number) => Rung;
  readonly skin: number;
  readonly over: (place: Vec3, outward: Vec3) => number;
}

/** The way up at every place of a band of a strip. */
export const heightsOf = ([first, last]: Band, { on, rungAt, skin, over }: Ground): HeightAt => {
  const net = Array.from({ length: ALONG + 1 }, (_, i) => {
    const rung = rungAt(between(first, last, i / ALONG));
    const { ring, middle, half } = rung;
    return Array.from({ length: ACROSS + 1 }, (__, k): Knot => {
      const angle = middle + half * ((2 * k) / ACROSS - 1);
      const place = onRing(inside(ring, skin), angle);
      return { place, height: over(place, upFrom(rung, angle, on)) };
    });
  });
  if (net.every((row) => row.every(({ height }) => height === 0))) return () => () => [0, 0, 0];
  smooth(net);
  return (rung, along) => (across) =>
    scale3(upFrom(rung, rung.middle + rung.half * across, on), heightIn(net, withinOne((along - first) / (last - first)), withinOne((across + 1) / 2)));
};
