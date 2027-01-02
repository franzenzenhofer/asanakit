/** Where the neck meets the head, measured in the finished pictures of all bundled poses. */
import { describe, expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  type CameraInput, type PoseSpec, projectLandmarks, type RenderOptions, renderSvg, STYLE_IDS, type StyleId, STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { pathContours, type Point, windingAt } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';

/** Every asana of the library: a busy computer needs longer than for other tests. */
vi.setConfig({ testTimeout: 180_000 });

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
  /** One test for each view, because a single one over all of them takes longer than a test may on a busy machine. */
  const BODY_VIEWS = BODY_STYLES.flatMap((style) => CAMERAS.map((camera) => ({ style, camera })));
  /** The neck is what the trunk is filled with. In an outline that is its paper, and the line round it ends at the head. */
  const trunkIn = (style: StyleId): string => `data-part="${STYLES[style].figure.body === 'outline' ? 'torso-inside' : 'torso'}"`;
  const isTrunkHidden = (svg: string): boolean => svg.includes('data-part="torso" d=""');

  /** So near a limb in front nothing is drawn of the neck, in units of the picture: a gap, and half a neck at most. */
  const besideLimb = (pose: PoseSpec, options: RenderOptions & { readonly style: StyleId }): number =>
    5 * STYLES[options.style].figure.occlusionGap * unitsPerStature(pose, options);

  /** Whether an arm or a leg, or its beginning in the tone of the trunk, is drawn beside the way from the trunk to the outline of the head, or over all of the trunk. */
  const isCovered = (svg: string, pose: PoseSpec, options: RenderOptions & { readonly style: StyleId }): boolean => {
    if (isTrunkHidden(svg)) return true;
    const { neckBase, headCenter } = projectLandmarks(pose, options);
    const reach = reachIn(svg);
    // Seen along the neck, there is no way to go.
    if (reach([neckBase.x, neckBase.y]) < 1) return true;
    const limbs = [...svg.matchAll(/<path data-(?:bone="|part="\w+Cap")[^>]* d="([^"]+)"/g)].map(([, d = '']) => pathContours(d));
    const beside = besideLimb(pose, options);
    const around = [0, 45, 90, 135, 180, 225, 270, 315].map((angle): Point => [beside * Math.cos((angle * Math.PI) / 180), beside * Math.sin((angle * Math.PI) / 180)]);
    const isAtLimb = ([x, y]: Point): boolean => [[0, 0], ...around].some(([dx = 0, dy = 0]) => limbs.some((limb) => windingAt(limb, [x + dx, y + dy]) !== 0));
    return Array.from({ length: 41 }, (_, i): Point => [
      neckBase.x + ((headCenter.x - neckBase.x) * i) / 40, neckBase.y + ((headCenter.y - neckBase.y) * i) / 40,
    ]).some((point) => reach(point) >= 1 && isAtLimb(point));
  };

  test.each(BODY_VIEWS)('leaves no gap to the head in style $style from $camera, unless a limb lies over it or beside it', async ({ style, camera }) => {
    for (const pose of poses) {
      await breathe();
      const options = { camera, style, width: 1000, height: 1000 } as const;
      const svg = renderSvg(pose, options);
      const reach = reachIn(svg);
      const isInHead = !isTrunkHidden(svg) && pointsOf(svg, trunkIn(style)).some((point) => reach(point) < 1);
      expect(isInHead || isCovered(svg, pose, options), `${pose.id} from ${JSON.stringify(camera)}`).toBe(true);
    }
  });

  test.each(BODY_VIEWS)('reaches into the head in style $style from $camera, whatever lies over it', async ({ style, camera }) => {
    for (const pose of poses) {
      await breathe();
      const svg = renderSvg(pose, { camera, style, styleOverride: { figure: { occlusionGap: 0 } }, width: 1000, height: 1000 });
      const reach = reachIn(svg);
      const inHead = pointsOf(svg, trunkIn(style)).filter((point) => reach(point) < 1);
      expect(inHead.length, `${pose.id} from ${JSON.stringify(camera)}`).toBeGreaterThan(0);
    }
  });
});
