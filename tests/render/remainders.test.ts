/**
 * What a filled body shows of a part behind another one: pieces of a body and no crumbs. It is measured in the paths as they
 * are printed, on a grid of points: the shape with its gaps against the same shape without any.
 */
import { describe, expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import {
  type CameraInput, type PoseSpec, renderSvg, type Skeleton, solvePose, STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { nudged } from './nudged.js';
import { pathContours, type Point } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';

/** Every asana from every side: a busy computer needs longer than for other tests. */
vi.setConfig({ testTimeout: 180_000 });

/** In points of the grid. The gap of the style and what is too narrow beside it (`NARROWEST` in the engine) follow from it. */
const GAP = 4;
const NARROWEST = 0.5 * GAP;
const STATURE = GAP / STYLES.solid.figure.occlusionGap;
/** In points of the grid: less than half a hand may be gone of a part that looks out somewhere, and no piece that stands alone is smaller than two fingers. */
const SCRAP = 0.0015 * STATURE ** 2;
const SMALLEST = 0.00012 * STATURE ** 2;
/** An edge falls between two points of the grid, and so does the edge it is measured from. */
const GRID = 1.5;
/** Both edges of a gap do so, each by up to a point. */
const BOTH_EDGES = 2.1;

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

/** An edge that runs between the points of the grid now and then leaves one on the wrong side. */
const A_POINT_OR_TWO = 2;

const SIZE = 800;

/** The parts from the farthest to the nearest, each with its path. */
type Paths = ReadonlyMap<string, string>;

const isCap = (part: string): boolean => part.endsWith('Cap');

/** The beginning of a left arm or leg has the tone of the trunk and is drawn as a piece of its own. It is a piece of the limb all the same. */
const withTheirCaps = (drawn: readonly (readonly [part: string, d: string])[]): Paths => {
  const all = new Map(drawn);
  return new Map(drawn.map(([part, d]) => [part, d + (all.get(`${part}Cap`) ?? '')]));
};

const pathsOf = (pose: PoseSpec, camera: CameraInput, skeleton: Skeleton, figure: { occlusionGap?: number } = {}): Paths => {
  const options = { style: 'solid', camera, skeleton, width: SIZE, height: SIZE, styleOverride: { figure } } as const;
  const svg = renderSvg({ ...pose, props: [], annotations: [] }, options);
  return withTheirCaps([...svg.matchAll(/<path data-(?:bone|part)="(\w+)"[^>]* d="([^"]*)"/g)].map(([, part = '', d = '']) => [part, d]));
};

/** Reads a path in points of the grid, each only once. On the grid the gap of the style is `GAP` wide. */
const readerFor = (pose: PoseSpec, camera: CameraInput, skeleton: Skeleton): ((d: string) => Contours) => {
  const options = { style: 'solid', camera, skeleton, width: SIZE, height: SIZE } as const;
  const bare = { ...pose, props: [], annotations: [] };
  const scale = STATURE / unitsPerStature(bare, options, skeleton);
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

/** The islands of a grid: points that touch, each as the places they have. */
const islandsOf = (grid: Uint8Array, width: number): number[][] => {
  const rest = Uint8Array.from(grid);
  return pointsOf(grid, () => true).flatMap((start) => {
    if (rest[start] === 0) return [];
    rest[start] = 0;
    const island = [start];
    for (const at of island) for (const step of [-1, 1, -width, width]) {
      if (rest[at + step] !== 1) continue;
      rest[at + step] = 0;
      island.push(at + step);
    }
    return [island];
  });
};

/** The points that are drawn of strips too narrow to be read: they are farther than that from all that is clear of a gap. */
const thinIn = (left: Uint8Array, gone: readonly number[], width: number, narrowest: number): number[] => {
  const [clear, reach] = [stepsWithin(narrowest - GRID, width), stepsWithin(narrowest + GRID, width)];
  const isGone = marked(gone, left.length);
  const isAtGap = new Uint8Array(left.length);
  for (const at of gone) for (const step of clear) isAtGap[at + step] = 1;
  const isClear = left.map((ink, at) => ink & (1 - (isAtGap[at] as number)));
  return pointsOf(left, (at) => isAtGap[at] === 1 && isGone[at] === 0 && !isNear(isClear, at, reach));
};

const CHAINS = ['L', 'R'].flatMap((side) => [['upperArm', 'forearm', 'hand'], ['thigh', 'shin', 'foot']].map((chain) => ['torso', ...chain.map((part) => part + side)]));

/** Whether one of two parts grows out of the other one. */
const isFamily = (a: string, b: string): boolean => CHAINS.some((chain) => chain.includes(a) && chain.includes(b) && Math.abs(chain.indexOf(a) - chain.indexOf(b)) === 1);

/** Two parts of one tone have a gap between them. The left limbs are grey, so beside all the rest they need none. */
const areAlikeInTone = (a: string, b: string): boolean => a.endsWith('L') === b.endsWith('L');

/** What may leave a gap in a part. A limb with a cap has both tones, and the right limbs and the trunk leave one in the cap. */
const leavesAGap = (front: string, behind: string): boolean => areAlikeInTone(front, behind) || ['upperArmL', 'thighL'].includes(behind);

/** Parts that lie over each other in a ring have no order, so any of them may be in front of another one: seen from these cameras. */
const RINGS: readonly string[] = [
  'pindasana "back"', 'yoga-mudra "front"', 'garbha-pindasana "top"', 'bhujapidasana "top"',
  // A hand over the trunk, the trunk over a thigh, and the thigh over the hand. This tells nothing about the white notch under the left arm, which is a fault (E13-18).
  'salabhasana-a "front"',
  // A folded leg whose shin lies over its thigh, with a hand or a foot between the two.
  'pindasana {"azimuth":-140,"elevation":20,"roll":0}', 'bharadvajasana-ii {"azimuth":-20,"elevation":20,"roll":0}', 'karandavasana "top"',
  'baddha-konasana-b "front"', 'utpluthih "front"', 'marichyasana-a "top"', 'marichyasana-b "top"',
];

/** The head has the neck in it, and the back of the head is a tone on the head. */
const HEAD = ['head', 'occiput'];

/** What is asked about one part that others run in front of. */
interface Looked {
  readonly grid: Grid;
  /** All of it, and what is drawn. */
  readonly all: Uint8Array;
  readonly left: Uint8Array;
  /** The ink of these parts. */
  readonly inkOf: (parts: readonly string[], paths: Paths) => Uint8Array;
  readonly part: string;
  /** The parts in front of it of which something is drawn. */
  readonly fronts: readonly string[];
  readonly drawn: Paths;
  readonly whole: Paths;
}

/** Points of it nearer to a part in front than the gap, where the two do not meet in a joint. At the trunk, with which both are one, a gap comes to its end. */
const tightIn = ({ grid, left, inkOf, part, fronts, drawn }: Looked): number => {
  const trunk = inkOf(part === 'torso' ? [] : ['torso', `${part}Cap`], drawn);
  const others = inkOf(fronts.filter((id) => !isFamily(id, part) && areAlikeInTone(id, part) && !HEAD.includes(id)), drawn);
  const within = stepsWithin(GAP - BOTH_EDGES, grid.width);
  const atTrunk = stepsWithin(GAP + GRID, grid.width);
  // A grey arm goes right up to the black beginning of its neighbour.
  const cap = inkOf([`${part}Cap`], drawn);
  return pointsOf(left, (at) => cap[at] === 0 && isNear(others, at, within) && !isNear(trunk, at, atTrunk)).length;
};

/** Pieces of it that are too small to be read and touch nothing of the part they grow out of or that grows out of them. */
const scrapsIn = ({ grid, left, inkOf, part, drawn }: Looked): number => {
  const family = inkOf([...drawn.keys()].filter((id) => isFamily(id, part)), drawn);
  const beside = stepsWithin(GRID, grid.width);
  return islandsOf(left, grid.width).filter((island) => island.length > A_POINT_OR_TWO && island.length < SMALLEST && !island.some((at) => isNear(family, at, beside))).length;
};

/** Points that are gone although no part in front comes near them, and points of strips too narrow to be read. */
const goneAndThin = ({ grid, all, left, inkOf, part, fronts, whole, drawn }: Looked): readonly [gone: number, thin: number] => {
  // Along its own edge a shape of corners and a smooth one differ by a point.
  const around = stepsWithin(GRID, grid.width);
  const gone = pointsOf(all, (at) => left[at] === 0 && around.every((step) => all[at + step] === 1));
  const [alike, other] = [true, false].map((isAlike) => inkOf(fronts.filter((id) => leavesAGap(id, part) === isAlike), whole)) as [Uint8Array, Uint8Array];
  const [beside, close] = [stepsWithin(GAP + NARROWEST + GRID, grid.width), stepsWithin(NARROWEST + GRID, grid.width)];
  // The beginning of a limb is not drawn a second time where the trunk has the ink.
  const trunk = inkOf(isFamily(part, 'torso') ? ['torso'] : [], drawn);
  const missing = gone.filter((at) => trunk[at] === 0 && !isNear(alike, at, beside) && !isNear(other, at, close)).length;
  // The neck goes on into the head, past the gap that the head leaves beside it.
  const besideHead = stepsWithin(GAP + NARROWEST, grid.width);
  const head = inkOf(part === 'torso' ? ['head'] : [], whole);
  const thin = marked(thinIn(left, gone, grid.width, NARROWEST).filter((at) => !isNear(head, at, besideHead)), left.length);
  // Where a trunk looks out beside its own arm by a hair the two are one, with no gap between them.
  const limbs = inkOf(part === 'torso' ? fronts.filter((id) => isFamily(id, part)) : [], drawn);
  const touching = stepsWithin(GRID, grid.width);
  return [missing, islandsOf(thin, grid.width).filter((strip) => !strip.some((at) => isNear(limbs, at, touching))).flat().length];
};

/** For each part with a gap: strips and scraps that are drawn, what is gone that is large enough, and a gap that is too narrow. */
const faultsOf = (pose: PoseSpec, camera: CameraInput): string[] => {
  const skeleton = solvePose(pose);
  const [drawn, whole] = [pathsOf(pose, camera, skeleton), pathsOf(pose, camera, skeleton, { occlusionGap: 0 })];
  const read = readerFor(pose, camera, skeleton);
  const order = [...whole.keys()].filter((part) => !isCap(part));
  const isRing = RINGS.includes(`${pose.id} ${JSON.stringify(camera)}`);
  return order.flatMap((part, i) => {
    if (drawn.get(part) === whole.get(part)) return [];
    const contours = read(whole.get(part) as string);
    const grid = boxOf(contours);
    const [all, left] = [filledForSure(contours, grid), filledForSure(read(drawn.get(part) ?? ''), grid)];
    if (all.every((ink, at) => ink === left[at])) return [];
    const inkOf = (parts: readonly string[], paths: Paths): Uint8Array => filledTogether(parts.map((id) => read(paths.get(id) ?? '')), grid);
    const looked: Looked = { grid, all, left, inkOf, part, fronts: (isRing ? order.filter((id) => id !== part) : order.slice(i + 1)).filter((id) => drawn.get(id) !== ''), drawn, whole };
    const [missing, thin] = goneAndThin(looked);
    const faults = { thin, missing: missing > SCRAP ? missing : 0, tight: isRing && HEAD.includes(part) ? 0 : tightIn(looked), scraps: scrapsIn(looked) };
    return Object.entries(faults).filter(([name, count]) => count > (name === 'scraps' ? 0 : A_POINT_OR_TWO)).map(([name, count]) => `${pose.id} ${part} from ${JSON.stringify(camera)}: ${count} ${name}`);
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
const ON_AN_EDGE = SMALLEST / 2;

/** The parts of which a piece comes or goes when every joint moves by a millionth of the body height. */
const jumpsOf = (pose: PoseSpec, camera: CameraInput): string[] => {
  const skeleton = solvePose(pose);
  const [still, moved] = [pathsOf(pose, camera, skeleton), pathsOf(pose, camera, nudged(skeleton))];
  const changed = [...still].filter(([part, d]) => !areAlike(d, moved.get(part) ?? ''));
  if (changed.length === 0) return [];
  const read = readerFor(pose, camera, skeleton);
  return changed.flatMap(([part, d]) => {
    const [before, after] = [read(d), read(moved.get(part) ?? '')];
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

/** Looked at, and right: the hand in the crease of the hip, and a thigh, a shin and an arm in one knot. The gap becomes narrow where a third part ends it. The shade is a narrow moon, and its tip is one point wide. */
const KNOWN: readonly string[] = [
  'sucirandhrasana forearmR from "front": 12 tight', 'astavakrasana upperArmR from "side": 58 tight',
  'paschimottanasana-d torso from "front": 27 tight', 'garbha-pindasana upperArmL from "top": 94 tight',
  'virabhadrasana-a occiput from "front": 1 scraps', 'parivrtta-janu-sirsasana occiput from "top": 1 scraps',
];

describe('what is left of a part behind another one', () => {
  test.each(VIEWS)('is wide enough to be read, and nothing that wide is missing, seen from %s', async (_, views) => {
    expect((await lookedThrough(views, faultsOf)).filter((fault) => !KNOWN.includes(fault))).toEqual([]);
  });

  // Legs and hands that are equally far away are what a nudge can swap, and these cameras show enough of them.
  test('does not change with a millionth of the body height, seen from the camera of the pose', async () => {
    expect(await lookedThrough(poses.map((pose) => [pose, pose.camera] as const), jumpsOf)).toEqual([]);
  });
});
