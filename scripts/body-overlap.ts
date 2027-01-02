/**
 * How deep the parts of a figure go into each other. The joint ranges say what one joint can do; they do not notice an
 * arm that goes through a leg. Flesh gives way, so a little is right: `tests/library/overlaps.test.ts` has the limits.
 */
import { bodyPieces, type BoneId, type Ellipsoid, type Skeleton, touchPoint, type Vec3 } from '@franzenzenhofer/asanakit-engine';

/** Everything between its ellipsoids, as in the engine's `BodyPiece`. */
type Solid = readonly Ellipsoid[];

export interface Overlap {
  readonly parts: readonly [BoneId, BoneId];
  /** The shortest move that takes the two apart, in fractions of stature. */
  readonly depth: number;
}

const DIRECTIONS = 150;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Evenly spread over all directions, each turned from the last by the golden angle: https://en.wikipedia.org/wiki/Golden_angle */
const AROUND: readonly Vec3[] = Array.from({ length: DIRECTIONS }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / DIRECTIONS;
  const across = Math.sqrt(1 - y * y);
  return [across * Math.cos(i * GOLDEN_ANGLE), y, across * Math.sin(i * GOLDEN_ANGLE)];
});

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const turned = (d: Vec3, axis: number, by: number): Vec3 => {
  const moved = d.map((value, i) => (i === axis ? value + by : value)) as unknown as Vec3;
  const length = Math.hypot(...moved);
  return [moved[0] / length, moved[1] / length, moved[2] / length];
};

/** How far `b` has to move in a direction until it has left `a`; negative when there is a gap. */
const moveApart = (a: Solid, b: Solid, d: Vec3): number =>
  dot(touchPoint(a, d), d) - dot(touchPoint(b, [-d[0], -d[1], -d[2]]), d);

const FIRST_STEP = 0.15;
const LAST_STEP = 0.0005;
const STARTS = 4;

/** From a direction to the best one near it. A search for a depth is over as soon as the two are apart, one for a gap is not. */
const shortestNear = (a: Solid, b: Solid, start: Vec3, enough: number): number => {
  let [best, depth] = [start, moveApart(a, b, start)];
  for (let step = FIRST_STEP; step > LAST_STEP && depth > enough; ) {
    const near = [0, 1, 2].flatMap((axis) => [turned(best, axis, step), turned(best, axis, -step)]);
    const better = near.map((d) => ({ d, depth: moveApart(a, b, d) })).sort((x, y) => x.depth - y.depth)[0];
    if (better !== undefined && better.depth < depth - 1e-7) [best, depth] = [better.d, better.depth];
    else step /= 2;
  }
  return depth;
};

/** The shortest move that takes two solids apart, 0 when they are. */
export const overlapDepth = (a: Solid, b: Solid): number => {
  const moves: { readonly d: Vec3; readonly depth: number }[] = [];
  for (const d of AROUND) {
    const depth = moveApart(a, b, d);
    if (depth <= 0) return 0;
    moves.push({ d, depth });
  }
  const starts = moves.sort((x, y) => x.depth - y.depth).slice(0, STARTS);
  return Math.max(0, Math.min(...starts.map(({ d }) => shortestNear(a, b, d, 0))));
};

/** The distance between the surfaces of two solids, 0 when they touch or are in each other. */
export const gapBetween = (a: Solid, b: Solid): number => {
  const [first] = AROUND.map((d) => ({ d, depth: moveApart(a, b, d) })).sort((x, y) => x.depth - y.depth);
  return first === undefined ? 0 : Math.max(0, -shortestNear(a, b, first.d, -Infinity));
};

const TRUNK: readonly BoneId[] = ['pelvis', 'spine', 'thorax', 'neck'];
/** The girdles lie inside the trunk. */
const INSIDE: readonly BoneId[] = ['clavicleL', 'clavicleR', 'hipL', 'hipR'];

const onSide = (side: 'L' | 'R'): readonly (readonly [BoneId, BoneId])[] => [
  ['thorax', `upperArm${side}`],
  [`upperArm${side}`, `forearm${side}`],
  [`forearm${side}`, `hand${side}`],
  ['pelvis', `thigh${side}`],
  [`thigh${side}`, `shin${side}`],
  [`shin${side}`, `foot${side}`],
];
/** Two parts that share a joint are always in each other there. */
const NEIGHBOURS = new Set(
  [['pelvis', 'spine'], ['spine', 'thorax'], ['thorax', 'neck'], ['neck', 'head'], ...onSide('L'), ...onSide('R')].map((pair) => [...pair].sort().join(' ')),
);

interface Part {
  readonly bone: BoneId;
  readonly solids: readonly Solid[];
}

/** The trunk comes in thin slices. A limb would leave one of them by its flat side, so here each bone of the trunk is one solid. */
const partsOf = (skeleton: Skeleton): Part[] => {
  const pieces = bodyPieces(skeleton).filter(({ bone }) => !INSIDE.includes(bone));
  return [...new Set(pieces.map(({ bone }) => bone))].map((bone) => {
    const solids = pieces.filter((piece) => piece.bone === bone).map(({ ellipsoids }) => ellipsoids);
    return { bone, solids: TRUNK.includes(bone) ? [solids.flat()] : solids };
  });
};

const between = (a: Part, b: Part): Overlap => ({
  parts: [a.bone, b.bone].sort() as [BoneId, BoneId],
  depth: Math.max(...a.solids.flatMap((one) => b.solids.map((other) => overlapDepth(one, other)))),
});

/** Below it two parts only touch. */
const TOUCH = 0.001;

/** All parts of a figure that are in each other and share no joint, the deepest first. */
export const overlapsOf = (skeleton: Skeleton): Overlap[] => {
  const parts = partsOf(skeleton);
  return parts
    .flatMap((a, i) => parts.slice(i + 1).map((b) => [a, b] as const))
    .filter(([a, b]) => !NEIGHBOURS.has([a.bone, b.bone].sort().join(' ')))
    .map(([a, b]) => between(a, b))
    .filter(({ depth }) => depth > TOUCH)
    .sort((x, y) => y.depth - x.depth);
};
