/**
 * How much of the skin of a muscle somebody at a camera can see: from the sheets of the 3D figure and the pieces of its body, and
 * from nothing that draws in two dimensions.
 */
import { type BodyPiece, bodyPieces, type CameraInput, type Ellipsoid, type MuscleSheet, resolveCamera, type Skeleton, type Vec3 } from '@franzenzenhofer/asanakit-engine';

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const long = Math.sqrt(dot(a, a));
  return [a[0] / long, a[1] / long, a[2] / long];
};

/** From the figure to a camera. Azimuth 0 is in front, and it grows toward the left of the figure. */
export const wayToCamera = (camera: CameraInput | undefined): Vec3 => {
  const { azimuth, elevation } = resolveCamera(camera);
  const [around, up] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180];
  return [Math.sin(around) * Math.cos(up), Math.sin(up), Math.cos(around) * Math.cos(up)];
};

/** A round of the body, with its three half axes, each divided by its length twice: a place is inside where the three products with it have a length below 1. */
interface Round {
  readonly bone: BodyPiece['bone'];
  readonly centre: Vec3;
  readonly axes: readonly [Vec3, Vec3, Vec3];
}

/** In statures: how wide the line round a limb is, with the paper beside it. */
const LINE = 0.011;

/** So many rounds stand for what lies between two of them. */
const BETWEEN = 6;

const axesOf = ({ orientation: [x, y, z, w], radii: { side, up, front } }: Ellipsoid, more: number): Round['axes'] => {
  const shorter = (axis: Vec3, radius: number): Vec3 => [axis[0] / (radius + more), axis[1] / (radius + more), axis[2] / (radius + more)];
  return [
    shorter([1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], side),
    shorter([2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], up),
    shorter([2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)], front),
  ];
};

const roundsOf = ({ bone, ellipsoids }: BodyPiece, more: number): Round[] =>
  ellipsoids.flatMap((a, i) => ellipsoids.slice(i + 1).flatMap((b) => Array.from({ length: BETWEEN + 1 }, (_, k): Round => {
    const mix = (from: number, to: number): number => from + ((to - from) * k) / BETWEEN;
    const centre: Vec3 = [mix(a.centre[0], b.centre[0]), mix(a.centre[1], b.centre[1]), mix(a.centre[2], b.centre[2])];
    const radii = { side: mix(a.radii.side, b.radii.side), up: mix(a.radii.up, b.radii.up), front: mix(a.radii.front, b.radii.front) };
    return { bone, centre, axes: axesOf({ centre, orientation: k * 2 < BETWEEN ? a.orientation : b.orientation, radii }, more) };
  })));

export const bodyRounds = (skeleton: Skeleton): Round[] => bodyPieces(skeleton).flatMap((piece) => roundsOf(piece, LINE * skeleton.scale));

/** How far along a way from a point the last of a round is, or null if the way misses it. */
const endOf = ({ centre, axes }: Round, point: Vec3, way: Vec3): number | null => {
  const from = sub(point, centre);
  const inRound = (v: Vec3): Vec3 => [dot(axes[0], v), dot(axes[1], v), dot(axes[2], v)];
  const [p, d] = [inRound(from), inRound(way)];
  const [a, b, c] = [dot(d, d), dot(p, d), dot(p, p) - 1];
  const root = b * b - a * c;
  return root < 0 ? null : (Math.sqrt(root) - b) / a;
};

/** In statures: a part that reaches less far over the skin than this does not hide it. It is the line of the limb itself, or the flesh round a joint. */
const FLESH = 0.03;

/** The share of a row of a sheet that has to be seen for the muscle to count as seen there. */
const ROW = 0.5;

/** Rows that are looked at along a sheet, and places that are looked at in each. */
const ROWS = 9;
const PLACES = 7;

export interface Open {
  /** The share of the length of a muscle along which somebody at a camera sees it. */
  readonly share: number;
  /** How long the longest open stretch looks from there, in statures. */
  readonly length: number;
}

/** How long a way in space looks from a camera. */
const lookedAt = (way: Vec3, toCamera: Vec3): number => Math.sqrt(Math.max(dot(way, way) - dot(way, toCamera) ** 2, 0));

export const openPart = ({ rows }: MuscleSheet, rounds: readonly Round[], toCamera: Vec3, scale: number): Open => {
  const isOpenAt = (i: number, j: number): boolean => {
    const [at, right, up] = [rows[i]?.[j], rows[i]?.[j + 1], rows[i + 1]?.[j]];
    if (at === undefined || right === undefined || up === undefined) return false;
    const faces = dot(unit(cross(sub(right, at), sub(up, at))), toCamera) > 0;
    return faces && !rounds.some((round) => (endOf(round, at, toCamera) ?? 0) > FLESH * scale);
  };
  const across = (rows[0]?.length ?? 1) - 1;
  const steps = Array.from({ length: ROWS }, (_, k) => Math.round((k * (rows.length - 2)) / (ROWS - 1)));
  const open = steps.map((i) => Array.from({ length: PLACES }, (_, k) => Math.round(((k + 1) * across) / (PLACES + 1)))
    .filter((j) => isOpenAt(i, j)).length >= ROW * PLACES);
  let [run, longest] = [0, 0];
  steps.slice(1).forEach((i, k) => {
    const [from, to] = [rows[steps[k] ?? 0]?.[across / 2], rows[i]?.[across / 2]];
    run = open[k] === true && open[k + 1] === true && from !== undefined && to !== undefined ? run + lookedAt(sub(to, from), toCamera) : 0;
    longest = Math.max(longest, run);
  });
  return { share: open.filter((is) => is).length / ROWS, length: longest / scale };
};
