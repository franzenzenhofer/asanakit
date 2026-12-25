/** Limbs with a shape, looked at in the finished picture. */
import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import {
  type CameraPresetId,
  type LandmarkId,
  projectLandmarks,
  type RenderOptions,
  renderSvg,
} from '@franzenzenhofer/asanakit-engine';

const library = bundledLibrary();
const SIZE = 1000;

/** The styles that come with asanakit fill their limbs, so an outline is asked for here. */
const OUTLINE = { hand: 0, figure: { body: 'outline', strokeWidth: 0.012, farOpacity: 1 } } as const;

/** Bent joints in clear sight: a right angle, less and more than one, and an arm that is nearly straight. */
const BENT: readonly { pose: string; camera: CameraPresetId; way: readonly [LandmarkId, LandmarkId, LandmarkId] }[] = [
  { pose: 'utkatasana', camera: 'side', way: ['hipJointR', 'kneeR', 'ankleR'] },
  { pose: 'virabhadrasana-b', camera: 'front', way: ['hipJointL', 'kneeL', 'ankleL'] },
  { pose: 'malasana', camera: 'front', way: ['hipJointR', 'kneeR', 'ankleR'] },
  { pose: 'vrksasana', camera: 'front', way: ['hipJointR', 'kneeR', 'ankleR'] },
  { pose: 'sukhasana', camera: 'front', way: ['shoulderL', 'elbowL', 'wristL'] },
];

describe('an outlined limb is one outline', () => {
  test.each(BENT)('no line runs across the joint: $pose, $way', ({ pose: id, camera, way }) => {
    const pose = library.poses.get(id);
    if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
    const options: RenderOptions = { camera, width: SIZE, height: SIZE, styleOverride: OUTLINE };
    const picture = PNG.sync.read(renderPng(renderSvg({ ...pose, props: [], annotations: [] }, options)));
    const marks = projectLandmarks({ ...pose, props: [], annotations: [] }, options);
    const [upper, joint, lower] = way.map((mark) => marks[mark]) as [typeof marks.kneeL, typeof marks.kneeL, typeof marks.kneeL];

    // Along the middle of the limb, from halfway down the upper segment over the joint to halfway down the lower one.
    const greyAt = (share: number): number => {
      const end = share < 0 ? upper : lower;
      const x = Math.round(joint.x + (end.x - joint.x) * Math.abs(share));
      const y = Math.round(joint.y + (end.y - joint.y) * Math.abs(share));
      return picture.data[(y * picture.width + x) * 4] ?? 0;
    };
    const greys = Array.from({ length: 201 }, (_, i) => greyAt((i - 100) / 200));
    expect(Math.min(...greys), 'darkest place inside the limb, 255 is paper').toBe(255);
  });
});
