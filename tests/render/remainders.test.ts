/**
 * What a filled body shows of a part behind another one: pieces of a body and no crumbs. It is measured in the paths as they
 * are printed, on a grid of points: the shape with its gaps against the same shape without any.
 */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  type CameraInput, type PoseSpec, renderSvg, type Skeleton, solvePose, unproject, type Vec3,
} from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { nudged } from './nudged.js';
import { pathContours, type Point } from './path-points.js';

/** In points of the grid. The gap of the style and what is too narrow beside it (`NARROWEST` in the engine) follow from it. */
const GAP = 3;
const NARROWEST = 1.5 * GAP;
/** An edge falls between two points of the grid, and so does the edge it is measured from. */
const GRID = 1.5;

/** A piece of the grid: the box round one part. Only what lies in it is laid out. */
interface Grid {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

type Contours = readonly (readonly Point[])[];

const boxOf = (contours: Contours): Grid => {
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const contour of contours) for (const [x, y] of contour) {
    [minX, maxX, minY, maxY] = [Math.min(minX, x), Math.max(maxX, x), Math.min(minY, y), Math.max(maxY, y)];
  }
  // Room for the longest step that is looked at from a point of the part.
  const room = Math.ceil(GAP + NARROWEST + GRID) + 1;
  const [left, top] = [Math.floor(minX) - room, Math.floor(minY) - room];
  return { left, top, width: Math.ceil(maxX) + room - left, height: Math.ceil(maxY) + room - top };
};

/** Fills where the outlines wind round a point, as SVG does. The grid is moved by a share of its step. */
const filled = (contours: Contours, { left, top, width, height }: Grid, moved = 0): Uint8Array => {
  const turns = new Int8Array(width * height);
  for (const points of contours) {
    let [x0, y0] = points.at(-1) as Point;
    [x0, y0] = [x0 - left + moved, y0 - top + moved];
    for (const [x, y] of points) {
      const [x1, y1] = [x - left + moved, y - top + moved];
      const way = y1 > y0 ? 1 : -1;
      const last = Math.min(Math.max(y0, y1), height);
      for (let row = Math.max(Math.ceil(Math.min(y0, y1)), 0); row < last; row += 1) {
        const column = Math.max(Math.ceil(x0 + ((x1 - x0) * (row - y0)) / (y1 - y0)), 0);
        if (column < width) turns[row * width + column] = (turns[row * width + column] as number) + way;
      }
      [x0, y0] = [x1, y1];
    }
  }
  const isInk = new Uint8Array(width * height);
  for (let at = 0, winding = 0; at < isInk.length; at += 1) {
    winding = (at % width === 0 ? 0 : winding) + (turns[at] as number);
    if (winding !== 0) isInk[at] = 1;
  }
  return isInk;
};

/**
 * An outline is printed in thousandths of a unit, so where two of them cancel out, a line that thin may be left. It fills
 * nothing anybody can see, and a point can only lie on it by chance: the point beside it does not.
 */
const filledForSure = (contours: Contours, grid: Grid): Uint8Array => {
  const [ink, beside] = [filled(contours, grid), filled(contours, grid, 0.25)];
  return ink.map((value, at) => value & (beside[at] as number));
};

const SIZE = 800;

/** The parts from the farthest to the nearest, each with its path. */
type Paths = ReadonlyMap<string, string>;

const pathsOf = (pose: PoseSpec, camera: CameraInput, skeleton: Skeleton, figure: { occlusionGap?: number } = {}): Paths => {
  const options = { style: 'silhouette', camera, skeleton, width: SIZE, height: SIZE, styleOverride: { figure } } as const;
  const svg = renderSvg({ ...pose, props: [], annotations: [] }, options);
  return new Map([...svg.matchAll(/<path data-(?:bone|part)="(\w+)"[^>]* d="([^"]*)"/g)].map(([, part = '', d = '']) => [part, d]));
};

/** Reads a path in points of the grid, each only once. On the grid the gap of the style is `GAP` wide. */
const readerFor = (pose: PoseSpec, camera: CameraInput, skeleton: Skeleton): ((d: string) => Contours) => {
  const options = { style: 'silhouette', camera, skeleton, width: SIZE, height: SIZE } as const;
  const bare = { ...pose, props: [], annotations: [] };
  const [[ax, ay, az], [bx, by, bz]] = [0, 1].map((x) => unproject({ x, y: 0, depth: 0 }, bare, options)) as [Vec3, Vec3];
  const scale = (GAP / 0.01) * Math.hypot(bx - ax, by - ay, bz - az);
  const known = new Map<string, Contours>([['', []]]);
  return (d) => {
    const contours = known.get(d) ?? pathContours(d).map((points) => points.map(([x, y]): Point => [x * scale, y * scale]));
    known.set(d, contours);
    return contours;
  };
};

/** The steps to every point of the grid within a distance, the nearest first. */
const stepsWithin = (radius: number, width: number): number[] => {
  const reach = Math.ceil(radius);
  const all = Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach);
  return all.flatMap((y) => all.map((x) => ({ far: Math.hypot(x, y), step: y * width + x })))
    .filter(({ far }) => far <= radius).sort((a, b) => a.far - b.far).map(({ step }) => step);
};

const isNear = (marked: Uint8Array, at: number, steps: readonly number[]): boolean => {
  for (const step of steps) if (marked[at + step] === 1) return true;
  return false;
};

const pointsOf = (grid: Uint8Array, wanted: (at: number) => boolean): number[] => {
  const points: number[] = [];
  for (let at = 0; at < grid.length; at += 1) if (grid[at] === 1 && wanted(at)) points.push(at);
  return points;
};

const marked = (points: readonly number[], size: number): Uint8Array => {
  const grid = new Uint8Array(size);
  for (const at of points) grid[at] = 1;
  return grid;
};

/** How many points are drawn of strips too narrow to be read: they are farther than that from all that is clear of a gap. */
const thinIn = (left: Uint8Array, gone: readonly number[], width: number): number => {
  const [clear, reach] = [stepsWithin(NARROWEST - GRID, width), stepsWithin(NARROWEST + GRID, width)];
  const isGone = marked(gone, left.length);
  const isAtGap = new Uint8Array(left.length);
  for (const at of gone) for (const step of clear) isAtGap[at + step] = 1;
  const isClear = left.map((ink, at) => ink & (1 - (isAtGap[at] as number)));
  return pointsOf(left, (at) => isAtGap[at] === 1 && isGone[at] === 0 && !isNear(isClear, at, reach)).length;
};

/** For each part with a gap: where a strip too narrow to be read is drawn, and where something is gone that is wide enough. */
const faultsOf = (pose: PoseSpec, camera: CameraInput): string[] => {
  const skeleton = solvePose(pose);
  const [drawn, whole] = [pathsOf(pose, camera, skeleton), pathsOf(pose, camera, skeleton, { occlusionGap: 0 })];
  const read = readerFor(pose, camera, skeleton);
  const order = [...whole.keys()];
  return order.flatMap((part, i) => {
    if (drawn.get(part) === whole.get(part)) return [];
    const contours = read(whole.get(part) as string);
    const grid = boxOf(contours);
    const [all, left] = [filledForSure(contours, grid), filledForSure(read(drawn.get(part) as string), grid)];
    if (all.every((ink, at) => ink === left[at])) return [];
    // Along its own edge a shape of corners and a smooth one differ by a point.
    const around = stepsWithin(GRID, grid.width);
    const gone = pointsOf(all, (at) => left[at] === 0 && around.every((step) => all[at + step] === 1));
    const thin = thinIn(left, gone, grid.width);
    const fronts = filledTogether(order.slice(i + 1).map((id) => read(whole.get(id) as string)), grid);
    const beside = stepsWithin(GAP + NARROWEST + GRID, grid.width);
    const missing = gone.filter((at) => !isNear(fronts, at, beside)).length;
    const where = `${pose.id} ${part} from ${JSON.stringify(camera)}`;
    return [...(thin > 0 ? [`${where}: ${thin} thin`] : []), ...(missing > 0 ? [`${where}: ${missing} missing`] : [])];
  });
};

/** All that is covered by one of these parts. */
const filledTogether = (parts: readonly Contours[], grid: Grid): Uint8Array => {
  const together = new Uint8Array(grid.width * grid.height);
  for (const part of parts) {
    const ink = filled(part, grid);
    for (let at = 0; at < ink.length; at += 1) if (ink[at] === 1) together[at] = 1;
  }
  return together;
};

const numbersIn = (d: string): number[] => (d.match(/-?[\d.]+/g) ?? []).map(Number);

/** The same corners, up to a hundredth of a unit. Most parts pass here, and only the others are laid on the grid. */
const areAlike = (a: string, b: string): boolean => {
  const [own, other] = [numbersIn(a), numbersIn(b)];
  return own.length === other.length && own.every((value, i) => Math.abs(value - (other[i] as number)) < 0.01);
};

/** Points of the grid on an edge that moves by nothing anybody can see. The smallest piece that is drawn has more. */
const ON_AN_EDGE = NARROWEST ** 2 / 4;

/** The parts of which a piece comes or goes when every joint moves by a millionth of the body height. */
const jumpsOf = (pose: PoseSpec, camera: CameraInput): string[] => {
  const skeleton = solvePose(pose);
  const [still, moved] = [pathsOf(pose, camera, skeleton), pathsOf(pose, camera, nudged(skeleton))];
  const changed = [...still].filter(([part, d]) => !areAlike(d, moved.get(part) as string));
  if (changed.length === 0) return [];
  const read = readerFor(pose, camera, skeleton);
  return changed.flatMap(([part, d]) => {
    const [before, after] = [read(d), read(moved.get(part) as string)];
    const grid = boxOf([...before, ...after]);
    const now = filledForSure(after, grid);
    const count = filledForSure(before, grid).reduce((sum, ink, at) => sum + Math.abs(ink - (now[at] as number)), 0);
    return count > ON_AN_EDGE ? [`${pose.id} ${part} from ${JSON.stringify(camera)}: ${count}`] : [];
  });
};

const poses = [...bundledLibrary().poses.values()];
/** Those of the goldens. The own camera of a pose counts only where it is none of the named ones. */
const NAMED: readonly CameraInput[] = ['front', 'side', 'back', 'top'];
const VIEWS = [
  ['its own camera', poses.filter(({ camera }) => !NAMED.includes(camera)).map((pose) => [pose, pose.camera] as const)] as const,
  ...NAMED.map((camera) => [JSON.stringify(camera), poses.map((pose) => [pose, camera] as const)] as const),
];

/** What is wrong in these views, one after the other with a pause between them. */
const lookedThrough = async (views: (typeof VIEWS)[number][1], look: typeof faultsOf): Promise<string[]> => {
  const found: string[] = [];
  for (const [pose, camera] of views) {
    found.push(...look(pose, camera));
    await breathe();
  }
  return found;
};

describe('what is left of a part behind another one', () => {
  test.each(VIEWS)('is wide enough to be read, and nothing that wide is missing, seen from %s', async (_, views) => {
    expect(await lookedThrough(views, faultsOf)).toEqual([]);
  });

  // Legs and hands that are equally far away are what a nudge can swap, and these cameras show enough of them.
  test('does not change with a millionth of the body height, seen from the camera of the pose', async () => {
    expect(await lookedThrough(poses.map((pose) => [pose, pose.camera] as const), jumpsOf)).toEqual([]);
  });
});
