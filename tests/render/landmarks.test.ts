import { describe, expect, test } from 'vitest';
import {
  boneEndingAt,
  type CameraInput,
  DEFAULT_STYLE_ID,
  drawnLandmarks,
  LANDMARK_IDS,
  type LandmarkId,
  type PicturePoint,
  type PoseSpec,
  projectLandmarks,
  type RenderOptions,
  renderSvg,
  solvePose,
  unproject,
  type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { asItLies, drawnSkeleton } from './drawn-skeleton.js';

const library = bundledLibrary();

const poseOf = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
  return pose;
};

const withMat = (pose: PoseSpec): PoseSpec => ({
  ...pose,
  props: [{ type: 'mat', at: [0.4, 0], y: 0, length: 1.2, width: 0.36, thickness: 0.006, yaw: 20 }],
});

/** Standing, folded, inverted and lying; the mat reaches past the figure, so it moves it and makes it smaller. */
const POSES: readonly (readonly [string, PoseSpec])[] = [
  ...['tadasana', 'virabhadrasana-b', 'uttanasana', 'sirsasana', 'viparita-karani'].map((id) => [id, poseOf(id)] as const),
  ['virabhadrasana-b on a mat', withMat(poseOf('virabhadrasana-b'))],
];

const CAMERAS: readonly CameraInput[] = [
  'front', 'side', 'three-quarter', 'top', { azimuth: 133, elevation: -25, roll: 40 },
];

/** Everything that decides where in the picture the figure stands, and how large. */
const PICTURES: readonly RenderOptions[] = [
  {},
  { width: 390, height: 390 },
  { width: 900, height: 300, title: true },
  { width: 320, height: 700, title: true, caption: true, style: 'solid' },
];

const CASES = POSES.flatMap(([name, pose]) =>
  CAMERAS.flatMap((camera) =>
    PICTURES.map((picture) => {
      const options = { ...picture, camera };
      return [`${name}, ${JSON.stringify(options)}`, pose, options] as const;
    }),
  ),
);

/** Coordinates are printed with 3 decimals. */
const PRINTED = 0.00051;

const pathOf = (svg: string, attribute: string): string => {
  const path = new RegExp(`<path ${attribute}[^>]* d="([^"]+)"`).exec(svg)?.[1];
  if (path === undefined) throw new Error(`The picture has no path with ${attribute}`);
  return path;
};

const pointsOf = (path: string): number[][] => {
  const numbers = (path.match(/-?[\d.]+/g) ?? []).map(Number);
  return Array.from({ length: numbers.length / 2 }, (_, i) => numbers.slice(2 * i, 2 * i + 2));
};

const middleOf = (points: readonly number[][]): number[] =>
  [0, 1].map((axis) => {
    const values = points.map((point) => point[axis] ?? Number.NaN);
    return (Math.min(...values) + Math.max(...values)) / 2;
  });

/**
 * No mark ends at the crown, because the head is an oval and has no line, nor at the end of a foot bone, because the stroke
 * of a foot goes to the outer toes beside it (packages/engine/src/render/body/limbs.test.ts).
 */
const NOT_DRAWN: readonly LandmarkId[] = ['headTop', 'toeL', 'toeR'];
const DRAWN_IDS = LANDMARK_IDS.filter((id) => !NOT_DRAWN.includes(id));

/** Where the picture itself shows a landmark. In a line figure a ruled bone is a line from joint to joint. */
const drawnAt = (svg: string, id: LandmarkId): number[] | undefined => {
  if (id === 'headCenter') return middleOf(pointsOf(pathOf(svg, 'data-part="head"')));
  if (id === 'hipCenter') return pointsOf(pathOf(svg, 'data-bone="pelvis"'))[0];
  if (id === 'neckBase') return pointsOf(pathOf(svg, 'data-bone="neck"'))[0];
  return pointsOf(pathOf(svg, `data-bone="${boneEndingAt(id)}"`))[1];
};

const distance = (a: readonly number[], b: readonly number[]): number => Math.hypot(...a.map((v, i) => v - (b[i] ?? Number.NaN)));

describe('drawnLandmarks', () => {
  test('are those of `projectLandmarks` in a body', () => {
    const options = { style: 'solid', camera: 'side' } as const;
    expect(drawnLandmarks(poseOf('tadasana'), options)).toEqual(projectLandmarks(poseOf('tadasana'), options));
  });
});

describe('projectLandmarks', () => {
  test.each(CASES)('gives the places the picture shows: %s', (_, pose, options) => {
    // A ruled pen is thicker than one in a hand, and the head of a line figure lies on the floor with its line.
    // That of a body is there already, up to a hair, and the lines lay it down once more.
    const near = options.style === 'solid' ? 0.4 : PRINTED;
    // With dots on its joints a line figure draws each of them in its own place.
    const ruled = { hand: 0, figure: { occlusionGap: 0, joints: 'dots', jointRadius: 0 } } as const;
    const skeleton = drawnSkeleton(pose, options.style ?? DEFAULT_STYLE_ID, 0);
    const svg = renderSvg(asItLies(pose), { ...options, skeleton, styleOverride: { ...ruled, figure: { ...ruled.figure, body: 'line' } } });
    const marks = projectLandmarks(pose, { ...options, styleOverride: ruled });
    for (const id of DRAWN_IDS) {
      const [x = Number.NaN, y = Number.NaN] = drawnAt(svg, id) ?? [];
      expect(Math.abs(marks[id].x - x), `${id} across`).toBeLessThan(near);
      expect(Math.abs(marks[id].y - y), `${id} down`).toBeLessThan(near);
    }
  });

  test('without options it uses the size and the camera the pose is drawn with', () => {
    const pose = poseOf('virabhadrasana-b');
    expect(projectLandmarks(pose)).toEqual(projectLandmarks(pose, { width: 600, height: 800, camera: pose.camera }));
  });

  test('from the right the right hand is nearer than the left', () => {
    const marks = projectLandmarks(poseOf('tadasana'), { camera: 'right' });
    expect(marks.wristR.depth).toBeGreaterThan(marks.wristL.depth);
  });
});

describe('unproject', () => {
  test.each(CASES)('gives back every landmark in space: %s', (_, pose, options) => {
    const marks = projectLandmarks(pose, options);
    const { landmarks } = solvePose(pose);
    for (const id of LANDMARK_IDS) {
      expect(distance(unproject(marks[id], pose, options), landmarks[id]), id).toBeLessThan(1e-6);
    }
  });

  test('a finger that moves up and to the right moves the hand up and to the right, at the same depth', () => {
    const pose = poseOf('tadasana');
    const options: RenderOptions = { camera: 'front', width: 400, height: 400 };
    const { wristL, headTop, ankleL } = projectLandmarks(pose, options);
    const { landmarks } = solvePose(pose);
    const unitsPerPixel = (landmarks.headTop[1] - landmarks.ankleL[1]) / (ankleL.y - headTop.y);

    const finger: PicturePoint = { ...wristL, x: wristL.x + 30, y: wristL.y - 50 };
    const [x, y, z] = landmarks.wristL;
    const expected: Vec3 = [x + 30 * unitsPerPixel, y + 50 * unitsPerPixel, z];
    expect(distance(unproject(finger, pose, options), expected)).toBeLessThan(1e-6);
  });

  test('a figure that was settled on the floor is read where it lies', () => {
    const pose = poseOf('tadasana');
    const skeleton = solvePose(poseOf('viparita-karani'));
    const options: RenderOptions = { skeleton, camera: 'three-quarter' };
    const { toeL } = projectLandmarks(pose, options);
    expect(distance(unproject(toeL, pose, options), skeleton.landmarks.toeL)).toBeLessThan(1e-6);
  });
});
