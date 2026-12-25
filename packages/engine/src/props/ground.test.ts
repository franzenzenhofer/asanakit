import { describe, expect, test } from 'vitest';
import { resolveCamera } from '../core/camera.js';
import { cross3, sub3, type Vec3 } from '../core/vec3.js';
import { completePose, type PoseSpec } from '../format/index.js';
import { viewSkeleton } from '../render/index.js';
import { solvePose } from '../solve.js';
import { groundShapes } from './ground.js';
import type { Surface } from './primitives.js';
import type { PropOf } from './shapes.js';

type Given = Partial<PropOf<'ground'>>;

/** A person who stands with the left arm held out to the side. */
const poseWith = (given: Given): PoseSpec => completePose({
  asanakit: 3, kind: 'pose', id: 't', name: 'T', props: [{ type: 'ground', ...given }],
  figure: { joints: { upperArmL: { abduct: 80 } } },
});

const shapesOf = (given: Given = {}): { drawn: readonly Vec3[]; solid: readonly Vec3[] } => {
  const pose = poseWith(given);
  const { drawn, solid } = groundShapes(pose.props[0] as PropOf<'ground'>, solvePose(pose));
  return { drawn: (drawn[0] as Surface).corners, solid: (solid[0] as Surface).corners };
};

describe('the ground in the room', () => {
  test('has the height and the width of the file', () => {
    const { drawn } = shapesOf({ y: 0.2, width: 3 });
    for (const [x, y, z] of drawn) expect([y, Math.hypot(x, z)]).toEqual([0.2, expect.closeTo(1.5, 9)]);
  });

  test('is at least as wide as the figure, from every side', () => {
    const { drawn } = shapesOf({ width: 0.1 });
    for (const azimuth of [0, 40, 90, 135, 180, 270]) {
      const camera = resolveCamera({ azimuth });
      const { bounds } = viewSkeleton(solvePose(poseWith({})), camera);
      const across = drawn.map(([x, , z]) => x * Math.cos((azimuth * Math.PI) / 180) - z * Math.sin((azimuth * Math.PI) / 180));
      expect(Math.min(...across), `left, from ${azimuth}`).toBeLessThan(bounds.minX);
      expect(Math.max(...across), `right, from ${azimuth}`).toBeGreaterThan(bounds.maxX);
    }
  });

  test('looks up, and lies a hair lower in the 3D model, so that the top of a mat wins', () => {
    const { drawn, solid } = shapesOf();
    const [a, b, c] = solid as [Vec3, Vec3, Vec3];
    expect(cross3(sub3(b, a), sub3(c, b))[1]).toBeGreaterThan(0);
    expect(drawn[0]?.[1]).toBe(0);
    expect(solid[0]?.[1]).toBeLessThan(0);
    expect(solid[0]?.[1]).toBeGreaterThan(-0.001);
  });
});
