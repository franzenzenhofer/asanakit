import { describe, expect, test } from 'vitest';
import { ballAt, type Ellipsoid, lowestHeight, touchPoint } from './ellipsoid.js';
import { axisAngleDeg } from './quat.js';
import { normalize3, type Vec3 } from './vec3.js';

const close = (point: Vec3, [x, y, z]: Vec3): void => {
  expect(point).toEqual([expect.closeTo(x, 12), expect.closeTo(y, 12), expect.closeTo(z, 12)]);
};

/** Lying on its side: turned by 90 degrees about z, so its `up` lies along x. */
const EGG: Ellipsoid = { centre: [1, 2, 3], orientation: axisAngleDeg([0, 0, 1], 90), radii: { side: 0.1, up: 0.4, front: 0.2 } };

describe('the outermost point in a direction', () => {
  test('of a ball is one radius away', () => {
    close(touchPoint([ballAt([1, 0, 0], 0.5)], normalize3([0, 3, 4])), [1, 0.3, 0.4]);
  });

  test('of an ellipsoid follows its own frame', () => {
    close(touchPoint([EGG], [1, 0, 0]), [1.4, 2, 3]);
    close(touchPoint([EGG], [0, -1, 0]), [1, 1.9, 3]);
    close(touchPoint([EGG], [0, 0, 1]), [1, 2, 3.2]);
  });

  test('lies on the surface in a slanted direction too', () => {
    const [x, y, z] = touchPoint([EGG], normalize3([1, 1, 1]));
    expect(((x - 1) / 0.4) ** 2 + ((y - 2) / 0.1) ** 2 + ((z - 3) / 0.2) ** 2).toBeCloseTo(1, 12);
  });

  test('of several is that of the one that reaches farthest, and of the first where they reach equally far', () => {
    const [near, far] = [ballAt([0, 0, 0], 0.1), ballAt([0, 1, 0], 0.1)];
    close(touchPoint([near, far], [0, 1, 0]), [0, 1.1, 0]);
    close(touchPoint([near, far], [1, 0, 0]), [0.1, 0, 0]);
    close(touchPoint([far, near], [1, 0, 0]), [0.1, 1, 0]);
  });

  test('of a point without size is the point, and of nothing an error', () => {
    close(touchPoint([ballAt([1, 2, 3], 0)], [0, 1, 0]), [1, 2, 3]);
    expect(() => touchPoint([], [0, 1, 0])).toThrow('no surface');
  });
});

test('the lowest height is that of the surface, not of a centre', () => {
  expect(lowestHeight([EGG, ballAt([0, 2, 0], 0.05)])).toBeCloseTo(1.9, 12);
});
