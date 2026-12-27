/**
 * How the whole body turns on its way from one pose to another.
 *
 * The shortest way between two rotations turns evenly about one axis. That is right for a body that lies on its side, but it
 * would take one that turns around and folds forward over its side. A body that is the same on both sides has a level line
 * through its hips, and it stays the same on both sides only as long as that line stays level. So where the line is nearer to
 * level than to upright at both ends, the body turns by three angles, each on its own way: `yaw`, where the line points,
 * `lean`, how far its left end is up, and `tip`, the somersault about it. Level at both ends is then level all the way.
 *
 * These are not the yaw, pitch and roll of a file. Their roll is lost where the front looks straight up or down, as in every
 * pose that lies, and there two bodies that are nearly one can have angles that are far apart. The three angles here are lost
 * only where the line is upright, and there the shortest way is taken.
 */
import { radToDeg, tidyDeg } from '../core/angles.js';
import {
  angleAbout, axisAngleDeg, conjugateQuat, mulQuat, rotateVec3, slerpQuat, yawPitchRollOf, type Quat, type YawPitchRoll,
} from '../core/quat.js';
import type { Vec3 } from '../core/vec3.js';

const LEFT: Vec3 = [1, 0, 0];
const UP: Vec3 = [0, 1, 0];
const FORWARD: Vec3 = [0, 0, 1];

const FULL_TURN = 360;
const HALF_TURN = 180;

/** From here on, in degrees, the line through the hips is nearer to upright than to level. */
const STEEP = 45;

/** An angle on its way round the circle, the shorter way. Exactly opposite it goes the way the two numbers go. */
const angleBetween = (from: number, to: number, share: number): number => {
  const way = (to - from) % FULL_TURN;
  return from + (Math.abs(way) > HALF_TURN ? way - Math.sign(way) * FULL_TURN : way) * share;
};

interface BodyAngles {
  readonly yaw: number;
  readonly lean: number;
  readonly tip: number;
}

type Side = 'left' | 'right';

export interface WholeWay {
  readonly from: Quat;
  readonly to: Quat;
  /** The side that the figure shows, if it has one. */
  readonly shows: Side | undefined;
}

const hipLine = (yaw: number, lean: number): Quat => mulQuat(axisAngleDeg(UP, yaw), axisAngleDeg(FORWARD, lean));

/**
 * To the back it is as far around by the left as by the right, and 180 and -180 are the same place. A figure that shows its left side
 * goes there by the right and every other one by the left, so that the way of a mirrored figure is the mirrored way.
 */
const backFor = (yaw: number, shows: Side | undefined): number => (yaw === HALF_TURN && shows === 'left' ? -HALF_TURN : yaw);

const bodyAnglesOf = (turn: Quat, shows: Side | undefined): BodyAngles => {
  const [x, y, z] = rotateVec3(turn, LEFT);
  const [yaw, lean] = [radToDeg(Math.atan2(-z, x)), radToDeg(Math.atan2(y, Math.sqrt(x * x + z * z)))];
  return { yaw: backFor(tidyDeg(yaw), shows), lean: tidyDeg(lean), tip: tidyDeg(angleAbout(LEFT, mulQuat(conjugateQuat(hipLine(yaw, lean)), turn))) };
};

const turnBetween = ({ from, to, shows }: WholeWay, share: number): Quat => {
  const [a, b] = [bodyAnglesOf(from, shows), bodyAnglesOf(to, shows)];
  if (Math.max(Math.abs(a.lean), Math.abs(b.lean)) >= STEEP) return slerpQuat(from, to, share);
  const between = (angle: keyof BodyAngles): number => angleBetween(a[angle], b[angle], share);
  return mulQuat(hipLine(between('yaw'), between('lean')), axisAngleDeg(LEFT, between('tip')));
};

/** The turn of the whole body after a share of the way, as a file says it. */
export const wholeTurnBetween = (way: WholeWay, share: number): YawPitchRoll => {
  const { yaw, pitch, roll } = yawPitchRollOf(turnBetween(way, share));
  return { yaw: tidyDeg(yaw), pitch: tidyDeg(pitch), roll: tidyDeg(roll) };
};
