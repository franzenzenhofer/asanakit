/**
 * The sole of a planted foot tips a little under a shin that leans further. Heel and toes stay in their place, so it is a roll of
 * the foot about its own length, and all that a file says of it is its `twist`. A planted hand does the same under its forearm.
 */
import { axisAngleDeg, mulQuat } from '../core/quat.js';
import type { Limb } from './limb.js';
import type { Posture } from './posture.js';
import { wholeTwist, type WrittenLimb } from './whole-degrees.js';

/** In one call, in degrees, the least first. */
const TIPS = [0, 1, -1, 2, -2, 5, -5];

/** A foot of free roll needs none: nobody sees how it lies, and lint turns it as it likes. */
export const tipsFor = ({ bones: [, , foot] }: Limb): readonly number[] => (foot.free ? [0] : TIPS);

/** The same number is the same tip on both sides, inward or outward. */
export const tipped = (limb: Limb, degrees: number): Limb => {
  if (degrees === 0) return limb;
  const [upper, lower, foot] = limb.bones;
  const tip = axisAngleDeg(foot.def.dir, foot.def.side === 'right' ? -degrees : degrees);
  return { ...limb, bones: [upper, lower, { ...foot, orientation: mulQuat(foot.orientation, tip), drawn: mulQuat(foot.drawn, tip) }] };
};

/** What to write of a planted limb, with the twist of a foot that tipped. One that lies as before keeps the numbers it has. */
export const withTip = (written: WrittenLimb, before: Limb, { aim, toRoot }: Posture): WrittenLimb => {
  const { def, orientation } = written.limb.bones[2];
  const now = aim[def.id];
  if (now === undefined || orientation === before.bones[2].orientation) return written;
  const direction = { azimuth: now.azimuth, elevation: now.elevation };
  const [upper, lower] = written.directions;
  return { ...written, directions: [upper, lower, { ...direction, twist: wholeTwist(def, direction, mulQuat(toRoot, orientation)) }] };
};
