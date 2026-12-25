import type { Vec2 } from '../core/vec2.js';
import type { Anchor } from '../format/schema.js';
import type { ViewSkeleton } from './camera.js';

/** Where an anchor is in the picture. */
export const resolveAnchor = (anchor: Anchor, skeleton: ViewSkeleton): Vec2 =>
  typeof anchor === 'string' ? skeleton.landmarks[anchor] : [anchor[0], anchor[1]];
