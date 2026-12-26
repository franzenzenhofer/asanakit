import { describe, expect, test } from 'vitest';
import { parsePose, solvePose, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { rayThrough } from './pick.js';
import { placeInView, pointInView, type SeenIn } from './place.js';
import { createTurntable } from './turn.js';

const skeleton = solvePose(parsePose('asanakit: 3\nkind: pose\nid: standing\nname: Standing\n', 'standing.pose.yaml'));

/** The viewer of 400 by 200 pixels with the standing figure in the middle. */
const seenFrom = (azimuth: number, elevation: number, roll = 0): SeenIn => {
  const table = createTurntable({ camera: { azimuth, elevation, roll } });
  table.centreOn(skeleton);
  table.camera.aspect = 2;
  table.camera.updateProjectionMatrix();
  table.settle();
  return { size: { width: 400, height: 200 }, camera: table.camera };
};

const close = (one: readonly number[], other: readonly number[]): void => one.forEach((value, i) => expect(value).toBeCloseTo(other[i] ?? NaN, 6));

describe('the place of a point in the picture of the viewer', () => {
  test('is in the middle for what the camera looks at, and right and up as one sees it', () => {
    const { bounds: { minY, maxY } } = skeleton;
    const view = seenFrom(0, 0);
    const middle: Vec3 = [0, (minY + maxY) / 2, 0];
    const { x, y } = placeInView(middle, view);
    expect([x, Math.round(y)]).toEqual([200, 100]);
    expect(placeInView([0.1, middle[1], 0], view).x).toBeGreaterThan(210);
    expect(placeInView([0, middle[1] + 0.1, 0], view).y).toBeLessThan(90);
    expect(placeInView([0.1, middle[1], 0], seenFrom(180, 0)).x).toBeLessThan(190);
  });

  test('has more depth the nearer it is to who looks, in the units of the room', () => {
    const view = seenFrom(0, 0);
    expect(placeInView([0, 0.5, 0.2], view).depth - placeInView([0, 0.5, 0], view).depth).toBeCloseTo(0.2, 6);
  });

  test.each([[0, 0, 0], [35, 20, 0], [180, 0, 0], [-90, 60, 12]])('leads back to the point from %d, %d, tilted by %d', (azimuth, elevation, roll) => {
    const view = seenFrom(azimuth, elevation, roll);
    for (const point of Object.values(skeleton.landmarks)) close(pointInView(placeInView(point, view), view), point);
  });

  test('is under the finger: the ray through it meets the point', () => {
    const view = seenFrom(35, 20);
    const { toeL } = skeleton.landmarks;
    const { x, y } = placeInView(toeL, view);
    const rect = { left: 0, top: 0, ...view.size };
    const [px, py, pz] = toeL;
    const { origin, direction } = rayThrough({ x, y }, { rect, camera: view.camera, figure: view.camera }).ray;
    const way = [px - origin.x, py - origin.y, pz - origin.z];
    const length = Math.hypot(...way);
    close(way.map((value) => value / length), [direction.x, direction.y, direction.z]);
  });

  test('moves in the plane of the picture when the depth stays', () => {
    const view = seenFrom(0, 0);
    const place = placeInView([0.2, 0.9, 0.1], view);
    const [, , z] = pointInView({ ...place, x: place.x + 40, y: place.y - 25 }, view);
    expect(z).toBeCloseTo(0.1, 6);
  });
});
