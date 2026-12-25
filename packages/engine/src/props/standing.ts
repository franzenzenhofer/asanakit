/** Where a piece of furniture stands: `at` and `y` place the middle of its underside, `yaw` turns it about that point. */
import { axisAngleDeg, rotateVec3, type Quat } from '../core/quat.js';
import { add3, type Vec3 } from '../core/vec3.js';

export interface Standing {
  readonly at: readonly [number, number];
  readonly y: number;
  readonly yaw: number;
}

export const turnOf = ({ yaw }: Standing): Quat => axisAngleDeg([0, 1, 0], yaw);

/** From the prop's own axes (x across, y up from its underside, z to the front) into the world. */
export const inRoom = (prop: Standing, own: Vec3): Vec3 =>
  add3([prop.at[0], prop.y, prop.at[1]], rotateVec3(turnOf(prop), own));
