import { describe, expect, it } from 'vitest';
import { jointQuat } from '../core/joints.js';
import { DEFAULT_RIG } from '../core/rig.js';
import type { BoneDef, BoneId, JointRotation } from '../core/types.js';
import { nearestJointAngles } from './decompose.js';

const boneOf = (id: BoneId): BoneDef => DEFAULT_RIG.bones.find((bone) => bone.id === id) as BoneDef;

const thereAndBack = (id: BoneId, joint: JointRotation): JointRotation =>
  nearestJointAngles(boneOf(id), jointQuat(boneOf(id), joint));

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
});
