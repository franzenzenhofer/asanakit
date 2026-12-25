import { describe, expect, test } from 'vitest';
import { jointQuat } from '../core/joints.js';
import { rotateVec3, type Quat } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import type { BoneDef, BoneId, JointRotation } from '../core/types.js';
import { nearestJointAngles } from './decompose.js';
import { jointWay } from './joint-way.js';

const boneOf = (id: BoneId): BoneDef => DEFAULT_RIG.bones.find((bone) => bone.id === id) as BoneDef;

const turned = (id: BoneId, joint: Partial<JointRotation>): Quat => jointQuat(boneOf(id), joint);

/** The angles of a joint after a share of the way between two positions. */
const anglesAt = (id: BoneId, [from, to]: readonly [Partial<JointRotation>, Partial<JointRotation>], share: number): JointRotation =>
  nearestJointAngles(boneOf(id), jointWay(boneOf(id), turned(id, from), turned(id, to))(share));

describe('the way of a joint', () => {
  test('begins and ends at the two positions, and is even', () => {
    const way = [{ flex: 10 }, { flex: 90 }] as const;
    expect([0, 0.25, 0.5, 1].map((share) => anglesAt('thighL', way, share).flex)).toEqual([10, 30, 50, 90]);
  });

  test('is the longer one for an arm from behind the back to overhead, which cannot go on backward', () => {
    expect(anglesAt('upperArmR', [{ flex: -30 }, { flex: 175 }], 0.5)).toMatchObject({ flex: 72.5, abduct: 0, twist: 0 });
  });

  test('is the shorter one for an arm that can go it', () => {
    expect(anglesAt('upperArmR', [{ flex: -30 }, { flex: 100 }], 0.5).flex).toBe(35);
  });

  test.each(['shinL', 'forearmR'] as const)('of %s bends and rolls, and never tips the bone sideways', (hinge) => {
    const way = [{ flex: 0, twist: -30 }, { flex: 120, twist: 0 }] as const;
    for (const share of [0.2, 0.5, 0.8]) {
      const { flex, abduct, twist } = anglesAt(hinge, way, share);
      expect(flex).toBeCloseTo(120 * share, 5);
      expect(twist).toBeCloseTo(-30 * (1 - share), 5);
      expect(abduct).toBe(0);
    }
  });

  test('is the mirror image on the other side', () => {
    const positions = [{ flex: -20, abduct: 30, twist: 15 }, { flex: 150, abduct: 60, twist: -40 }] as const;
    const [left, right] = (['upperArmL', 'upperArmR'] as const).map((id) =>
      rotateVec3(jointWay(boneOf(id), turned(id, positions[0]), turned(id, positions[1]))(0.3), boneOf(id).dir));
    expect(left?.[0]).toBeCloseTo(-(right?.[0] ?? 0), 12);
    expect(left?.[1]).toBeCloseTo(right?.[1] ?? 0, 12);
    expect(left?.[2]).toBeCloseTo(right?.[2] ?? 0, 12);
  });
});
