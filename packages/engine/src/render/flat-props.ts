/** Ground, strap and wall as lines in the picture plane, the same for every camera. Goes with E5-12: `props/flat.ts`. */
import { add, scale, type Vec2 } from '../core/vec2.js';
import type { FlatProp } from '../props/flat.js';
import type { PropOf } from '../props/shapes.js';
import { resolveAnchor } from './anchor.js';
import type { ViewSkeleton } from './camera.js';

const STRAP_STEPS = 8;

/** A strap hangs, so it is walked through its own sag rather than drawn straight. */
const strapLine = (strap: PropOf<'strap'>, skeleton: ViewSkeleton): Vec2[] => {
  const a = resolveAnchor(strap.from, skeleton);
  const b = resolveAnchor(strap.to, skeleton);
  const mid = add(scale(add(a, b), 0.5), [0, -Math.abs(strap.sag)]);
  return Array.from({ length: STRAP_STEPS + 1 }, (_, i): Vec2 => {
    const t = i / STRAP_STEPS;
    const u = 1 - t;
    return [
      u * u * a[0] + 2 * u * t * mid[0] + t * t * b[0],
      u * u * a[1] + 2 * u * t * mid[1] + t * t * b[1],
    ];
  });
};

export const flatLine = (prop: FlatProp, skeleton: ViewSkeleton): Vec2[] => {
  switch (prop.type) {
    case 'ground':
      return [
        [-prop.width / 2, prop.y],
        [prop.width / 2, prop.y],
      ];
    case 'strap':
      return strapLine(prop, skeleton);
    case 'wall':
      return [
        [prop.x, skeleton.bounds.minY],
        [prop.x, skeleton.bounds.maxY],
      ];
  }
};
