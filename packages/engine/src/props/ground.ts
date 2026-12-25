/**
 * The ground: a round piece of the floor in the middle of the room. It is round because it has no direction: seen from eye
 * level it is the same line for every camera, and it needs no `yaw`. It always reaches beyond the figure.
 */
import type { Vec3 } from '../core/vec3.js';
import { bodyPoints, roomAround } from './around.js';
import { ROUND_CORNERS, type Surface } from './primitives.js';
import type { PropModule } from './shapes.js';

/** In statures. In the 3D model the ground lies this much lower: in one plane with the top of a mat the two would flicker. */
const UNDER_MAT = 0.0005;

export const groundShapes: PropModule<'ground'> = ({ y, width }, skeleton) => {
  const reach = Math.max(...bodyPoints(skeleton).map(([x, , z]) => Math.hypot(x, z)));
  const radius = Math.max(width / 2, reach + roomAround(skeleton));
  const at = (height: number): Surface => ({
    kind: 'surface',
    corners: Array.from({ length: ROUND_CORNERS }, (_, i): Vec3 => {
      const angle = (i / ROUND_CORNERS) * Math.PI * 2;
      return [Math.cos(angle) * radius, height, -Math.sin(angle) * radius];
    }),
  });
  return { drawn: [at(y)], solid: [at(y - UNDER_MAT)] };
};
