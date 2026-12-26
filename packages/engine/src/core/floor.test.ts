import { describe, expect, test } from 'vitest';
import { HEAD_RADII, TRUNK_SECTIONS } from './body.js';
import { floorUnder, heightOverFloor, lowestPoint, lowestPointOf } from './floor.js';
import { DEFAULT_RIG } from './rig.js';
import { solveSkeleton } from './skeleton.js';
import type { KinematicPose, LandmarkId, Skeleton } from './types.js';

const solved = ({ root, joints = {}, grounded = true }: Partial<Omit<KinematicPose, 'root'>> & { root?: Partial<KinematicPose['root']> }): Skeleton =>
  solveSkeleton({ root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1, ...root }, joints, aim: {}, grounded }, DEFAULT_RIG);
const LYING = solved({ root: { pitch: -90 } });

/** Thinner than this, in statures, is the air under a part that lies on the floor. */
const TOUCHING = 0.02;

describe('how far a part of the body is from the floor', () => {
  test('is nothing for the soles of a standing figure, heel and toes', () => {
    const standing = solved({});
    for (const part of ['ankleL', 'toeL', 'ankleR', 'toeR'] as const) expect(heightOverFloor(standing, part), part).toBeLessThan(0.001);
  });

  test('is measured under the back of a lying figure and not at its joints, which are higher', () => {
    expect(lowestPoint(LYING)).toBeLessThan(LYING.bounds.minY);
    expect(floorUnder(LYING)).toBeCloseTo(lowestPoint(LYING), 9);
    for (const part of ['hipCenter', 'chest', 'shoulderL', 'shoulderR', 'waist', 'headCenter'] as const) {
      expect(heightOverFloor(LYING, part), part).toBeLessThan(TOUCHING);
    }
  });

  test('sees the air under the hands of a lying figure, whose joints are all in one plane', () => {
    expect(LYING.landmarks.handTipL[1]).toBeCloseTo(LYING.landmarks.hipCenter[1], 9);
    expect(heightOverFloor(LYING, 'handTipL')).toBeGreaterThan(TOUCHING);
  });

  test('tells the crown from the back of the head', () => {
    expect(heightOverFloor(LYING, 'headTop') - heightOverFloor(LYING, 'headCenter')).toBeCloseTo(HEAD_RADII.front, 9);
  });

  test('is the way down to the floor of the room for one that floats', () => {
    const floating = solved({ grounded: false, root: { position: [0, 0.9, 0] } });
    expect(lowestPointOf(floating, 'toeL') - lowestPoint(floating)).toBeLessThan(0.001);
    expect(heightOverFloor(floating, 'toeL')).toBeCloseTo(floating.bounds.minY, 2);
    expect(floorUnder(floating)).toBe(0);
  });

  test('is negative in a figure that was posed under the floor', () => {
    expect(heightOverFloor(solved({ grounded: false, root: { position: [0, 0, 0] } }), 'kneeL')).toBeLessThan(-0.2);
  });

  test('grows with the scale of the figure', () => {
    const twice = solved({ root: { pitch: -90, scale: 2 } });
    for (const part of ['handTipL', 'kneeL', 'headTop', 'chest'] as LandmarkId[]) {
      expect(heightOverFloor(twice, part), part).toBeCloseTo(2 * heightOverFloor(LYING, part), 9);
    }
  });

  test('is that of the seat for the hips of a sitting figure', () => {
    const sitting = solved({ joints: { thighL: 90, thighR: 90, upperArmL: 90, upperArmR: 90 } });
    expect(heightOverFloor(sitting, 'hipCenter')).toBeLessThan(0.001);
    expect(sitting.landmarks.hipCenter[1] - floorUnder(sitting)).toBeCloseTo(TRUNK_SECTIONS[0].up, 3);
  });
});
