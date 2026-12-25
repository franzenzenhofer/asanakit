import { describe, expect, it } from 'vitest';
import { jointQuat } from '../core/joints.js';
import { axisAngleDeg, mulQuat, type Quat } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import type { BoneDef, BoneId, JointRotation } from '../core/types.js';
import { dot3, type Vec3 } from '../core/vec3.js';
import { jointAnglesFrom, nearestJointAngles } from './decompose.js';
import { rangeIssues } from './rom-check.js';
import { CHANNELS } from './rom.js';

const boneOf = (id: BoneId): BoneDef => DEFAULT_RIG.bones.find((bone) => bone.id === id) as BoneDef;

const thereAndBack = (id: BoneId, joint: JointRotation): JointRotation =>
  nearestJointAngles(boneOf(id), jointQuat(boneOf(id), joint));

/** The turn between two rotations in radians, near enough for small ones. */
const between = (a: Quat, b: Quat): number => {
  const sign = a.reduce((sum, value, i) => sum + value * (b[i] ?? 0), 0) < 0 ? -1 : 1;
  return 2 * Math.hypot(...a.map((value, i) => value - sign * (b[i] ?? 0)));
};

const lintOf = (id: BoneId, joint: JointRotation): string[] =>
  CHANNELS.flatMap((channel) => rangeIssues(id, channel, joint[channel]).map((issue) => issue.message));

describe('nearestJointAngles', () => {
  it.each(DEFAULT_RIG.bones.map((bone) => bone.id))('finds the angles a %s was turned by', (id) => {
    for (const joint of [
      { flex: 0, abduct: 0, twist: 0 },
      { flex: 15, abduct: 0, twist: 0 },
      { flex: -10, abduct: 12, twist: 8 },
    ]) {
      expect(thereAndBack(id, joint)).toEqual(joint);
    }
  });

  it('spells an arm overhead the way a shoulder can do it', () => {
    expect(thereAndBack('upperArmL', { flex: 180, abduct: 0, twist: 0 })).toEqual({ flex: 180, abduct: 0, twist: 0 });
    expect(thereAndBack('upperArmL', { flex: 0, abduct: 150, twist: 0 })).toEqual({ flex: 0, abduct: 150, twist: 0 });
  });

  it('reads an arm held straight sideways as abduction, and its turning as twist', () => {
    expect(thereAndBack('upperArmL', { flex: 0, abduct: 90, twist: 0 })).toEqual({ flex: 0, abduct: 90, twist: 0 });
    expect(thereAndBack('upperArmR', { flex: 0, abduct: 90, twist: 60 })).toEqual({ flex: 0, abduct: 90, twist: 60 });
    // More than a shoulder can twist, so it is flexion there.
    expect(thereAndBack('upperArmL', { flex: 120, abduct: 90, twist: 0 })).toEqual({ flex: 120, abduct: 90, twist: 0 });
  });

  it.each([
    ['thighL', { flex: 120, abduct: 90, twist: 45 }],
    ['thighR', { flex: 140, abduct: 90, twist: 65 }],
    ['thighL', { flex: -45, abduct: 90, twist: -60 }],
    ['upperArmL', { flex: 170, abduct: 90, twist: 80 }],
    ['upperArmR', { flex: -75, abduct: 90, twist: -85 }],
  ] as const)('shares a turn of a %s held straight sideways between flexion and twist: %o', (id, joint) => {
    const found = thereAndBack(id, joint);
    expect(between(jointQuat(boneOf(id), found), jointQuat(boneOf(id), joint))).toBeLessThan(1e-6);
    expect(lintOf(id, found)).toEqual([]);
  });

  it('does so for a bone that is sideways but for the rounding of its angles', () => {
    const joint = { flex: 120, abduct: 90 - 5e-6, twist: 45 };
    const found = thereAndBack('thighL', joint);
    expect(between(jointQuat(boneOf('thighL'), found), jointQuat(boneOf('thighL'), joint))).toBeLessThan(1e-6);
    expect(lintOf('thighL', found)).toEqual([]);
  });

  it('comes as near to the range as it can where no spelling is inside', () => {
    const found = thereAndBack('thighL', { flex: 145, abduct: 90, twist: 80 });
    expect(found.flex + found.twist).toBeCloseTo(225, 4);
    expect(Math.max(0, found.flex - 145) + Math.max(0, found.twist - 75)).toBeCloseTo(5, 4);
  });
});

const X: Vec3 = [1, 0, 0];
const Y: Vec3 = [0, 1, 0];
const Z: Vec3 = [0, 0, 1];
const STEPS = [-170, -90, -35, 0, 70, 90, 130] as const;
const TURNS = STEPS.flatMap((x) => STEPS.flatMap((y) => STEPS.map((z) =>
  mulQuat(axisAngleDeg(X, x), mulQuat(axisAngleDeg(Y, y), axisAngleDeg(Z, z))))));

describe.each(DEFAULT_RIG.bones.map((bone) => ({ id: bone.id, bone })))('the joint of a $id', ({ bone }) => {
  it('has three axes at right angles, so that it can say every turn', () => {
    const { flexAxis, abductAxis, twistAxis } = bone;
    for (const [a, b] of [[flexAxis, abductAxis], [abductAxis, twistAxis], [twistAxis, flexAxis]] as const) {
      expect(dot3(a, b)).toBeCloseTo(0, 12);
    }
  });

  it('says every turn', () => {
    const worst = Math.max(...TURNS.map((turn) => between(jointQuat(bone, nearestJointAngles(bone, turn)), turn)));
    expect(worst).toBeLessThan(1e-6);
  });

  it('says every turn from any angles before it, each angle at most half a turn away', () => {
    for (const from of [{ flex: 0, abduct: 0, twist: 0 }, { flex: 170, abduct: -20, twist: 95 }]) {
      const after = TURNS.map((turn) => jointAnglesFrom(bone, turn, from));
      // Rounded for a file, which is coarser than the calculation.
      expect(Math.max(...after.map((joint, i) => between(jointQuat(bone, joint), TURNS[i] as Quat)))).toBeLessThan(1e-6);
      expect(Math.max(...after.flatMap((joint) => CHANNELS.map((channel) => Math.abs(joint[channel] - from[channel]))))).toBeLessThanOrEqual(180);
    }
  });
});
