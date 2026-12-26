import { describe, expect, it } from 'vitest';
import { angleOf, anglesFor, cameraAt } from './angles.js';
import { libraryPose, libraryPoses } from './library.js';
import { figurePicture } from './render.js';

const SIZE = { width: 358, height: 256 };
const BY_HAND = { azimuth: 40, elevation: 15 };

const labels = (camera: Parameters<typeof anglesFor>[0]): string[] => anglesFor(camera).map(({ label }) => label);

describe('the angles of an asana', () => {
  it('are the six of the design', () => {
    expect(labels('front')).toEqual(['Front', 'Back', 'Left', 'Right', '3/4', 'Top']);
  });

  it('each give another picture', () => {
    const warrior = libraryPose('virabhadrasana-b');
    if (warrior === undefined) throw new Error('no Warrior II');
    const { camera } = warrior.pose;
    const pictures = anglesFor(camera).map(({ value }) => figurePicture({ ...warrior, camera: cameraAt(value, camera) }, SIZE).svg);
    expect(new Set(pictures).size).toBe(6);
  });

  it('have a view of its own first when the asana is seen from none of them, and lead back to it', () => {
    expect(labels(BY_HAND)).toEqual(['As drawn', 'Front', 'Back', 'Left', 'Right', '3/4', 'Top']);
    expect(cameraAt(angleOf(BY_HAND), BY_HAND)).toBe(BY_HAND);
    expect(cameraAt('top', BY_HAND)).toBe('top');
  });

  it.each([['side', 'right'], ['three-quarter', 'three-quarter'], [{ azimuth: 180 }, 'back'], [{ azimuth: 0, roll: 5 }, 'drawn'], ['bottom', 'drawn']] as const)(
    '%o is %s', (camera, angle) => {
      expect(angleOf(camera)).toBe(angle);
    });

  it('have the one that every bundled asana begins with', () => {
    for (const { pose: { camera } } of libraryPoses()) expect(anglesFor(camera).map(({ value }) => value)).toContain(angleOf(camera));
  });
});
