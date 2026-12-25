/** `expect` in a pose file has no words for contact with a prop, so what a wall asana needs of its wall is measured here. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  BONE_RADII, type LandmarkId, type PoseSpec, type Prop, type Skeleton, solvePose, type Vec3,
} from '@franzenzenhofer/asanakit-engine';

const library = bundledLibrary();
const pose = library.poses.get('viparita-karani') as PoseSpec;
const wallOf = ({ props }: PoseSpec): Extract<Prop, { type: 'wall' }> => {
  const wall = props.find((prop) => prop.type === 'wall');
  if (wall === undefined) throw new Error('The pose has no wall');
  return wall;
};

/** How far a point is in front of the face of the wall. Negative is behind it. */
const beforeWall = ([x, , z]: Vec3): number => {
  const { at, yaw } = wallOf(pose);
  const angle = (yaw * Math.PI) / 180;
  return (x - at[0]) * Math.sin(angle) + (z - at[1]) * Math.cos(angle);
};

const skeleton: Skeleton = solvePose(pose);
const distanceOf = (id: LandmarkId): number => beforeWall(skeleton.landmarks[id]);

/**
 * In statures. The hands lie beside the hips and reach 0.095 past them, so the wall cannot come nearer to the legs. E6-09
 * repairs the pose; with the arms out of the way this limit has to come down.
 */
const NEAR = 0.115;

describe('viparita-karani, legs up the wall', () => {
  test('both legs run up along the wall from the hips to the heels', () => {
    for (const side of ['L', 'R'] as const) {
      const [hip, knee, ankle] = ([`hipJoint${side}`, `knee${side}`, `ankle${side}`] as const).map(distanceOf);
      for (const distance of [hip, knee, ankle]) expect(distance).toBeLessThan(NEAR);
      expect(knee).toBeCloseTo(hip ?? NaN, 2);
      expect(ankle).toBeCloseTo(hip ?? NaN, 2);
    }
  });

  test('no part of the body is in the wall, and the hands touch it', () => {
    const distances = Object.values(skeleton.landmarks).map(beforeWall);
    expect(Math.min(...distances)).toBeGreaterThanOrEqual(BONE_RADII.handL);
    expect(Math.min(...distances)).toBeLessThan(BONE_RADII.handL + 0.005);
  });
});
