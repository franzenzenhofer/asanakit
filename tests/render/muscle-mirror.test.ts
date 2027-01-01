/** A body that is its own mirror image has the same muscles on the left and on the right, in the same shapes. */
import { expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { isSymmetric, type PoseSpec, projectLandmarks, renderSvg } from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { pathContours, type Point } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';

/** Every asana from two sides: a busy computer needs longer than for other tests. */
vi.setConfig({ testTimeout: 180_000 });

const poses = [...bundledLibrary().poses.values()].filter((pose) => isSymmetric(pose));

/** A patch or a stripe, in statures, with x counted from the middle of the body. */
interface Patch {
  readonly area: number;
  readonly x: number;
  readonly y: number;
}

/** https://en.wikipedia.org/wiki/Centroid#Of_a_polygon */
const patchOf = (contour: readonly Point[], middle: number, unit: number): Patch => {
  const points = contour.map(([x, y]): Point => [(x - middle) / unit, y / unit]);
  const edges = points.map(([x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length] as Point;
    return { cross: x * nextY - nextX * y, x: x + nextX, y: y + nextY };
  });
  const sum = (of: (edge: (typeof edges)[number]) => number): number => edges.reduce((total, edge) => total + of(edge), 0);
  const twice = sum(({ cross }) => cross);
  return { area: Math.abs(twice) / 2, x: sum(({ cross, x }) => cross * x) / (3 * twice), y: sum(({ cross, y }) => cross * y) / (3 * twice) };
};

/** In statures, and as a share of the larger one of two patches: the pen and the order of drawing move an edge by less. */
const SAME_PLACE = 0.006;
const SAME_SIZE = 0.15;

/** In square statures: about the square of a line. */
const LEAST_AREA = 0.00015;

const isMirrorOf = (one: Patch) => (other: Patch): boolean =>
  Math.hypot(one.x + other.x, one.y - other.y) < SAME_PLACE && Math.abs(one.area - other.area) < SAME_SIZE * Math.max(one.area, other.area) + LEAST_AREA / 4;

/** The muscles that have a patch without its mirror image. */
const lopsidedIn = (pose: PoseSpec, camera: 'front' | 'back'): string[] => {
  const look = { style: 'anatomy', camera } as const;
  const [unit, { chest: { x: middle } }] = [unitsPerStature(pose, look), projectLandmarks(pose, look)];
  const drawn = new Map<string, Patch[]>();
  for (const [, id = '', d = ''] of renderSvg(pose, look).matchAll(/<path data-muscle="(\w+)" data-muscle-state="\w+" d="([^"]+)"/g)) {
    drawn.set(id, [...(drawn.get(id) ?? []), ...pathContours(d).map((contour) => patchOf(contour, middle, unit))]);
  }
  return [...drawn].filter(([, patches]) => patches.some((patch) => patch.area > LEAST_AREA && !patches.some(isMirrorOf(patch)))).map(([id]) => `${pose.id} ${camera} ${id}`);
};

test.each(['front', 'back'] as const)('from %s both sides of a symmetric asana are alike', async (camera) => {
  const lopsided: string[] = [];
  for (const pose of poses) {
    lopsided.push(...lopsidedIn(pose, camera));
    await breathe();
  }
  expect(lopsided).toEqual([]);
});
