import { describe, expect, test } from 'vitest';
import { radToDeg } from '../core/angles.js';
import { aimRotation } from '../core/aim.js';
import { jointQuat } from '../core/joints.js';
import { axisAngleDeg, conjugateQuat, mulQuat, QUAT_IDENTITY, rotateVec3, type Quat } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import type { BoneDef, BoneId, JointRotation } from '../core/types.js';
import { beyondRange, measuredJointAngles } from './decompose.js';
import { channelsOf, isHinge, rangeAt, ROM, type Range } from './rom.js';
import { soundRolls, type LimbBone } from './sound-rolls.js';

const LIMBS: readonly (readonly BoneId[])[] = [
  ['clavicleL', 'upperArmL', 'forearmL', 'handL'], ['clavicleR', 'upperArmR', 'forearmR', 'handR'],
  ['hipL', 'thighL', 'shinL', 'footL'], ['hipR', 'thighR', 'shinR', 'footR'],
];
const BODIES = 40;

/** Numbers from 0 to 1 that look random and are the same every time. */
const numbersFrom = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
};

const definitionOf = (id: BoneId): BoneDef => DEFAULT_RIG.bones.find((bone) => bone.id === id) as BoneDef;

/** An angle of a body, every second time within a hundredth of an end of its range, where there is least room to roll. */
const angleWithin = (next: () => number, min: number, max: number): number => {
  const share = next();
  if (next() < 0.5) return min + share * (max - min);
  return next() < 0.5 ? min + (share * (max - min)) / 100 : max - (share * (max - min)) / 100;
};

/** A straight limb leaves the roll of its upper bone open, a bent one does not. */
type Kind = 'bent' | 'straight';

const bodyJoint = (bone: BoneId, next: () => number, kind: Kind): JointRotation => {
  const { min: least, max: most } = ROM[bone].flex as Range;
  const flex = kind === 'straight' && isHinge(bone) ? next() / 2 : angleWithin(next, least, most);
  const others = channelsOf(bone).filter((channel) => channel !== 'flex').map((channel) => {
    const { min, max } = rangeAt(bone, channel, flex) as Range;
    return [channel, angleWithin(next, min, max)];
  });
  return { flex, abduct: 0, twist: 0, ...(Object.fromEntries(others) as Partial<JointRotation>) };
};

/** The bone as `aim` draws it when it is only told where to point. */
const aimedLike = (bone: BoneDef, orientation: Quat): Quat => {
  const [x, y, z] = rotateVec3(orientation, bone.dir);
  return aimRotation(bone, { azimuth: radToDeg(Math.atan2(x, z)), elevation: radToDeg(Math.atan2(y, Math.hypot(x, z))) });
};

/** A limb built from joint angles within all ranges, of which the bones that are `free` keep the direction alone. */
const limbOfBody = (ids: readonly BoneId[], next: () => number, { kind, free }: { kind: Kind; free: readonly boolean[] }): readonly LimbBone[] => {
  let parent: Quat = QUAT_IDENTITY;
  return ids.map((id, i) => {
    const bone = definitionOf(id);
    parent = mulQuat(parent, jointQuat(bone, bodyJoint(id, next, kind)));
    return { bone, orientation: free[i] === true ? aimedLike(bone, parent) : parent, free: free[i] === true };
  });
};

const mostBeyond = (limb: readonly LimbBone[], rolls: readonly number[]): number => {
  const turned = limb.map(({ bone, orientation }, i) => mulQuat(orientation, axisAngleDeg(bone.dir, rolls[i] ?? 0)));
  return Math.max(...limb.map(({ bone }, i) =>
    beyondRange(bone, measuredJointAngles(bone, mulQuat(conjugateQuat(turned[i - 1] ?? QUAT_IDENTITY), turned[i] as Quat)))));
};

const FREE = { 'all bones': [true, true, true, true], 'all but the hand or foot': [true, true, true, false], 'all but the forearm or shin': [true, true, false, true],
  'all but the upper bone': [true, false, true, true], 'all but the girdle bone': [false, true, true, true] };

describe('a limb of a body whose bones are only told where to point', () => {
  describe.each(Object.entries(FREE))('with free rolls of %s', (_, free) => {
    test.each(['bent', 'straight'] as const)('is always found a way to roll that is within every range, when it is %s', (kind) => {
      for (const ids of LIMBS) {
        const next = numbersFrom(2026);
        for (let i = 0; i < BODIES; i += 1) {
          const limb = limbOfBody(ids, next, { kind, free });
          const ways = soundRolls(QUAT_IDENTITY, limb, 0);
          expect(ways, `${ids[1]} ${i}`).not.toEqual([]);
          // A thousandth more than nothing: a knee that is nearly straight may give sideways by less than lint sees.
          if (kind === 'bent') expect(Math.max(...ways.map((rolls) => mostBeyond(limb, rolls))), `${ids[1]} ${i}`).toBeLessThan(0.001);
        }
      }
    });
  });

  test('has no way when a joint is beyond its range whatever is rolled', () => {
    const next = numbersFrom(7);
    const [girdle, upper, hinge, end] = limbOfBody(LIMBS[2] as readonly BoneId[], next, { kind: 'bent', free: [true, true, true, true] }) as [LimbBone, LimbBone, LimbBone, LimbBone];
    const folded = mulQuat(upper.orientation, jointQuat(hinge.bone, { flex: 175, abduct: 0, twist: 0 }));
    expect(soundRolls(QUAT_IDENTITY, [girdle, upper, { ...hinge, orientation: aimedLike(hinge.bone, folded) }, end], 0)).toEqual([]);
  });
});
