/**
 * The golden skeletons: where every landmark of every yoga pose sits, as
 * authored and mirrored, so a change of the solver shows apart from a change
 * of the drawing.
 *
 * The file must be the same on every machine, but Math.sin and its relatives
 * may differ in the last bit between Node versions and processors. A coordinate
 * near a rounding edge (0.1234565) would then round up here and down there. So
 * text is never compared with text:
 *
 *  - the comparison measures the distance between the stored, rounded landmark
 *    and the solved, unrounded one. Rounding moves a landmark by at most
 *    0.87e-6, so TOLERANCE leaves 0.13e-6 for last bits. Shaking the last
 *    bit of every sine and cosine moved no coordinate by more than 3e-15;
 *  - an update keeps the stored digits of every landmark within TOLERANCE, so
 *    running it on another machine rewrites nothing;
 *  - JSON writes negative zero as 0.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { DEFAULT_RIG } from '../src/core/rig.js';
import { solveSkeleton } from '../src/core/skeleton.js';
import { dist3, type Vec3 } from '../src/core/vec3.js';
import { mirrorPose, resolveFigure, type PoseSpec } from '../src/model/index.js';

const SKELETONS_FILE = new URL('../tests/golden/skeletons.json', import.meta.url);

const DECIMALS = 6;

/** In body heights, like every coordinate: 1e-6 is under 0.002 mm on a real body. */
const TOLERANCE = 1e-6;

/** A solver change moves all poses at once; the farthest few say what happened. */
const LISTED_CHANGES = 20;

type Landmarks = Readonly<Record<string, Vec3>>;

/** Landmarks by skeleton key: `<pose id>/authored` and `<pose id>/mirrored`. */
export type Skeletons = Readonly<Record<string, Landmarks>>;

export interface SkeletonChange {
  readonly key: string;
  readonly text: string;
  /** How far the farthest landmark moved; infinite when one side is missing. */
  readonly distance: number;
}

const compareKeys = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const sortedEntries = <V>(record: Readonly<Record<string, V>>): [string, V][] =>
  Object.entries(record).sort(([a], [b]) => compareKeys(a, b));

/** The kinematic solve only: physics settling may differ between machines. */
const landmarksOf = (key: string, pose: PoseSpec): Landmarks => {
  const { landmarks } = solveSkeleton(resolveFigure(pose.figure), DEFAULT_RIG);
  for (const [id, point] of Object.entries(landmarks)) {
    if (!point.every(Number.isFinite)) throw new Error(`${key}: landmark ${id} is not finite: ${point.join(', ')}`);
  }
  return landmarks;
};

/** Every pose as authored and mirrored, unrounded. */
export const solveSkeletons = (poses: readonly PoseSpec[]): Skeletons =>
  Object.fromEntries(
    poses
      .flatMap((pose): [string, PoseSpec][] => [
        [`${pose.id}/authored`, pose],
        [`${pose.id}/mirrored`, mirrorPose(pose)],
      ])
      .map(([key, pose]) => [key, landmarksOf(key, pose)]),
  );

const isSamePlace = (stored: Vec3, solved: Vec3): boolean => dist3(stored, solved) <= TOLERANCE;

const missingFrom = (record: Landmarks, other: Landmarks): string[] =>
  Object.keys(other).filter((id) => record[id] === undefined);

interface Move {
  readonly id: string;
  readonly distance: number;
}

const movesOf = (stored: Landmarks, solved: Landmarks): Move[] =>
  Object.entries(solved)
    .flatMap(([id, point]) => {
      const before = stored[id];
      return before === undefined || isSamePlace(before, point) ? [] : [{ id, distance: dist3(before, point) }];
    })
    .sort((a, b) => b.distance - a.distance);

const describeMoves = (moved: number, total: number, farthest: Move): string =>
  `${moved} of ${total} landmarks moved, farthest ${farthest.id} by ${farthest.distance.toFixed(DECIMALS)}`;

const changeOf = (key: string, stored: Landmarks | undefined, solved: Landmarks | undefined): SkeletonChange[] => {
  if (stored === undefined) return [{ key, text: 'not in the stored file', distance: Infinity }];
  if (solved === undefined) return [{ key, text: 'stored, but the pose is gone', distance: Infinity }];
  const missing = [
    ...missingFrom(solved, stored).map((id) => `landmark ${id} is gone`),
    ...missingFrom(stored, solved).map((id) => `landmark ${id} is not in the stored file`),
  ];
  const moves = movesOf(stored, solved);
  const [farthest] = moves;
  if (farthest === undefined && missing.length === 0) return [];
  const moved = farthest === undefined ? [] : [describeMoves(moves.length, Object.keys(solved).length, farthest)];
  const distance = missing.length > 0 || farthest === undefined ? Infinity : farthest.distance;
  return [{ key, text: [...missing, ...moved].join(', '), distance }];
};

/** Every skeleton that differs, farthest move first. */
export const changesOf = (stored: Skeletons, solved: Skeletons): SkeletonChange[] =>
  [...new Set([...Object.keys(stored), ...Object.keys(solved)])]
    .flatMap((key) => changeOf(key, stored[key], solved[key]))
    .sort((a, b) => (a.distance === b.distance ? compareKeys(a.key, b.key) : b.distance - a.distance));

export const describeChanges = (changes: readonly SkeletonChange[]): string => {
  const hidden = changes.length - LISTED_CHANGES;
  return [
    `${changes.length} golden skeletons changed (distances in body heights)`,
    ...changes.slice(0, LISTED_CHANGES).map(({ key, text }) => `  ${key}: ${text}`),
    ...(hidden > 0 ? [`  and ${hidden} more`] : []),
  ].join('\n');
};

const round = (value: number): number => Number(value.toFixed(DECIMALS));

const rounded = ([x, y, z]: Vec3): Vec3 => [round(x), round(y), round(z)];

/** What to store for `solved`: new digits only for the landmarks that really moved. */
export const mergeSkeletons = (stored: Skeletons, solved: Skeletons): Skeletons => {
  const digitsOf = (key: string, id: string, point: Vec3): Vec3 => {
    const before = stored[key]?.[id];
    return before !== undefined && isSamePlace(before, point) ? before : rounded(point);
  };
  return Object.fromEntries(
    Object.entries(solved).map(([key, landmarks]) => [
      key,
      Object.fromEntries(Object.entries(landmarks).map(([id, point]) => [id, digitsOf(key, id, point)])),
    ]),
  );
};

/** One line per landmark, so a git diff reads as a list of moved landmarks. */
export const formatSkeletons = (skeletons: Skeletons): string => {
  const blocks = sortedEntries(skeletons).map(([key, landmarks]) => {
    const lines = sortedEntries(landmarks).map(([id, point]) => `  ${JSON.stringify(id)}: ${JSON.stringify(point)}`);
    return ` ${JSON.stringify(key)}: {\n${lines.join(',\n')}\n }`;
  });
  return `{\n${blocks.join(',\n')}\n}\n`;
};

export const readSkeletons = async (): Promise<Skeletons> =>
  JSON.parse(await readFile(SKELETONS_FILE, 'utf8')) as Skeletons;

export const writeSkeletons = (skeletons: Skeletons): Promise<void> =>
  writeFile(SKELETONS_FILE, formatSkeletons(skeletons));
