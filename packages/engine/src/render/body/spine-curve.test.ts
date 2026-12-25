import { describe, expect, test } from 'vitest';
import { type EllipsoidRadii, TRUNK_SECTIONS } from '../../core/body.js';
import { axisAngleDeg, mulQuat, rotateVec3 } from '../../core/quat.js';
import { DEFAULT_RIG } from '../../core/rig.js';
import { solveSkeleton } from '../../core/skeleton.js';
import type { KinematicPose, Skeleton } from '../../core/types.js';
import { dot3, len3, normalize3, sub3, type Vec3 } from '../../core/vec3.js';
import { type Station, spineCurve, STATIONS_PER_BONE } from './spine-curve.js';

const figure = (joints: KinematicPose['joints']): Skeleton =>
  solveSkeleton({ root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 }, joints, aim: {}, grounded: true }, DEFAULT_RIG);

/** A back bend as deep as the wheel has it, spread over three joints. */
const ARCHED = figure({ spine: -40, thorax: -40, neck: -40 });

const degreesBetween = (a: Vec3, b: Vec3): number =>
  (Math.acos(Math.min(1, dot3(normalize3(a), normalize3(b)))) * 180) / Math.PI;

const stationAt = (curve: readonly Station[], i: number): Station => {
  const station = curve[i];
  if (station === undefined) throw new Error(`The curve has no station ${i}`);
  return station;
};

describe('the curve of the spine', () => {
  test('passes through every joint of the solved figure, with the section of the table', () => {
    const { pelvis, spine, thorax, neck } = ARCHED.bones;
    const curve = spineCurve(ARCHED);
    [pelvis.start, spine.start, thorax.start, neck.start, neck.end].forEach((joint, i) => {
      const { centre, section } = stationAt(curve, i * STATIONS_PER_BONE);
      expect(len3(sub3(centre, joint))).toBeCloseTo(0, 9);
      const { side, front, up } = TRUNK_SECTIONS[i] as EllipsoidRadii;
      expect(section.side).toBeCloseTo(side, 12);
      expect(section.front).toBeCloseTo(front, 12);
      expect(section.up).toBeCloseTo(up, 12);
    });
  });

  test('turns by less than half as much between two stations as the bones do at a joint', () => {
    const curve = spineCurve(ARCHED).map(({ centre }) => centre);
    const ways = curve.slice(1).map((centre, i) => sub3(centre, curve[i] as Vec3));
    const turns = ways.slice(1).map((way, i) => degreesBetween(ways[i] as Vec3, way));
    expect(Math.max(...turns)).toBeLessThan(20);
  });

  test('spreads a twist evenly: no two neighbours differ by much, and the ribs are turned', () => {
    const curve = spineCurve(figure({ thorax: { twist: 60 } }));
    const toTheLeft = curve.map(({ orientation }) => rotateVec3(orientation, [1, 0, 0]));
    const turns = toTheLeft.slice(1).map((left, i) => degreesBetween(toTheLeft[i] as Vec3, left));
    expect(Math.max(...turns)).toBeLessThan(10);
    expect(degreesBetween(toTheLeft[0] as Vec3, toTheLeft.at(-1) as Vec3)).toBeCloseTo(60, 6);
  });

  test('a bone that is rolled by half a circle has the same cross sections, so the curve does not notice', () => {
    const { neck } = ARCHED.bones;
    const rolled = { ...neck, orientation: mulQuat(neck.orientation, axisAngleDeg([0, 1, 0], 180)) };
    const curve = spineCurve({ ...ARCHED, bones: { ...ARCHED.bones, neck: rolled } });
    curve.forEach(({ orientation }, i) => {
      const left = rotateVec3(stationAt(spineCurve(ARCHED), i).orientation, [1, 0, 0]);
      expect(dot3(rotateVec3(orientation, [1, 0, 0]), left)).toBeCloseTo(1, 9);
    });
  });

  test('at the hips the section lies on the line between the hip joints, also when the spine leans away from them', () => {
    // The figure leans to its left by 60 degrees and keeps both hip joints level, as in a triangle pose.
    const leaning = figure({ pelvis: { abduct: 60 }, hipL: { abduct: 60 }, hipR: { abduct: -60 } });
    const { hipJointL, hipJointR } = leaning.landmarks;
    const hips = sub3(hipJointL, hipJointR);
    expect(hips[1]).toBeCloseTo(0, 9);
    const { orientation } = stationAt(spineCurve(leaning), 0);
    expect(degreesBetween(rotateVec3(orientation, [1, 0, 0]), hips)).toBeLessThan(1e-4);
  });
});
