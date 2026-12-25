import { describe, expect, test } from 'vitest';
import { aimedTwistAxis, aimRotation, directionOf } from './aim.js';
import { rotateVec3, type Quat } from './quat.js';
import { DEFAULT_RIG } from './rig.js';
import { solveSkeleton } from './skeleton.js';
import { BONE_IDS, mirrorId, sideOf, type AimDirection, type BoneDef, type BoneId, type KinematicPose } from './types.js';
import { dot3, sub3, len3, type Vec3 } from './vec3.js';

const LEFT: Vec3 = [1, 0, 0];
const UP: Vec3 = [0, 1, 0];
const AXES: readonly Vec3[] = [LEFT, UP, [0, 0, 1]];

const bone = (id: BoneId): BoneDef => DEFAULT_RIG.bones.find((def) => def.id === id) as BoneDef;

const aim = (id: BoneId, azimuth: number, elevation: number, twist?: number): Quat =>
  aimRotation(bone(id), { azimuth, elevation, twist });

const expectAt = (actual: Vec3, expected: Vec3, digits = 12): void =>
  expected.forEach((value, i) => expect(actual[i], `coordinate ${i} of ${actual.join(', ')}`).toBeCloseTo(value, digits));

const solve = (over: Partial<KinematicPose>) => solveSkeleton({
  root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 }, joints: {}, aim: {}, grounded: false, ...over,
}, DEFAULT_RIG).landmarks;

/** How far the end of the worst unit axis moves between two rotations. */
const between = (a: Quat, b: Quat): number => Math.max(...AXES.map((axis) => len3(sub3(rotateVec3(a, axis), rotateVec3(b, axis)))));

describe('the roll of an aimed bone, worked out by hand', () => {
  test.each<[string, BoneId, readonly [number, number], { mark: Vec3; to: Vec3 }]>([
    ['an arm out to its own side has its left edge at the back', 'upperArmL', [90, 0], { mark: LEFT, to: [0, 0, -1] }],
    ['an arm across the body has its left edge in front', 'upperArmL', [-90, 0], { mark: LEFT, to: [0, 0, 1] }],
    ['an arm level in front is only flexed', 'upperArmL', [0, 0], { mark: LEFT, to: LEFT }],
    ['an arm straight up is only flexed', 'upperArmL', [0, 90], { mark: LEFT, to: LEFT }],
    ['a leg level behind is only flexed', 'thighR', [180, 0], { mark: LEFT, to: LEFT }],
    ['a trunk level to the left has its left side down', 'spine', [90, 0], { mark: LEFT, to: [0, -1, 0] }],
    ['a collarbone straight up has its upper edge at the neck', 'clavicleL', [0, 90], { mark: UP, to: [-1, 0, 0] }],
    ['so does the one of the other side', 'clavicleR', [0, 90], { mark: UP, to: LEFT }],
    ['in a singular direction the tilt alone decides', 'upperArmL', [120, 0], { mark: LEFT, to: [-0.5, 0, -Math.sqrt(3) / 2] }],
  ])('%s', (_name, id, [azimuth, elevation], { mark, to }) => {
    expectAt(rotateVec3(aim(id, azimuth, elevation), mark), to);
  });

  test('the example of the specification, section 4.2', () => {
    const turn = aim('upperArmL', 30, -20);
    expectAt(rotateVec3(turn, [0, -1, 0]), [0.469846, -0.34202, 0.813798], 6);
    expectAt(rotateVec3(turn, LEFT), [0.876546, 0.071677, -0.47595], 6);

    const arm = (twist: number, yaw = 0) => solve({
      root: { position: [0, 0, 0], yaw, pitch: 0, roll: 0, scale: 1 },
      aim: { upperArmL: { azimuth: 30, elevation: -20, twist } }, joints: { forearmL: 90 },
    });
    expectAt(arm(10).elbowL, [0.177525, 0.213567, 0.134277], 6);
    expectAt(arm(10).wristL, [0.214511, 0.349166, 0.169912], 6);
    expectAt(arm(10).handTipL, [0.22854, 0.4006, 0.183429], 6);
    expectAt(arm(0).wristL, [0.192671, 0.349425, 0.18263], 6);
    expectAt(arm(10, 90).wristL, [0.169912, 0.349166, -0.214511], 6);
  });
});

describe('every bone', () => {
  const directions = [-170, -100, -45, 0, 10, 75, 135, 180].flatMap((azimuth) =>
    [-80, -35, 0, 20, 89].map((elevation): AimDirection => ({ azimuth, elevation })));

  test.each(BONE_IDS)('%s points where it is aimed, whatever its twist', (id) => {
    for (const direction of directions) {
      expectAt(rotateVec3(aimRotation(bone(id), { ...direction, twist: 33 }), bone(id).dir), directionOf(direction));
    }
  });

  test.each(BONE_IDS)('%s aimed where it rests is not turned at all', (id) => {
    const [x, y, z] = bone(id).dir;
    const azimuth = (Math.atan2(x, z) * 180) / Math.PI;
    const elevation = (Math.asin(y) * 180) / Math.PI;
    expect(between(aim(id, azimuth, elevation), [0, 0, 0, 1])).toBeLessThan(1e-12);
  });

  test.each(BONE_IDS)('%s and its counterpart are mirror images', (id) => {
    const flipped = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
    for (const { azimuth, elevation } of directions) {
      const twist = sideOf(id) === 'center' ? -25 : 25;
      const here = aim(id, azimuth, elevation, 25);
      const there = aim(mirrorId(id), -azimuth, elevation, twist);
      for (const axis of AXES) expectAt(rotateVec3(there, flipped(axis)), flipped(rotateVec3(here, axis)));
    }
  });

  test.each(BONE_IDS)('%s twists the way it does in "joints"', (id) => {
    const { dir, twistAxis } = bone(id);
    const axis = aimedTwistAxis(bone(id));
    expect(dot3(axis, twistAxis)).toBeGreaterThan(0.9);
    expect(Math.abs(dot3(axis, dir))).toBeCloseTo(1, 12);
  });
});

test('a positive twist turns the toes out on both sides', () => {
  const leg = { azimuth: 0, elevation: -90, twist: 30 };
  const { ankleL, toeL, ankleR, toeR } = solve({ aim: { shinL: leg, shinR: leg } });
  expect(toeL[0] - ankleL[0]).toBeGreaterThan(0.03);
  expect(toeR[0] - ankleR[0]).toBeCloseTo(ankleL[0] - toeL[0], 12);
});

describe('small steps in give small steps out', () => {
  const STEP = 0.01;
  /** What a step of the direction may turn the bone by: ten times the step itself, in radians. */
  const LARGEST = (10 * STEP * Math.PI) / 180;

  const range = (from: number, to: number): number[] =>
    Array.from({ length: Math.round((to - from) / STEP) + 1 }, (_, i) => from + i * STEP);

  const worstStep = (id: BoneId, path: readonly AimDirection[]): number => {
    const turns = path.map((direction) => aimRotation(bone(id), direction));
    return Math.max(...turns.slice(1).map((turn, i) => between(turn, turns[i] as Quat)));
  };

  /** At the pole itself a file has azimuth 0. */
  const raised = (azimuth: number, from: number, to: number): AimDirection[] =>
    range(from, to).map((elevation) => ({ azimuth: Math.abs(elevation) > 90 - STEP / 2 ? 0 : azimuth, elevation }));

  test.each([0, 180, 40, -75, 90])('an arm raised from hanging to straight up at azimuth %d', (azimuth) => {
    for (const id of ['upperArmL', 'upperArmR'] as const) expect(worstStep(id, raised(azimuth, -90, 90))).toBeLessThan(LARGEST);
  });

  test.each<[string, BoneId, (step: number) => AimDirection]>([
    ['a trunk through upright', 'spine', (d) => ({ azimuth: d < 0 ? 180 : 0, elevation: 90 - Math.abs(d) })],
    ['a trunk through head down', 'spine', (d) => ({ azimuth: d < 0 ? 180 : 0, elevation: Math.abs(d) - 90 })],
    ['an arm through hanging', 'upperArmL', (d) => ({ azimuth: d < 0 ? 180 : 0, elevation: Math.abs(d) - 90 })],
    ['an arm through straight up', 'upperArmL', (d) => ({ azimuth: d < 0 ? 180 : 0, elevation: 90 - Math.abs(d) })],
    ['a collarbone through its rest', 'clavicleL', (d) => ({ azimuth: 90 + d, elevation: 0 })],
    ['a collarbone through the opposite', 'clavicleL', (d) => ({ azimuth: -90 + d, elevation: 0 })],
    ['a foot through its rest', 'footL', (d) => ({ azimuth: 0, elevation: -20 + d })],
    ['a foot through the opposite', 'footL', (d) => ({ azimuth: 180, elevation: 20 + d })],
  ])('%s', (_name, id, at) => expect(worstStep(id, range(-2, 2).map(at))).toBeLessThan(LARGEST));

  test('no direction near the rest direction is lost', () => {
    const { shoulderL, elbowL } = solve({ aim: { upperArmL: { azimuth: 0, elevation: -89.95 } } });
    expect(elbowL[2] - shoulderL[2]).toBeCloseTo(0.165 * Math.sin((0.05 * Math.PI) / 180), 12);
  });
});
