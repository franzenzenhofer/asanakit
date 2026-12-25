/**
 * Rotations as unit quaternions `[x, y, z, w]`, in plain numbers of double precision. Quaternions never appear in
 * pose files - YAML speaks degrees about anatomical axes - but every rotation
 * inside the solver is one of these.
 */
import { degToRad, radToDeg } from './angles.js';
import { add3, cross3, dot3, len3, normalize3, scale3, type Vec3 } from './vec3.js';

export type Quat = readonly [number, number, number, number];

export const QUAT_IDENTITY: Quat = [0, 0, 0, 1];

/** Rotation of `deg` degrees about `axis` (right-hand rule). The axis may have any length but 0. */
export const axisAngleDeg = (axis: Vec3, deg: number): Quat => {
  const half = degToRad(deg) * 0.5;
  return [...scale3(normalize3(axis), Math.sin(half)), Math.cos(half)];
};

/** `a` after `b`: the combined rotation applies `b` first, then `a`. */
export const mulQuat = ([ax, ay, az, aw]: Quat, [bx, by, bz, bw]: Quat): Quat => [
  ax * bw + aw * bx + ay * bz - az * by,
  ay * bw + aw * by + az * bx - ax * bz,
  az * bw + aw * bz + ax * by - ay * bx,
  aw * bw - ax * bx - ay * by - az * bz,
];

/** The inverse rotation. (Unit quaternions only - which is all of them here.) */
export const conjugateQuat = ([x, y, z, w]: Quat): Quat => [-x, -y, -z, w];

/** With q the first three parts of the quaternion and t = 2 (q x v), the turned vector is v + w t + q x t. */
export const rotateVec3 = ([qx, qy, qz, qw]: Quat, [vx, vy, vz]: Vec3): Vec3 => {
  const [tx, ty, tz] = scale3(cross3([qx, qy, qz], [vx, vy, vz]), 2);
  return [
    vx + qw * tx + qy * tz - qz * ty,
    vy + qw * ty + qz * tx - qx * tz,
    vz + qw * tz + qx * ty - qy * tx,
  ];
};

/** The angle in degrees of a rotation that turns about the unit vector `axis` and nothing else. */
export const angleAbout = (axis: Vec3, [x, y, z, w]: Quat): number =>
  2 * radToDeg(Math.atan2(dot3(axis, [x, y, z]), w));

/** Three unit vectors at right angles to each other, right-handed. */
export type Axes = readonly [Vec3, Vec3, Vec3];

const normalizeQuat = (q: Quat): Quat => {
  const [x, y, z, w] = q;
  const k = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  return [x * k, y * k, z * k, w * k];
};

/**
 * The rotation that takes the axes of space to `m`, the columns of its matrix. Each part of the quaternion can be read
 * off the matrix by dividing by another one, so this divides by a large one: w, or else the largest of x, y and z.
 */
const quatOfColumns = (m: Axes): Quat => {
  const trace = m[0][0] + m[1][1] + m[2][2];
  if (trace > 0) {
    const root = Math.sqrt(trace + 1);
    const k = 0.5 / root;
    return [(m[1][2] - m[2][1]) * k, (m[2][0] - m[0][2]) * k, (m[0][1] - m[1][0]) * k, 0.5 * root];
  }
  const bigger = m[1][1] > m[0][0] ? 1 : 0;
  const i = m[2][2] > m[bigger][bigger] ? 2 : bigger;
  const [j, k] = ([[1, 2], [2, 0], [0, 1]] as const)[i];
  const root = Math.sqrt(m[i][i] - m[j][j] - m[k][k] + 1);
  const share = 0.5 / root;
  const parts: [number, number, number, number] = [0, 0, 0, (m[j][k] - m[k][j]) * share];
  parts[i] = 0.5 * root;
  parts[j] = (m[j][i] + m[i][j]) * share;
  parts[k] = (m[k][i] + m[i][k]) * share;
  return parts;
};

/** The rotation that carries each axis of `from` to the same axis of `to`. */
export const quatOfAxes = (from: Axes, to: Axes): Quat => {
  /** Where the rotation takes one axis of space: that is a column of its matrix. */
  const column = (i: 0 | 1 | 2): Vec3 =>
    add3(add3(scale3(to[0], from[0][i]), scale3(to[1], from[1][i])), scale3(to[2], from[2][i]));
  return normalizeQuat(quatOfColumns([column(0), column(1), column(2)]));
};

/**
 * This close to opposite, in radians, two directions are taken as opposite. Closer than that the axis between them
 * is lost in rounding by more than the turn is then wrong.
 */
const OPPOSITE = 1e-8;

/**
 * The shortest rotation that carries the direction `from` to the direction `to`. To the opposite direction every half
 * turn is equally short; then it is the one about the axis at right angles to `from` and z, or x if `from` lies near z.
 */
export const rotationTo = (from: Vec3, to: Vec3): Quat => {
  const [a, b] = [normalize3(from), normalize3(to)];
  // Twice the cosine of half the angle, and exact where the two directions nearly cancel out.
  const both = len3(add3(a, b));
  if (both < OPPOSITE) return [...normalize3(cross3(a, Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), 0];
  return normalizeQuat([...scale3(cross3(a, b), 1 / both), both / 2]);
};

/** Below this sine two rotations are so close that a straight line between them is as good, and safe to divide by. */
const CLOSE_TOGETHER = 1e-6;

/** The rotation that is `share` of the way from `a` to `b`, by the shorter way round: `b` and `-b` are one rotation. */
export const slerpQuat = (a: Quat, b: Quat, share: number): Quat => {
  const cosine = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const angle = Math.acos(Math.min(1, Math.abs(cosine)));
  const sine = Math.sin(angle);
  const [ofA, ofB] = sine < CLOSE_TOGETHER
    ? [1 - share, share]
    : [Math.sin((1 - share) * angle) / sine, Math.sin(share * angle) / sine];
  const k = cosine < 0 ? -ofB : ofB;
  return normalizeQuat([a[0] * ofA + b[0] * k, a[1] * ofA + b[1] * k, a[2] * ofA + b[2] * k, a[3] * ofA + b[3] * k]);
};

/**
 * Root orientation from yaw/pitch/roll in degrees, applied roll first, then
 * pitch, then yaw: yaw turns about +y (positive faces the figure toward its
 * left), pitch tips forward about +x (positive leans toward +z), roll
 * cartwheels about +z (positive lifts the left side, so the figure leans to its right).
 */
export const yawPitchRollDeg = (yaw: number, pitch: number, roll: number): Quat =>
  mulQuat(axisAngleDeg([0, 1, 0], yaw), mulQuat(axisAngleDeg([1, 0, 0], pitch), axisAngleDeg([0, 0, 1], roll)));
