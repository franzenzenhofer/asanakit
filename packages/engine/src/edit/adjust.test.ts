import { describe, expect, it } from 'vitest';
import type { AimDirection } from '../core/types.js';
import { poseSchema, type PoseSpecInput } from '../format/index.js';
import { adjustJoint } from './adjust.js';
import { blankPose } from './blank.js';
import { aimBone, setJoint } from './bone.js';

const kneeAt = (flex: number): PoseSpecInput => setJoint(blankPose(), 'shinL', 'flex', flex);
const kneeOf = (pose: PoseSpecInput) => pose.figure?.joints?.shinL;

const armAt = (direction: AimDirection): PoseSpecInput => aimBone(blankPose(), 'upperArmL', { twist: 0, ...direction });
const armOf = (pose: PoseSpecInput) => pose.figure?.aim?.upperArmL;

describe('adjustJoint on a bone given by joint angles', () => {
  it('moves one channel by the step and leaves the others', () => {
    const pose = setJoint(setJoint(blankPose(), 'thighL', 'flex', 40), 'thighL', 'abduct', 10);
    expect(adjustJoint(pose, 'thighL', 'flex', -5).figure?.joints?.thighL).toEqual({ flex: 35, abduct: 10 });
  });

  it('stops at both ends of the range', () => {
    expect(kneeOf(adjustJoint(kneeAt(158), 'shinL', 'flex', 5))).toBe(160);
    expect(kneeOf(adjustJoint(kneeAt(-6), 'shinL', 'flex', -5))).toBe(-8);
  });

  it('turns a knee only as far as its bend allows', () => {
    const turned = (flex: number): PoseSpecInput => adjustJoint(kneeAt(flex), 'shinL', 'twist', 90);
    expect(kneeOf(turned(90))).toEqual({ flex: 90, twist: 45 });
    expect(turned(0).figure?.joints?.shinL).toEqual({ twist: 23 });
  });

  it('returns the same pose when the step changes nothing', () => {
    const pose = kneeAt(160);
    expect(adjustJoint(pose, 'shinL', 'flex', 5)).toBe(pose);
  });

  it('leads back from beyond the range, and never further out', () => {
    const beyond = kneeAt(170);
    expect(adjustJoint(beyond, 'shinL', 'flex', 5)).toBe(beyond);
    expect(kneeOf(adjustJoint(beyond, 'shinL', 'flex', -5))).toBe(165);
  });

  it('refuses what the joint or the bone does not have', () => {
    expect(() => adjustJoint(blankPose(), 'shinL', 'abduct', 5)).toThrow('its joint cannot do that');
    expect(() => adjustJoint(blankPose(), 'shinL', 'azimuth', 5)).toThrow('is given by joint angles');
  });
});

describe('adjustJoint on a bone given by a direction', () => {
  it('azimuth turns about the upright and wraps around', () => {
    expect(armOf(adjustJoint(armAt({ azimuth: 40, elevation: 10 }), 'upperArmL', 'azimuth', 5))).toEqual({ azimuth: 45, elevation: 10 });
    expect(armOf(adjustJoint(armAt({ azimuth: 178, elevation: 10 }), 'upperArmL', 'azimuth', 5))).toEqual({ azimuth: -177, elevation: 10 });
  });

  it('twist turns about the bone and wraps around', () => {
    const pose = armAt({ azimuth: 40, elevation: 10, twist: -178 });
    expect(armOf(adjustJoint(pose, 'upperArmL', 'twist', -5))).toEqual({ azimuth: 40, elevation: 10, twist: 177 });
  });

  it.each([1, -1])('elevation stops at the pole, with azimuth 0 and the twist kept (%i)', (up) => {
    const near = armAt({ azimuth: 40, elevation: 88 * up, twist: 25 });
    const pole = adjustJoint(near, 'upperArmL', 'elevation', 5 * up);
    expect(armOf(pole)).toEqual({ azimuth: 0, elevation: 90 * up, twist: 25 });
    expect(poseSchema.safeParse(pole).error).toBeUndefined();

    expect(adjustJoint(pole, 'upperArmL', 'elevation', 5 * up)).toBe(pole);
    expect(adjustJoint(pole, 'upperArmL', 'azimuth', 5)).toBe(pole);
    expect(armOf(adjustJoint(pole, 'upperArmL', 'twist', 5))).toEqual({ azimuth: 0, elevation: 90 * up, twist: 30 });
    expect(armOf(adjustJoint(pole, 'upperArmL', 'elevation', -5 * up))).toEqual({ azimuth: 0, elevation: 85 * up, twist: 25 });
  });

  it('refuses the channels of a joint', () => {
    expect(() => adjustJoint(armAt({ azimuth: 0, elevation: 0 }), 'upperArmL', 'flex', 5)).toThrow('is given by a direction');
  });
});
