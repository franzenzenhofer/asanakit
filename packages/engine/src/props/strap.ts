/**
 * A strap from one landmark to another. It hangs down in the room, not in the picture: a quadratic Bezier curve whose
 * control point is the middle between the two ends, lowered by `sag`.
 */
import { add3, scale3, type Vec3 } from '../core/vec3.js';
import type { Polyline } from './primitives.js';
import type { PropModule } from './shapes.js';

/** Enough that the hanging strap looks round. */
const STEPS = 8;

/** An estimate, in statures. In the 3D model a strap is a round cord, not a flat band. */
const RADIUS = 0.004;

export const strapShapes: PropModule<'strap'> = ({ from, to, sag }, { landmarks }) => {
  const [a, b] = [landmarks[from], landmarks[to]];
  const low = add3(scale3(add3(a, b), 0.5), [0, -Math.abs(sag), 0]);
  const hanging = (t: number): Vec3 => {
    const u = 1 - t;
    return add3(add3(scale3(a, u * u), scale3(low, 2 * u * t)), scale3(b, t * t));
  };
  const strap: Polyline = {
    kind: 'polyline',
    points: Array.from({ length: STEPS + 1 }, (_, i) => hanging(i / STEPS)),
    radius: RADIUS,
  };
  return { drawn: [strap], solid: [strap] };
};
