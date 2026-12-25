import { describe, expect, test } from 'vitest';
import { CAMERA_PRESETS, type CameraAngles } from '../core/camera.js';
import { rotateVec3 } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import type { KinematicPose, Skeleton } from '../core/types.js';
import type { Vec3 } from '../core/vec3.js';
import { viewQuat } from '../render/index.js';
import { matShapes } from './mat.js';
import type { Box, Polygon } from './primitives.js';
import type { PropOf } from './shapes.js';

const POSE: KinematicPose = {
  root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 },
  joints: {},
  world: {},
  grounded: true,
};

const SKELETON = solveSkeleton(POSE, DEFAULT_RIG);

const mat = (over: Partial<PropOf<'mat'>> = {}): PropOf<'mat'> => ({
  type: 'mat',
  at: [0, 0],
  y: 0,
  width: 0.38,
  length: 1.35,
  thickness: 0.006,
  yaw: 0,
  ...over,
});

const topOf = (prop: PropOf<'mat'>): readonly Vec3[] => (matShapes(prop, SKELETON).drawn[0] as Polygon).corners;

const slabOf = (prop: PropOf<'mat'>): Box => matShapes(prop, SKELETON).solid[0] as Box;

const arrowOf = (prop: PropOf<'mat'>): readonly Vec3[] => (matShapes(prop, SKELETON).solid[1] as Polygon).corners;

const extent = (corners: readonly Vec3[], axis: 0 | 1 | 2): number => {
  const values = corners.map((corner) => corner[axis]);
  return Math.max(...values) - Math.min(...values);
};

describe('the mat is floor furniture, not a function of the body', () => {
  test('moving an arm does not move the mat', () => {
    const armOut = (abduct: number): Skeleton =>
      solveSkeleton({ ...POSE, joints: { upperArmL: { abduct } } }, DEFAULT_RIG);
    // Reaching the left arm out sideways makes the figure wider, and the mat does not care in the slightest.
    expect(armOut(90).bounds.maxX).toBeGreaterThan(armOut(0).bounds.maxX + 0.1);
    expect(matShapes(mat(), armOut(90))).toEqual(matShapes(mat(), armOut(0)));
  });

  test('it lies where it is put, in world coordinates', () => {
    const [x, , z] = slabOf(mat({ at: [0.4, -0.25] })).centre;
    expect([x, z]).toEqual([0.4, -0.25]);
  });

  test('by default its middle is the origin, where the figure stands', () => {
    const [x, , z] = slabOf(mat()).centre;
    expect([x, z]).toEqual([0, 0]);
  });
});

describe('the measures of a mat', () => {
  test('its width runs along x and its length along z', () => {
    expect(extent(topOf(mat()), 0)).toBeCloseTo(0.38, 8);
    expect(extent(topOf(mat()), 2)).toBeCloseTo(1.35, 8);
  });

  test('yaw 90 swaps the axes', () => {
    expect(extent(topOf(mat({ yaw: 90 })), 0)).toBeCloseTo(1.35, 8);
    expect(extent(topOf(mat({ yaw: 90 })), 2)).toBeCloseTo(0.38, 8);
  });

  test('y is the top the figure lies on, and the slab reaches down from there', () => {
    const thick = mat({ y: 0.1, width: 0.5, length: 2, thickness: 0.05 });
    for (const corner of topOf(thick)) expect(corner[1]).toBeCloseTo(0.1, 8);
    expect(slabOf(thick).size).toEqual([0.5, 0.05, 2]);
    expect(slabOf(thick).centre[1]).toBeCloseTo(0.075, 8);
  });

  test('a camera at the side sees the length, one at the front the width', () => {
    const seen = (camera: CameraAngles): number =>
      extent(topOf(mat()).map((corner) => rotateVec3(viewQuat(camera), corner)), 0);
    expect(seen({ azimuth: -90, elevation: 0, roll: 0 })).toBeCloseTo(1.35, 6);
    expect(seen(CAMERA_PRESETS.front)).toBeCloseTo(0.38, 6);
    // The `right` preset stands a few degrees off square, so it sees nearly all the length and a sliver of the width.
    expect(seen(CAMERA_PRESETS.right)).toBeGreaterThan(1.35);
    expect(seen(CAMERA_PRESETS.right)).toBeLessThan(1.42);
  });
});

describe('the arrow of the 3D model', () => {
  test('lies just above the top and points to the front', () => {
    const [left, right, tip] = arrowOf(mat());
    expect(tip?.[2]).toBeGreaterThan(left?.[2] ?? Infinity);
    expect(tip?.[2]).toBeLessThan(1.35 / 2);
    expect(left?.[2]).toBe(right?.[2]);
    for (const corner of arrowOf(mat())) {
      expect(corner[1]).toBeGreaterThan(0);
      expect(corner[1]).toBeLessThan(0.001);
    }
  });

  test('turns with the mat', () => {
    const tip = arrowOf(mat({ yaw: 90 }))[2];
    expect(tip?.[0]).toBeGreaterThan(0.6);
    expect(tip?.[2]).toBeCloseTo(0, 8);
  });
});
