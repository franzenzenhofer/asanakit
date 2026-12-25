/**
 * How a bone lies that is aimed in a direction: section 4.2 of docs/spec/format-v3.md, letter by letter.
 *
 * A direction says where a bone points and leaves open how it is turned about its own length. A direction at right
 * angles to the bone, its side mark, settles that: the formula says where the mark points for every direction. No
 * formula can do so without a break somewhere. This one breaks in two directions for each bone, 30 degrees behind the
 * side for a limb and 30 degrees below the side for the trunk, where hardly any asana aims.
 */
import { degToRad } from './angles.js';
import { axisAngleDeg, mulQuat, quatOfAxes, type Quat } from './quat.js';
import type { AimDirection, BoneDef } from './types.js';
import { add3, cross3, dot3, len3, normalize3, scale3, sub3, type Vec3 } from './vec3.js';

const LEFT: Vec3 = [1, 0, 0];
const UP: Vec3 = [0, 1, 0];
const BACK: Vec3 = [0, 0, -1];

/** How strongly the tilt draws the side mark. It decides where the two breaks lie. */
const TILT_SHARE = 2 / 3;

/** A side mark shorter than this has no direction: the bone points into one of the breaks. */
const NO_LENGTH = 1e-9;

interface SideMark {
  /** `s` of the specification: fixed in the bone, at right angles to it. */
  readonly mark: Vec3;
  /** `w`: where the mark is drawn to as the bone turns toward it. */
  readonly tilt: Vec3;
}

const sideMarkOf = ({ group, side, dir }: BoneDef): SideMark => {
  if (group === 'arm' || group === 'leg') return { mark: LEFT, tilt: BACK };
  // Collarbones and hip bones point sideways, so their mark is the upper edge.
  return { mark: side === 'center' ? LEFT : UP, tilt: scale3(dir, -1) };
};

/** The unit vector a direction names, seen from the root: from +z (the way it faces) toward +x (its left), then up. */
export const directionOf = ({ azimuth, elevation }: AimDirection): Vec3 => {
  const az = degToRad(azimuth);
  const el = degToRad(elevation);
  return [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
};

/** The part of `v` at right angles to the unit vector `axis`. */
const across = (v: Vec3, axis: Vec3): Vec3 => sub3(v, scale3(axis, dot3(v, axis)));

/** Where the side mark points when the bone points at `target`. */
const aimedMark = ({ mark, tilt }: SideMark, target: Vec3): Vec3 => {
  const p = dot3(target, mark);
  const aimed = across(add3(mark, scale3(tilt, TILT_SHARE * p)), target);
  return normalize3(len3(aimed) < NO_LENGTH ? across(scale3(tilt, p), target) : aimed);
};

/**
 * The axis along the bone that `twist` turns about, with the sign it has in `joints`. A foot twists about its sole
 * there, but an aimed foot about itself, so that the twist never changes where a bone points.
 */
export const aimedTwistAxis = ({ dir, twistAxis }: BoneDef): Vec3 => (dot3(dir, twistAxis) < 0 ? scale3(dir, -1) : dir);

/** How an aimed bone is turned against its rest position, seen from the root of the figure. */
export const aimRotation = (bone: BoneDef, direction: AimDirection): Quat => {
  const target = directionOf(direction);
  const sideMark = sideMarkOf(bone);
  const mark = aimedMark(sideMark, target);
  const aimed = quatOfAxes(
    [bone.dir, sideMark.mark, cross3(bone.dir, sideMark.mark)],
    [target, mark, cross3(target, mark)],
  );
  const { twist = 0 } = direction;
  return twist === 0 ? aimed : mulQuat(aimed, axisAngleDeg(aimedTwistAxis(bone), twist));
};
