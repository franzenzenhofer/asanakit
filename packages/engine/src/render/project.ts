import type { Bounds } from '../core/types.js';
import type { Vec2 } from '../core/vec2.js';

/**
 * Maps math coordinates (y up, origin at the figure's feet) into SVG user units
 * (y down, origin top-left). This is the only place the y-axis flips.
 */
export interface Projection {
  /** Project a point. */
  readonly p: (v: Vec2) => [number, number];
  /** From a place in the picture back to the point that `p` puts there. */
  readonly back: (at: Vec2) => Vec2;
  /** SVG units per stature unit - use it to scale every stroke width and radius. */
  readonly s: number;
}

const MIN_EXTENT = 1e-6;

export const unionBounds = (a: Bounds, b: Bounds): Bounds => ({
  minX: Math.min(a.minX, b.minX),
  minY: Math.min(a.minY, b.minY),
  maxX: Math.max(a.maxX, b.maxX),
  maxY: Math.max(a.maxY, b.maxY),
});

export const padBounds = (b: Bounds, pad: number): Bounds => ({
  minX: b.minX - pad,
  minY: b.minY - pad,
  maxX: b.maxX + pad,
  maxY: b.maxY + pad,
});

/** Fit `content` inside a width x height canvas, preserving aspect ratio and centring. */
export const fitProjection = (content: Bounds, width: number, height: number): Projection => {
  const bw = Math.max(content.maxX - content.minX, MIN_EXTENT);
  const bh = Math.max(content.maxY - content.minY, MIN_EXTENT);
  const s = Math.min(width / bw, height / bh);
  const offsetX = (width - bw * s) / 2;
  const offsetY = (height - bh * s) / 2;

  return {
    s,
    p: (v: Vec2): [number, number] => [
      offsetX + (v[0] - content.minX) * s,
      height - offsetY - (v[1] - content.minY) * s,
    ],
    back: ([x, y]) => [content.minX + (x - offsetX) / s, content.minY + (height - offsetY - y) / s],
  };
};

/** A size and a place for a figure that are not fitted to its picture, because it has to match its neighbours. */
export interface Stand {
  /** Picture units for one stature. */
  readonly scale: number;
  /** Where the floor (height 0 in the camera's view) lies, from the top edge of the picture. */
  readonly floor: number;
  /** What lies in the middle of the width, in statures to the right of the origin as the camera sees it. Without it the middle of the figure. */
  readonly middle?: number;
  /** The height that belongs to the figure, where something else stands in the picture too. Without it that is the whole height. */
  readonly room?: { readonly top: number; readonly bottom: number };
}

/** Put `content` on the given floor at the given scale, in the middle of the width unless something else is to be there. */
export const standProjection = ({ minX, maxX }: Bounds, width: number, { scale: s, floor, middle = (minX + maxX) / 2 }: Stand): Projection => {
  const left = width / 2 - middle * s;
  return {
    s,
    p: (v: Vec2): [number, number] => [left + v[0] * s, floor - v[1] * s],
    back: ([x, y]) => [(x - left) / s, (floor - y) / s],
  };
};

/** The same picture, `dy` further down the canvas. */
export const shiftProjection = (proj: Projection, dy: number): Projection => ({
  s: proj.s,
  p: (v): [number, number] => {
    const [x, y] = proj.p(v);
    return [x, y + dy];
  },
  back: ([x, y]) => proj.back([x, y - dy]),
});
