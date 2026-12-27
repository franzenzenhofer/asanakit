import { describe, expect, test } from 'vitest';
import {
  angleAbout, axisAngleDeg, conjugateQuat, mulQuat, QUAT_IDENTITY, quatOfAxes, rotateVec3, rotationTo, slerpQuat, slerpQuatLongWay,
  yawPitchRollDeg, yawPitchRollOf, type Axes, type Quat,
} from './quat.js';
import { cross3, len3, normalize3, scale3, sub3, type Vec3 } from './vec3.js';

const X: Vec3 = [1, 0, 0];
const Y: Vec3 = [0, 1, 0];
const Z: Vec3 = [0, 0, 1];
const SLANTED: Vec3 = normalize3([1, -2, 3]);

const expectNear = (actual: readonly number[], expected: readonly number[], digits = 12): void => {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i] as number, digits));
};

const expectUnit = (q: Quat): void => expect(Math.hypot(...q)).toBeCloseTo(1, 14);

describe('axisAngleDeg', () => {
  test('turns by the right-hand rule', () => {
    expectNear(rotateVec3(axisAngleDeg(X, 90), Y), Z);
    expectNear(rotateVec3(axisAngleDeg(Y, 90), Z), X);
    expectNear(rotateVec3(axisAngleDeg(Z, 90), X), Y);
  });

  test('takes an axis of any length', () => {
    expectNear(axisAngleDeg([0, 5, 0], 70), axisAngleDeg(Y, 70), 15);
  });

  test('refuses an axis without a direction', () => {
    expect(() => axisAngleDeg([0, 0, 0], 90)).toThrow('has no direction');
  });
});

describe('mulQuat and conjugateQuat', () => {
  test('the product applies the second rotation first', () => {
    const [first, then] = [axisAngleDeg(X, 90), axisAngleDeg(Y, 90)];
    expectNear(rotateVec3(mulQuat(then, first), Y), rotateVec3(then, rotateVec3(first, Y)));
    expectNear(rotateVec3(mulQuat(then, first), Y), X);
  });

  test('the identity changes nothing', () => {
    const q = axisAngleDeg(SLANTED, 77);
    expect(mulQuat(QUAT_IDENTITY, q)).toEqual(q);
    expect(mulQuat(q, QUAT_IDENTITY)).toEqual(q);
    expect(rotateVec3(QUAT_IDENTITY, SLANTED)).toEqual(SLANTED);
  });

  test('the conjugate takes a rotation back', () => {
    const q = axisAngleDeg(SLANTED, 77);
    expectNear(mulQuat(conjugateQuat(q), q), QUAT_IDENTITY, 15);
    expectNear(rotateVec3(conjugateQuat(q), rotateVec3(q, [4, 5, 6])), [4, 5, 6]);
  });
});

describe('rotateVec3', () => {
  test('keeps the length, and the zero vector', () => {
    const q = axisAngleDeg(SLANTED, 211);
    expect(len3(rotateVec3(q, [3, 4, 12]))).toBeCloseTo(13, 12);
    expectNear(rotateVec3(q, [0, 0, 0]), [0, 0, 0]);
  });

  test('stays in double precision through a long chain of rotations', () => {
    const step = axisAngleDeg(SLANTED, 10);
    let v: Vec3 = [1, 2, 3];
    for (let i = 0; i < 360; i++) v = rotateVec3(step, v);
    expectNear(v, [1, 2, 3]);
  });
});

describe('angleAbout', () => {
  test.each([-170, -20, 0, 45, 179])('reads %d degrees back', (deg) => {
    expect(angleAbout(SLANTED, axisAngleDeg(SLANTED, deg))).toBeCloseTo(deg, 12);
  });
});

describe('quatOfAxes', () => {
  const REST: Axes = [X, Y, Z];
  const turnedBy = (q: Quat): Axes => [rotateVec3(q, X), rotateVec3(q, Y), rotateVec3(q, Z)];

  // Up to 120 degrees the scalar part of the rotation is large; the half turns make each of the other three parts the largest.
  test.each<[string, Quat]>([
    ['nothing', QUAT_IDENTITY],
    ['a small turn', axisAngleDeg(SLANTED, 20)],
    ['a half turn about x', axisAngleDeg(X, 180)],
    ['a half turn about y', axisAngleDeg(Y, 180)],
    ['a half turn about z', axisAngleDeg(Z, 180)],
    ['nearly a half turn about a slanted axis', axisAngleDeg(SLANTED, 179)],
    ['more than a half turn', axisAngleDeg([3, 1, -1], 260)],
  ])('finds %s', (_, turn) => {
    const start = turnedBy(axisAngleDeg([2, 1, 5], 50));
    const end = start.map((axis) => rotateVec3(turn, axis)) as unknown as Axes;
    const found = quatOfAxes(start, end);
    expectUnit(found);
    start.forEach((axis, i) => expectNear(rotateVec3(found, axis), end[i] as Vec3));
  });

  test('is the rotation itself, seen from the rest axes', () => {
    const q = axisAngleDeg(SLANTED, 100);
    expectNear(quatOfAxes(REST, turnedBy(q)), q, 14);
  });
});

describe('rotationTo', () => {
  const directions: readonly Vec3[] = [X, Y, Z, scale3(X, -1), scale3(Y, -1), scale3(Z, -1), SLANTED, normalize3([-1, 5, 0.1])];

  test('carries every direction to every other one, opposite ones and equal ones included', () => {
    for (const from of directions) {
      for (const to of [...directions, scale3(from, -1)]) {
        const q = rotationTo(from, to);
        expectUnit(q);
        expectNear(rotateVec3(q, from), to);
      }
    }
  });

  test('turns the shortest way: about the axis at right angles to both', () => {
    expectNear(rotationTo(X, Y), axisAngleDeg(Z, 90), 15);
    const axis = cross3(Y, SLANTED);
    expectNear(rotateVec3(rotationTo(Y, SLANTED), axis), axis);
  });

  test('is the identity where there is nothing to turn', () => {
    for (const from of directions) expectNear(rotationTo(from, from), QUAT_IDENTITY, 15);
  });

  test('of the endlessly many half turns to the opposite direction it always takes the same one', () => {
    expectNear(rotationTo(Y, scale3(Y, -1)), [1, 0, 0, 0], 15);
    for (const from of directions) expect(rotationTo(from, scale3(from, -1))).toEqual(rotationTo(from, scale3(from, -1)));
  });

  test('of a mirrored direction it takes the mirrored half turn', () => {
    const image = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
    for (const from of directions) {
      const [x, y, z, w] = rotationTo(from, scale3(from, -1));
      // Not only where it ends: a part of the way is about this axis, and its sign says which way round.
      expectNear(rotationTo(image(from), scale3(image(from), -1)), [x, -y, -z, w]);
    }
  });

  // Single precision is off by 2e-8 everywhere, and a coarse limit for "opposite" by up to a thousandth.
  test.each([1e-2, 1e-4, 1e-6, 1e-7, 1e-9, 1e-12])('arrives when %d radians are missing to a half turn', (gap) => {
    for (const from of directions) {
      const aside = normalize3(cross3(from, [0.3, 0.5, 0.8]));
      const to = normalize3(sub3(scale3(aside, Math.sin(gap)), scale3(from, Math.cos(gap))));
      const q = rotationTo(from, to);
      expectUnit(q);
      expect(len3(sub3(rotateVec3(q, from), to))).toBeLessThan(2e-8);
    }
  });

  test('asks for directions only, whatever their length', () => {
    expectNear(rotationTo([0, 3, 0], [0, 0, 0.2]), rotationTo(Y, Z), 15);
  });

  test('refuses a vector without a direction', () => {
    expect(() => rotationTo([0, 0, 0], Y)).toThrow('has no direction');
    expect(() => rotationTo(Y, [0, 0, 0])).toThrow('has no direction');
  });
});

describe('yawPitchRollDeg', () => {
  test('yaw faces the figure to its left, pitch leans it forward, roll lifts its left side', () => {
    expectNear(rotateVec3(yawPitchRollDeg(90, 0, 0), Z), X);
    expectNear(rotateVec3(yawPitchRollDeg(0, 90, 0), Y), Z);
    expectNear(rotateVec3(yawPitchRollDeg(0, 0, 90), X), Y);
  });

  test('rolls first, then pitches, then yaws', () => {
    const byHand = mulQuat(axisAngleDeg(Y, 30), mulQuat(axisAngleDeg(X, 40), axisAngleDeg(Z, 50)));
    expectNear(yawPitchRollDeg(30, 40, 50), byHand, 15);
  });
});

describe('slerpQuat', () => {
  test('goes evenly from one rotation to the other', () => {
    for (const share of [0, 0.25, 0.5, 1]) {
      expectNear(slerpQuat(axisAngleDeg(SLANTED, 20), axisAngleDeg(SLANTED, 100), share), axisAngleDeg(SLANTED, 20 + 80 * share));
    }
  });

  test('takes the shorter way round', () => {
    const halfway = slerpQuat(axisAngleDeg(Y, 10), axisAngleDeg(Y, 330), 0.5);
    expectNear(rotateVec3(halfway, X), rotateVec3(axisAngleDeg(Y, -10), X));
  });

  test('stays a rotation between two that are the same, or nearly', () => {
    const q = axisAngleDeg(SLANTED, 77);
    expectNear(slerpQuat(q, q, 0.3), q);
    const [x, y, z, w] = q;
    expectNear(slerpQuat(q, [-x, -y, -z, -w], 0.3), q);
    expectUnit(slerpQuat(q, axisAngleDeg(SLANTED, 77.00001), 0.5));
  });
});

describe('slerpQuatLongWay', () => {
  test('goes evenly round the other side, whichever sign the rotations have', () => {
    const [from, to] = [axisAngleDeg(Y, 20), axisAngleDeg(Y, 100)];
    const opposite: Quat = [-to[0], -to[1], -to[2], -to[3]];
    for (const share of [0, 0.25, 0.5, 1]) {
      for (const end of [to, opposite]) {
        expectNear(rotateVec3(slerpQuatLongWay(from, end, share), X), rotateVec3(axisAngleDeg(Y, 20 - 280 * share), X));
      }
    }
  });

  test('stays where it is between two that are the same, where a full turn has no axis', () => {
    const q = axisAngleDeg(SLANTED, 77);
    expectNear(slerpQuatLongWay(q, q, 0.5), q);
  });
});

describe('yawPitchRollOf', () => {
  test('finds the angles again', () => {
    for (const [yaw, pitch, roll] of [[30, 40, 50], [-170, -80, 85], [0, 160, 0], [100, 0, -60], [0, 120, -30]] as const) {
      const found = yawPitchRollOf(yawPitchRollDeg(yaw, pitch, roll));
      expectNear([found.yaw, found.pitch, found.roll], [yaw, pitch, roll], 9);
    }
  });

  test('says a turn over the side as a turn around and a fold', () => {
    const { yaw, pitch, roll } = yawPitchRollOf(yawPitchRollDeg(0, 0, 180));
    expectNear([Math.abs(yaw), Math.abs(pitch), roll], [180, 180, 0], 9);
  });

  test.each([90, -90])('gives all of the turn to the yaw at a pitch of %d', (pitch) => {
    const found = yawPitchRollOf(yawPitchRollDeg(50, pitch, 20));
    expect(found).toMatchObject({ pitch, roll: 0 });
    const [q, same] = [yawPitchRollDeg(found.yaw, found.pitch, found.roll), yawPitchRollDeg(50, pitch, 20)];
    for (const axis of [X, Y, Z]) expectNear(rotateVec3(q, axis), rotateVec3(same, axis));
  });
});
