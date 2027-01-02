/**
 * A filled body and an outlined one say the same about what is in front. It is read from the printed pictures: where two
 * parts of a filled body overlap, the one in front has the ink, and in an outline the line of the one in front runs on
 * across the other one.
 */
import { describe, expect, test } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type CameraInput, type PoseSpec, renderSvg, type Skeleton, solvePose, STYLES } from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { once } from './once.js';
import { nearbyIn, type Point } from './path-points.js';
import { unitsPerStature } from './picture-scale.js';
import { type Contours, isFilled, type Paths, pathsIn, sharedPlaces } from './shapes.js';

interface Pictures {
  readonly whole: Paths;
  readonly filled: Paths;
  readonly lines: Paths;
  readonly unit: number;
}

/** All in the frame of the outline, so that a place in one of them is the same place in the others. In one tone, so that every part keeps clear of what is in front. */
const picturesOf = (pose: PoseSpec, camera: CameraInput, skeleton: Skeleton): Pictures => {
  const bare = { ...pose, props: [], annotations: [] };
  const options = { style: 'outline', camera, skeleton } as const;
  const solid = (occlusionGap: number): Paths =>
    pathsIn(renderSvg(bare, { ...options, styleOverride: { figure: { body: 'solid', occlusionGap, strokeLeft: STYLES.solid.figure.stroke } } }));
  const filled = solid(STYLES.solid.figure.occlusionGap);
  return { whole: solid(0), filled, lines: pathsIn(renderSvg(bare, options)), unit: unitsPerStature(bare, options, skeleton) };
};

/** In statures. Nearer to the edge than this a line may still end, and the pen has a width. */
const DEEP = 0.016;
/** In statures: the places that are asked about lie this far from each other. */
const STEP = 0.008;

/** The points along these lines, no farther from each other than a step. */
const pointsAlong = (lines: Contours, step: number): Point[] =>
  lines.flatMap(({ points }) => points.flatMap((to, i) => {
    const from = points[i - 1] ?? to;
    const count = Math.max(Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step), 1);
    return Array.from({ length: count }, (_, k): Point => [from[0] + ((to[0] - from[0]) * (k + 1)) / count, from[1] + ((to[1] - from[1]) * (k + 1)) / count]);
  }));

/** Finds the edge of a shape near a place. The edges of its pieces that run inside it are none. A shape is compared with many others, and has one edge. */
const edgeOf = once((shape: Contours, unit: number): ((at: Point) => Point[]) => {
  const edge = shape.flatMap((piece) => {
    const others = shape.filter((other) => other !== piece);
    return pointsAlong([piece], STEP * unit).filter((place) => !isFilled(others, place));
  });
  return nearbyIn(edge, (place) => place, DEEP * unit);
});

/** How many of these points lie deep in a shape, not near to its edge. */
const deepIn = (points: readonly Point[], shape: Contours, unit: number): number => {
  const inside = points.filter((place) => isFilled(shape, place));
  if (inside.length === 0) return 0;
  const edgeNear = edgeOf(shape, unit);
  return inside.filter((place) => edgeNear(place).length === 0).length;
};

/** Fewer places than this tell nothing: an end of a line, or an edge that only just overlaps. */
const LEAST = 5;

/**
 * Which pairs a filled body shows the other way round. It has to say so twice, by what goes down later and by whose ink it is: three parts that
 * lie over each other in a ring have no order, and where a scrap of the one in front is left out the one behind has the ink.
 */
const disagreements = ({ whole, filled, lines, unit }: Pictures): string[] => {
  const parts = [...whole.keys()].filter((part) => part !== 'occiput' && lines.has(part) && filled.get(part)?.length !== 0);
  return parts.flatMap((behind, i) => parts.slice(i + 1).flatMap((front) => {
    const [under, over] = [whole.get(behind) as Contours, whole.get(front) as Contours];
    const places = sharedPlaces(under, over, STEP * unit);
    if (places.length < LEAST) return [];
    const inkOf = (part: string): number => places.filter((place) => isFilled(filled.get(part) ?? [], place)).length;
    const lineOf = (part: string, other: Contours): number => deepIn(pointsAlong(lines.get(part) as Contours, STEP * unit), other, unit);
    if (inkOf(front) - inkOf(behind) < LEAST) return [];
    // The back of the head has a line of its own, so that there are lines of a head says nothing.
    const own = front === 'head' ? 0 : lineOf(front, under);
    return behind !== 'head' && lineOf(behind, over) - own >= LEAST ? [`${front} over ${behind}`] : [];
  }));
};

/**
 * Where the outline says something else than its own precedence. At the hip a thigh and the trunk are one body, and there the skin decides. In
 * others the two parts touch and are equally deep, up to 0.002 of the height. The trunk does not lie in quite the same place in every style, and that
 * hair decides. In marichyasana-b it is the shin that leans on the side of the trunk,
 * in dwi-pada-sirsasana-b the upper arm that is pressed against it by the thigh.
 */
const KNOWN: readonly string[] = [
  'urdhva-prasarita-padasana: thighR over torso', 'janu-sirsasana-c: torso over shinR', 'janu-sirsasana-c: torso over footR',
  'baddha-padmasana: forearmL over torso', 'marichyasana-b: shinR over torso', 'dwi-pada-sirsasana-b: upperArmR over torso',
];

const poses = [...bundledLibrary().poses.values()];
const NAMED: readonly CameraInput[] = ['front', 'back', 'left', 'right', 'three-quarter', 'top'];
const VIEWS = [
  ['its own camera', poses.map((pose) => [pose, pose.camera] as const)] as const,
  ...NAMED.map((camera) => [`${JSON.stringify(camera)}`, poses.map((pose) => [pose, camera] as const)] as const),
];

describe('what is in front in a filled body is in front in an outlined one', () => {
  test.each(VIEWS)('in every bundled pose, seen from %s', async (_, views) => {
    const found: string[] = [];
    for (const [pose, camera] of views) {
      found.push(...disagreements(picturesOf(pose, camera, solvePose(pose))).map((pair) => `${pose.id}: ${pair}`).filter((fault) => !KNOWN.includes(fault)));
      await breathe();
    }
    expect(found).toEqual([]);
    // Every pose drawn twice takes ten seconds, and many times that while all other tests run beside it.
  }, 900_000);

  test('the hands and the left forearm of gomukhasana are behind the back', () => {
    const pose = bundledLibrary().poses.get('gomukhasana') as PoseSpec;
    const { whole, filled } = picturesOf(pose, pose.camera, solvePose(pose));
    const back = whole.get('torso') as Contours;
    for (const part of ['forearmL', 'handL', 'handR']) {
      const over = (filled.get(part) as Contours).flatMap(({ points }) => points).filter((place) => isFilled(back, place));
      expect(over, part).toEqual([]);
    }
  });
});
