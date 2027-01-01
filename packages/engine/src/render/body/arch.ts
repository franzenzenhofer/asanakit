/** The arch between two thighs, for every style with a body: how large it is, and how it bends. */
import { lerp, type Vec2 } from '../../core/vec2.js';

/** In statures: how far down the thigh the arch reaches at the most. */
export const ARCH = 0.045;

/** The share of the edge between the thighs that each side of the arch takes. */
export const SIDE = 0.48;

const STEPS = 6;

/** A smooth way from one place to another, that leaves and arrives in the direction of the corner. */
export const bend = (from: Vec2, corner: Vec2, to: Vec2): Vec2[] =>
  Array.from({ length: STEPS - 1 }, (_, i) => {
    const share = (i + 1) / STEPS;
    return lerp(lerp(from, corner, share), lerp(corner, to, share), share);
  });
