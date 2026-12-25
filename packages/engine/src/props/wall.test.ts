import { describe, expect, test } from 'vitest';
import { boundsOfPoints3 } from '../core/bounds.js';
import { cross3, dot3, sub3, type Vec3 } from '../core/vec3.js';
import { completePose, type PoseSpec } from '../format/index.js';
import { solvePose } from '../solve.js';
import type { Surface } from './primitives.js';
import type { PropOf } from './shapes.js';
import { wallShapes } from './wall.js';

type Given = Partial<PropOf<'wall'>>;

/** A person who stands with the left arm held out to the side. */
const poseWith = (given: Given): PoseSpec => completePose({
  asanakit: 3, kind: 'pose', id: 't', name: 'T', props: [{ type: 'wall', ...given }],
  figure: { joints: { upperArmL: { abduct: 80 } } },
});

const cornersOf = (given: Given = {}): readonly Vec3[] => {
  const pose = poseWith(given);
  return (wallShapes(pose.props[0] as PropOf<'wall'>, solvePose(pose)).solid[0] as Surface).corners;
};

describe('a wall in the room', () => {
  test('stands on the floor behind the figure and is higher and wider than it', () => {
    const body = boundsOfPoints3(Object.values(solvePose(poseWith({})).landmarks));
    const wall = boundsOfPoints3(cornersOf());
    expect([wall.minZ, wall.maxZ]).toEqual([expect.closeTo(-0.9, 9), expect.closeTo(-0.9, 9)]);
    expect(wall.minY).toBe(0);
    expect(wall.maxY).toBeGreaterThan(body.maxY);
    expect(wall.minX).toBeLessThan(body.minX);
    expect(wall.maxX).toBeGreaterThan(body.maxX);
  });

  test.each([[0, [0, 0, 1]], [90, [1, 0, 0]], [180, [0, 0, -1]]] as const)('with yaw %i its face looks to %o', (yaw, way) => {
    const [a, b, c] = cornersOf({ yaw }) as [Vec3, Vec3, Vec3];
    const face = cross3(sub3(b, a), sub3(c, b));
    expect(dot3(face, way) / Math.hypot(...face)).toBeCloseTo(1, 9);
  });

  test('is the same whichever of its points the file names', () => {
    const wall = cornersOf({ at: [0.4, -0.5], yaw: 90 });
    cornersOf({ at: [0.4, 0.7], yaw: 90 }).forEach((corner, i) =>
      corner.forEach((value, axis) => expect(value).toBeCloseTo(wall[i]?.[axis] ?? NaN, 9)));
  });
});
