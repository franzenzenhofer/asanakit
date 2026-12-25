/** Limbs with a shape, looked at in the finished picture. */
import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import {
  type CameraPresetId,
  type LandmarkId,
  mirrorPose,
  type PoseSpec,
  projectLandmarks,
  type RenderOptions,
  renderSvg,
  solvePose,
} from '@franzenzenhofer/asanakit-engine';
import { pathContours, type Point } from './path-points.js';

const library = bundledLibrary();
const SIZE = 1000;

/** The styles that come with asanakit fill their limbs, so an outline is asked for here. */
const OUTLINE = { hand: 0, figure: { body: 'outline', strokeWidth: 0.012 } } as const;

/** Bent joints in clear sight: a right angle, less and more than one, and an arm that is nearly straight. */
const BENT: readonly { pose: string; camera: CameraPresetId; way: readonly [LandmarkId, LandmarkId, LandmarkId] }[] = [
  { pose: 'utkatasana', camera: 'side', way: ['hipJointR', 'kneeR', 'ankleR'] },
  { pose: 'virabhadrasana-b', camera: 'front', way: ['hipJointL', 'kneeL', 'ankleL'] },
  { pose: 'malasana', camera: 'front', way: ['hipJointR', 'kneeR', 'ankleR'] },
  { pose: 'natarajasana', camera: 'side', way: ['hipJointR', 'kneeR', 'ankleR'] },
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

const bundled = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
  return { ...pose, props: [], annotations: [] };
};

/** Whole shapes, without the gaps where another part runs in front (gaps.test.ts). */
const solid = (camera: CameraPresetId): RenderOptions =>
  ({ style: 'silhouette', camera, width: SIZE, height: SIZE, styleOverride: { figure: { occlusionGap: 0 } } });

/** The outline of a hand or a foot in the picture. */
const drawn = (pose: PoseSpec, bone: string, camera: CameraPresetId): Point[] => {
  const d = new RegExp(`<path data-bone="${bone}"[^>]* d="([^"]+)"`).exec(renderSvg(pose, solid(camera)))?.[1];
  if (d === undefined) throw new Error(`Nothing is drawn for ${bone} of ${pose.id}`);
  return pathContours(d).flat();
};

const extent = (points: readonly Point[], axis: 0 | 1): number => {
  const values = points.map((point) => point[axis]);
  return Math.max(...values) - Math.min(...values);
};

/** Picture units for one stature, from the front, the back or the top: the hips of the rig are 0.17 apart. */
const unitOf = (pose: PoseSpec, camera: CameraPresetId): number => {
  const { hipJointL, hipJointR } = projectLandmarks(pose, solid(camera));
  return Math.abs(hipJointL.x - hipJointR.x) / 0.17;
};

describe('hands and feet of bundled poses', () => {
  test.each(['footL', 'footR'])('in tadasana from the front %s is wider than the ankle above it', (foot) => {
    const pose = bundled('tadasana');
    const width = extent(drawn(pose, foot, 'front'), 0) / unitOf(pose, 'front');
    expect(width).toBeGreaterThan(0.05);
    expect(width).toBeLessThan(0.06);
  });

  test.each(['handL', 'handR'] as const)('in adho-mukha-svanasana the palm of %s lies in the plane of the floor', (hand) => {
    const pose = bundled('adho-mukha-svanasana');
    const { start, end, orientation: [x, y, z, w] } = solvePose(pose).bones[hand];
    for (const joint of [start, end]) expect(joint[1]).toBeLessThan(0.01);
    // How upright the line through the palm stands: 1 is straight up or straight down.
    expect(Math.abs(2 * (y * z - w * x))).toBeGreaterThan(Math.cos((10 * Math.PI) / 180));

    const seen = (camera: CameraPresetId, axis: 0 | 1): number => extent(drawn(pose, hand, camera), axis) / unitOf(pose, camera);
    expect(seen('top', 0), 'across, from above').toBeGreaterThan(0.055);
    expect(seen('front', 1), 'height, from the front').toBeLessThan(0.035);
  });

  test.each(['virabhadrasana-b', 'natarajasana', 'garudasana'])('%s mirrored has mirrored hands and feet', (id) => {
    const pose = bundled(id);
    for (const [left, right] of [['handL', 'handR'], ['footL', 'footR'], ['handR', 'handL'], ['footR', 'footL']] as const) {
      const mirrored = drawn(mirrorPose(pose), right, 'front');
      const gaps = drawn(pose, left, 'front').map(([x, y]) => Math.min(...mirrored.map(([mx, my]) => Math.hypot(SIZE - mx - x, my - y))));
      expect(Math.max(...gaps), left).toBeLessThan(0.05);
    }
  });
});
