import { describe, expect, test } from 'vitest';
import { bodyPoint, BONE_RADII, HEEL, THUMB } from './body.js';
import { headFrame } from './head.js';
import { DEFAULT_RIG } from './rig.js';
import { solveSkeleton } from './skeleton.js';
import { BONE_IDS, type KinematicPose } from './types.js';
import { midpoint3, sub3 } from './vec3.js';

const STANDING: KinematicPose = {
  root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 },
  joints: {},
  world: {},
  grounded: true,
};

const standing = solveSkeleton(STANDING, DEFAULT_RIG);

describe('the measures of the body', () => {
  test('there is one head centre: the landmark, the head frame and the middle of the head bone agree', () => {
    const turned = solveSkeleton({ ...STANDING, joints: { neck: 20, head: { flex: 30, twist: 40 } } }, DEFAULT_RIG);
    const { start, end } = turned.bones.head;
    expect(headFrame(turned).centre).toEqual(turned.landmarks.headCenter);
    expect(turned.landmarks.headCenter).toEqual(midpoint3(start, end));
  });

  test('every bone but the head has a radius', () => {
    expect(Object.keys(BONE_RADII).sort()).toEqual(BONE_IDS.filter((id) => id !== 'head').sort());
  });

  test('the heel of a standing figure is behind and below the ankle, level with the toe', () => {
    const [x, y, z] = sub3(bodyPoint(standing.bones.footL, HEEL, standing.scale), standing.landmarks.ankleL);
    expect(x).toBeCloseTo(0, 9);
    expect(y).toBeCloseTo(standing.landmarks.toeL[1] - standing.landmarks.ankleL[1], 3);
    expect(z).toBeLessThan(0);
  });

  test('a point is written for the left side and mirrored on the right', () => {
    const [lx, ly, lz] = bodyPoint(standing.bones.handL, THUMB, standing.scale);
    const [rx, ry, rz] = bodyPoint(standing.bones.handR, THUMB, standing.scale);
    expect([rx, ry, rz]).toEqual([-lx, ly, lz]);
  });

  test('a point grows with the figure', () => {
    const double = solveSkeleton({ ...STANDING, root: { ...STANDING.root, scale: 2 } }, DEFAULT_RIG);
    const offset = sub3(bodyPoint(double.bones.footL, HEEL, double.scale), double.landmarks.ankleL);
    const single = sub3(bodyPoint(standing.bones.footL, HEEL, standing.scale), standing.landmarks.ankleL);
    offset.forEach((value, axis) => expect(value).toBeCloseTo(2 * (single[axis] as number), 9));
  });
});
