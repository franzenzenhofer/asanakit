/** `expect` in a pose file has no words for contact with a prop, so what a wall asana needs of its wall is measured here. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  bodyPieces, type LandmarkId, lowestHeight, type PoseSpec, type Prop, setOnFloor, type Skeleton, solvePose, STYLES, touchPoint, type Vec3,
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

/** Out of the room, straight into the wall. */
const intoWall = (): Vec3 => {
  const angle = (wallOf(pose).yaw * Math.PI) / 180;
  return [-Math.sin(angle), 0, -Math.cos(angle)];
};

const skeleton: Skeleton = solvePose(pose);
const distanceOf = (id: LandmarkId): number => beforeWall(skeleton.landmarks[id]);

/**
 * In statures. A joint lies inside the body: the hip 0.042 under the skin, and the heel reaches 0.040 behind the ankle. So at
 * this distance the seat and the heels touch the wall.
 */
const NEAR = 0.045;

describe('viparita-karani, legs up the wall', () => {
  test('both legs run up along the wall from the hips to the heels', () => {
    for (const side of ['L', 'R'] as const) {
      const [hip, knee, ankle] = ([`hipJoint${side}`, `knee${side}`, `ankle${side}`] as const).map(distanceOf);
      for (const distance of [hip, knee, ankle]) expect(distance).toBeLessThan(NEAR);
      expect(knee).toBeCloseTo(hip ?? NaN, 2);
      expect(ankle).toBeCloseTo(hip ?? NaN, 2);
    }
  });

  test('no part of the body is in the wall, and the seat touches it: the pelvis and the thighs where they begin', () => {
    const parts = bodyPieces(skeleton).map(({ bone, ellipsoids }) => [bone, beforeWall(touchPoint(ellipsoids, intoWall()))] as const);
    for (const [bone, distance] of parts) expect(distance, bone).toBeGreaterThan(-1e-6);
    const touching = parts.filter(([, distance]) => distance < 0.002).map(([bone]) => bone);
    expect(new Set(touching)).toEqual(new Set(['pelvis', 'thighL', 'thighR']));
  });

  test.each(['outline', 'solid'] as const)('drawn as a body in the style %s, the pelvis lies on the blanket and not in it', (id) => {
    const blanket = pose.props.find((prop) => prop.type === 'blanket');
    if (blanket === undefined) throw new Error('The pose has no blanket');
    const seat = bodyPieces(setOnFloor(skeleton, STYLES[id])).filter(({ bone }) => bone === 'pelvis');
    const above = Math.min(...seat.map(({ ellipsoids }) => lowestHeight(ellipsoids))) - blanket.thickness;
    expect(above).toBeGreaterThanOrEqual(0);
    expect(above).toBeLessThan(0.008);
  });

  test('the mat ends at the wall', () => {
    const mat = pose.props.find((prop) => prop.type === 'mat');
    if (mat === undefined) throw new Error('The pose has no mat');
    expect(beforeWall([mat.at[0], 0, mat.at[1] + mat.length / 2])).toBeCloseTo(0, 6);
  });
});
