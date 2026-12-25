/** Where the neck meets the head, measured in the finished pictures of all bundled poses. */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSvg, STYLE_IDS, type StyleId, STYLES } from '@franzenzenhofer/asanakit-engine';

type Point = readonly [number, number];

const poses = [...bundledLibrary().poses.values()];
const CAMERAS: readonly CameraInput[] = [
  'front', 'side', 'back', 'top', 'three-quarter', { azimuth: 40, elevation: 60 }, { azimuth: -40, elevation: -35, roll: 20 },
];
/** Under a ruler a bone is its two bare ends. */
const RULED = { hand: 0 };
/** Coordinates are printed with 3 decimals, and a head is at least 20 units wide here. */
const PRINTED = 0.001;

const pointsOf = (svg: string, attribute: string): Point[] => {
  const path = new RegExp(`<path ${attribute}[^>]* d="([^"]+)"`).exec(svg)?.[1];
  if (path === undefined) throw new Error(`The picture has no path with ${attribute}`);
  return [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m): Point => [Number(m[1]), Number(m[2])]);
};

/** How far a point is from the middle of the head: 1 is on the outline, less is inside. */
const reachIn = (svg: string): ((point: Point) => number) => {
  // Four curves: the path starts at one end of a diameter, and is at the ends of another after the first and third.
  const points = pointsOf(svg, 'data-part="head"');
  const [a, b, opposite] = [points[0], points[3], points[6]] as [Point, Point, Point];
  const centre: Point = [(a[0] + opposite[0]) / 2, (a[1] + opposite[1]) / 2];
  const [ux, uy, vx, vy] = [a[0] - centre[0], a[1] - centre[1], b[0] - centre[0], b[1] - centre[1]];
  const area = ux * vy - uy * vx;
  return ([x, y]) => {
    const [dx, dy] = [x - centre[0], y - centre[1]];
    return Math.hypot((dx * vy - dy * vx) / area, (dy * ux - dx * uy) / area);
  };
};

const expectNeckMeetsHead = (pose: PoseSpec, camera: CameraInput, style: StyleId): void => {
  const svg = renderSvg(pose, { camera, style, styleOverride: RULED, width: 1000, height: 1000 });
  const reach = reachIn(svg);
  const [start, end] = pointsOf(svg, 'data-bone="neck"') as [Point, Point];
  const where = `${pose.id} from ${JSON.stringify(camera)} in ${style}`;
  // Seen along the neck, all of it is in front of the head or behind it: then no line of it is left.
  if (reach(start) < 1) expect(end, where).toEqual(start);
  else expect(Math.abs(reach(end) - 1), where).toBeLessThan(PRINTED);
};

describe('the line of the neck ends at the outline of the head', () => {
  test.each(CAMERAS)('in every pose, seen from %j', (camera) => {
    for (const pose of poses) expectNeckMeetsHead(pose, camera, 'stick');
  });

  const LINE_STYLES = STYLE_IDS.filter((style) => STYLES[style].figure.body === 'line');
  test.each(LINE_STYLES)('in style %s, whatever the size of its head', (style) => {
    for (const pose of poses.slice(0, 12)) for (const camera of CAMERAS) expectNeckMeetsHead(pose, camera, style);
  });
});

describe('the neck of a style with a body', () => {
  const BODY_STYLES = STYLE_IDS.filter((style) => STYLES[style].figure.body !== 'line');
  test.each(BODY_STYLES)('leaves no gap to the head in style %s', (style) => {
    for (const pose of poses) for (const camera of CAMERAS) {
      const svg = renderSvg(pose, { camera, style, width: 1000, height: 1000 });
      const reach = reachIn(svg);
      const inHead = pointsOf(svg, 'data-part="torso"').filter((point) => reach(point) < 1);
      expect(inHead.length, `${pose.id} from ${JSON.stringify(camera)}`).toBeGreaterThan(0);
    }
  });
});
