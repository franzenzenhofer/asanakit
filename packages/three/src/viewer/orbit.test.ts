import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { CAMERA_PRESET_IDS, resolveCamera } from '@franzenzenhofer/asanakit-engine';
import { anglesOf, placeCamera, rollPicture } from './orbit.js';

const TARGET = new Vector3(0.1, 0.4, -0.2);

const cameraAt = (azimuth: number, elevation: number): PerspectiveCamera => {
  const camera = new PerspectiveCamera(38, 1, 0.01, 100);
  camera.position.copy(TARGET).add(new Vector3(0, 0, 2.4));
  placeCamera(camera, TARGET, { azimuth, elevation });
  return camera;
};

/** Where a point lands in the picture: x to the right, y up. */
const seen = (camera: PerspectiveCamera, x: number, y: number, z: number): Vector3 =>
  new Vector3(x, y, z).add(TARGET).project(camera);

describe('the camera of the pose and the camera of the viewer', () => {
  test.each(CAMERA_PRESET_IDS)('%s is read back as it was set', (preset) => {
    const { azimuth, elevation } = resolveCamera(preset);
    expect(anglesOf(cameraAt(azimuth, elevation), TARGET)).toEqual({ azimuth, elevation });
  });

  test('moving the camera keeps its distance', () => {
    expect(cameraAt(130, -35).position.distanceTo(TARGET)).toBeCloseTo(2.4, 9);
  });

  test('from the front, +x is on the right and +y is up', () => {
    const camera = cameraAt(0, 0);
    rollPicture(camera, TARGET, 0);
    expect(seen(camera, 0.3, 0, 0).x).toBeGreaterThan(0.1);
    expect(seen(camera, 0, 0.3, 0).y).toBeGreaterThan(0.1);
  });

  test('roll turns the picture against the clock, and rolling twice is rolling once', () => {
    const camera = cameraAt(0, 0);
    rollPicture(camera, TARGET, 90);
    rollPicture(camera, TARGET, 90);
    const above = seen(camera, 0, 0.3, 0);
    expect(above.x).toBeLessThan(-0.1);
    expect(above.y).toBeCloseTo(0, 9);
  });
});
