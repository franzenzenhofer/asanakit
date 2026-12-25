import { describe, expect, test } from 'vitest';
import type { CameraInput } from '../core/camera.js';
import { completePose } from '../format/index.js';
import { renderSvg } from '../render/index.js';
import { solvePose } from '../solve.js';
import { bolsterShapes } from './bolster.js';
import type { Cylinder } from './primitives.js';
import type { PropOf } from './shapes.js';

type Given = Partial<PropOf<'bolster'>>;

const poseWith = (given: Given): ReturnType<typeof completePose> =>
  completePose({ asanakit: 3, kind: 'pose', id: 't', name: 'T', props: [{ type: 'bolster', ...given }] });

const cylinderOf = (given: Given = {}): Cylinder => {
  const pose = poseWith(given);
  return bolsterShapes(pose.props[0] as PropOf<'bolster'>, solvePose(pose)).solid[0] as Cylinder;
};

/** What a ruled style draws, each closed line as its width and height in the picture. */
const outlines = (camera: CameraInput, given: Given = {}): { corners: number; width: number; height: number }[] => {
  const path = /data-prop="bolster" d="([^"]+)"/.exec(renderSvg(poseWith(given), { style: 'blueprint', camera }))?.[1] ?? '';
  return path.split('Z').filter((line) => line !== '').map((line) => {
    const corners = line.slice(1).split('L').map((corner) => corner.split(',').map(Number) as [number, number]);
    const extent = (axis: 0 | 1): number => {
      const values = corners.map((corner) => corner[axis]);
      return Math.max(...values) - Math.min(...values);
    };
    return { corners: corners.length, width: extent(0), height: extent(1) };
  });
};

describe('a bolster', () => {
  test('lies on the floor along the practice, with the measures of a real one', () => {
    const { from, to, radius } = cylinderOf();
    expect(radius).toBeCloseTo(0.065, 9);
    expect(from).toEqual([0, expect.closeTo(0.065, 9), expect.closeTo(-0.2, 9)]);
    expect(to).toEqual([0, expect.closeTo(0.065, 9), expect.closeTo(0.2, 9)]);
  });

  test('lies where it is put, turned, and on what is under it', () => {
    const { from, to } = cylinderOf({ at: [0.3, -0.4], y: 0.1, yaw: 90, diameter: 0.2, length: 0.6 });
    expect(from).toEqual([expect.closeTo(0, 9), expect.closeTo(0.2, 9), expect.closeTo(-0.4, 9)]);
    expect(to).toEqual([expect.closeTo(0.6, 9), expect.closeTo(0.2, 9), expect.closeTo(-0.4, 9)]);
  });

  test('is a rectangle to a camera at its side and above it', () => {
    for (const camera of [{ azimuth: 90 }, { elevation: 90 }]) {
      const [outline, ...more] = outlines(camera);
      expect(more).toEqual([]);
      expect(outline?.corners).toBe(4);
      const { width = 0, height = 1 } = outline ?? {};
      expect(Math.max(width, height) / Math.min(width, height)).toBeCloseTo(0.4 / 0.13, 1);
    }
  });

  test('is a circle to a camera at its end', () => {
    for (const { width, height } of outlines('front')) expect(width / height).toBeCloseTo(1, 2);
  });

  test('shows its outline and the one end that is turned to the camera', () => {
    const [outline, end, ...more] = outlines({ azimuth: 40, elevation: 20 });
    expect(more).toEqual([]);
    expect(end?.width).toBeLessThan(outline?.width ?? 0);
  });
});
