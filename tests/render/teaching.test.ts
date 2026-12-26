/** Gaze and breath as marks, measured in the finished pictures of all bundled poses. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, mirrorPose, type PoseSpec, projectLandmarks, type RenderOptions, renderSvg } from '@franzenzenhofer/asanakit-engine';

type Point = readonly [number, number];

const { poses } = bundledLibrary();
const CAMERAS: readonly CameraInput[] = ['front', 'side', 'back', 'top', 'three-quarter', { azimuth: -40, elevation: -35, roll: 20 }];
const SIZE = { width: 1000, height: 1000 } as const;
/** Under a ruler every mark is its bare corners. */
const RULED: RenderOptions = { ...SIZE, gaze: true, breath: true, styleOverride: { hand: 0 } };

const layerIn = (svg: string, name: string): string => new RegExp(`<g data-layer="${name}"[^]*?\\n {2}</g>`).exec(svg)?.[0] ?? '';

const pointsIn = (part: string): Point[] => [
  ...[...part.matchAll(/ d="([^"]+)"/g)].flatMap(([, d = '']) => [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m): Point => [Number(m[1]), Number(m[2])])),
  ...[...part.matchAll(/cx="([^"]+)" cy="([^"]+)"/g)].map((m): Point => [Number(m[1]), Number(m[2])]),
];

const poseNamed = (id: string): PoseSpec => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`No pose ${id}`);
  return pose;
};

/** Degrees between two ways in the picture. */
const between = (a: Point, b: Point): number =>
  (Math.acos((a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b))) * 180) / Math.PI;

const expectPointsAt = (pose: PoseSpec, landmark: 'handTipL' | 'handTipR', camera: CameraInput): void => {
  const options = { ...RULED, camera };
  const line = pointsIn(layerIn(renderSvg(pose, options), 'gaze'));
  const [start, end] = [line[0], line.at(-1)] as [Point, Point];
  const hand = projectLandmarks(pose, options)[landmark];
  expect(between([end[0] - start[0], end[1] - start[1]], [hand.x - start[0], hand.y - start[1]])).toBeLessThan(0.1);
};

describe('the gaze line of utthita-trikonasana points at the raised hand', () => {
  test.each(CAMERAS)('seen from %j', (camera) => {
    const pose = poseNamed('utthita-trikonasana');
    expectPointsAt(pose, 'handTipL', camera);
    expectPointsAt(mirrorPose(pose), 'handTipR', camera);
  });
});

test('a mirrored pose has the mirrored line', () => {
  for (const authored of poses.values()) {
    const pose = { ...authored, props: [] };
    const lineOf = (drawn: PoseSpec): Point[] => pointsIn(layerIn(renderSvg(drawn, { ...RULED, camera: 'front' }), 'gaze'));
    const [line, mirrored] = [lineOf(pose), lineOf(mirrorPose(pose))];
    expect(mirrored.length, pose.id).toBe(line.length);
    line.forEach(([x, y], i) => {
      expect(Math.abs((mirrored[i]?.[0] ?? NaN) - (SIZE.width - x)), pose.id).toBeLessThan(0.01);
      expect(Math.abs((mirrored[i]?.[1] ?? NaN) - y), pose.id).toBeLessThan(0.01);
    });
  }
});

test.each(CAMERAS)('no mark leaves the picture and no breath touches the figure, seen from %j', (camera) => {
  for (const pose of poses.values()) {
    const svg = renderSvg(pose, { ...RULED, camera });
    const breath = pointsIn(layerIn(svg, 'breath'));
    for (const place of [...breath, ...pointsIn(layerIn(svg, 'gaze'))].flat()) {
      expect(place, pose.id).toBeGreaterThan(0);
      expect(place, pose.id).toBeLessThan(SIZE.width);
    }
    // The mark stands above or beside everything that is drawn, so no point of the figure, a prop or the line is in its corner.
    const left = Math.min(...breath.map(([x]) => x));
    const foot = Math.max(...breath.map(([, y]) => y));
    const others = ['props', 'figure', 'gaze'].flatMap((name) => pointsIn(layerIn(svg, name)));
    expect(others.filter(([x, y]) => x > left && y < foot), pose.id).toEqual([]);
  }
});
