import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSvg, type Skeleton, solvePose, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { foundIn } from './breathe.js';

/** In statures: what rounding an angle in a file moves at most, and nothing anybody can see. */
const NUDGE = 1e-6;

/** Every coordinate moved by up to `NUDGE`, each by another share of it; the same `seed` moves them the same way. */
const nudged = (skeleton: Skeleton, seed: number): Skeleton => {
  let next = 0;
  const share = (): number => {
    next += 1;
    return Math.sin(next * 12.9898 + seed * 78.233);
  };
  const point = ([x, y, z]: Vec3): Vec3 => [x + NUDGE * share(), y + NUDGE * share(), z + NUDGE * share()];
  const bones = Object.fromEntries(
    Object.entries(skeleton.bones).map(([id, bone]) => [id, { ...bone, start: point(bone.start), end: point(bone.end) }]),
  ) as Skeleton['bones'];
  return { ...skeleton, bones };
};

const orderOf = (pose: PoseSpec, camera: CameraInput, skeleton: Skeleton): string =>
  [...renderSvg(pose, { camera, skeleton }).matchAll(/data-(?:bone|part)="(\w+)"/g)].map(([, mark]) => mark).join(' ');

const CAMERAS: readonly CameraInput[] = ['front', 'back', 'left', 'right', 'side', 'top', { azimuth: 40, elevation: 0 }];

describe('a millionth of the body height never changes what is painted over what', () => {
  test.each(CAMERAS)('in any bundled pose, seen from %j', async (camera) => {
    const changed = await foundIn(bundledLibrary().poses.values(), (pose) => {
      const skeleton = solvePose(pose);
      const order = orderOf(pose, camera, skeleton);
      return [1, 2, 3].some((seed) => orderOf(pose, camera, nudged(skeleton, seed)) !== order);
    });
    expect(changed.map(({ id }) => id)).toEqual([]);
  });
});

test('a filled trunk covers the arms that are as deep as it is, on both sides', () => {
  const pose = bundledLibrary().poses.get('supta-virasana') as PoseSpec;
  const marks = [...renderSvg(pose, { style: 'solid', camera: 'top' }).matchAll(/data-(?:bone|part)="(\w+)"/g)].map(([, mark]) => mark);
  for (const limb of ['upperArmL', 'upperArmR']) {
    expect(marks.indexOf(limb), limb).toBeGreaterThanOrEqual(0);
    expect(marks.indexOf(limb), limb).toBeLessThan(marks.indexOf('torso'));
  }
});
