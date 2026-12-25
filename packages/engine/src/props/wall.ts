/**
 * A wall: an upright plane that stands on the floor. `at` = [x, z] is any point of the floor that it goes through, and
 * `yaw` says where its face looks. A wall has no end, so the piece that is shown reaches from the floor to above the figure
 * and from one side of it to the other, and does not depend on which of its points the file names.
 */
import { axisAngleDeg, rotateVec3 } from '../core/quat.js';
import { add3, dot3, scale3, sub3, type Vec3 } from '../core/vec3.js';
import { bodyPoints, roomAround } from './around.js';
import type { Surface } from './primitives.js';
import type { PropModule } from './shapes.js';

export const wallShapes: PropModule<'wall'> = ({ at: [x, z], yaw }, skeleton) => {
  const foot: Vec3 = [x, 0, z];
  /** To the right along the wall, for somebody who looks at its face. */
  const right = rotateVec3(axisAngleDeg([0, 1, 0], yaw), [1, 0, 0]);
  const body = bodyPoints(skeleton);
  const along = body.map((point) => dot3(sub3(point, foot), right));
  const room = roomAround(skeleton);
  const [from, to] = [Math.min(...along) - room, Math.max(...along) + room];
  const top = Math.max(0, ...body.map(([, y]) => y)) + room;

  const point = (sideways: number, up: number): Vec3 => add3(add3(foot, scale3(right, sideways)), [0, up, 0]);
  const wall: Surface = { kind: 'surface', corners: [point(from, 0), point(to, 0), point(to, top), point(from, top)] };
  return { drawn: [wall], solid: [wall] };
};
