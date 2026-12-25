/**
 * Quaternion helpers on top of gl-matrix (MIT). Quaternions never appear in
 * pose files - YAML speaks degrees about anatomical axes - but every rotation
 * inside the solver is one of these.
 */
import { quat as gl, vec3 as glv } from 'gl-matrix';
import { degToRad, radToDeg } from './angles.js';
import { add3, dot3, normalize3, scale3, type Vec3 } from './vec3.js';

export type Quat = readonly [number, number, number, number];

export const QUAT_IDENTITY: Quat = [0, 0, 0, 1];

const out = (): [number, number, number, number] => [0, 0, 0, 1];

/** Rotation of `deg` degrees about `axis` (right-hand rule; axis need not be unit). */
export const axisAngleDeg = (axis: Vec3, deg: number): Quat =>
  gl.setAxisAngle(out(), normalize3(axis), degToRad(deg)) as [number, number, number, number];

/** `a` after `b`: the combined rotation applies `b` first, then `a`. */
export const mulQuat = (a: Quat, b: Quat): Quat => gl.multiply(out(), a, b) as [number, number, number, number];

/** The inverse rotation. (Unit quaternions only - which is all of them here.) */
export const conjugateQuat = (q: Quat): Quat => gl.conjugate(out(), q) as [number, number, number, number];

export const rotateVec3 = (q: Quat, v: Vec3): Vec3 =>
  glv.transformQuat([0, 0, 0], v, q) as [number, number, number];

/** The angle in degrees of a rotation that turns about the unit vector `axis` and nothing else. */
export const angleAbout = (axis: Vec3, [x, y, z, w]: Quat): number =>
  2 * radToDeg(Math.atan2(dot3(axis, [x, y, z]), w));

/** Three unit vectors at right angles to each other, right-handed. */
export type Axes = readonly [Vec3, Vec3, Vec3];

/** The rotation that carries each axis of `from` to the same axis of `to`. */
export const quatOfAxes = (from: Axes, to: Axes): Quat => {
  /** Where the rotation takes one axis of space: that is a column of its matrix. */
  const column = (i: 0 | 1 | 2): Vec3 =>
    add3(add3(scale3(to[0], from[0][i]), scale3(to[1], from[1][i])), scale3(to[2], from[2][i]));
  return gl.normalize(out(), gl.fromMat3(out(), [...column(0), ...column(1), ...column(2)])) as [number, number, number, number];
};

/**
 * Root orientation from yaw/pitch/roll in degrees, applied roll first, then
 * pitch, then yaw: yaw turns about +y (positive faces the figure toward its
 * left), pitch tips forward about +x (positive leans toward +z), roll
 * cartwheels about +z (positive lifts the left side, so the figure leans to its right).
 */
export const yawPitchRollDeg = (yaw: number, pitch: number, roll: number): Quat =>
  mulQuat(axisAngleDeg([0, 1, 0], yaw), mulQuat(axisAngleDeg([1, 0, 0], pitch), axisAngleDeg([0, 0, 1], roll)));
