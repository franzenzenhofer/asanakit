/**
 * On which side two limbs pass each other. A shin over the other thigh and a shin under it can look alike to every other check: nothing overlaps,
 * the weight is right and the ankle is near the same hip. But it is another asana. `tests/library/limb-order.json` has the facts, and a test holds
 * every figure to them.
 *
 *   npm run limb-order                    what does not fit the facts
 *   npm run limb-order -- kukkutasana ... every pair of limbs of these asanas that crosses, as it is written into the facts
 */
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type BoneId, type PoseSpec, type Skeleton, solvePose, type Vec3 } from '@franzenzenhofer/asanakit-engine';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Stand on the first limb of the pair, look towards its far end, with the second limb over your head: that one points to your left or to your right.
 * It stays the same when the whole figure turns, and when the two limbs are named the other way round. In the mirrored figure it is the other side.
 */
export type Side = 'left' | 'right';
export type Facts = Readonly<Record<string, Readonly<Record<string, Side>>>>;
interface Line {
  readonly start: Vec3;
  readonly end: Vec3;
}

/** Hands are left out: which hand of a clasp is in front changes nothing. */
const LIMBS: readonly BoneId[] = ['upperArmL', 'upperArmR', 'forearmL', 'forearmR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];

/** From here two limbs cross so clearly that a fact about them has to be there. Two long lines that cross and touch have 0.5. */
const CLEAR = 0.3;
/** From here it is worth a fact. */
const CROSSING = 0.2;
/** Below this they no longer pass each other. */
const PASSING = 0.05;

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const pointsOf = ({ start, end }: Line): Vec3[] =>
  Array.from({ length: 12 }, (_, i) => [0, 1, 2].map((axis) => (start[axis] as number) + ((end[axis] as number) - (start[axis] as number)) * ((i + 0.5) / 12)) as unknown as Vec3);

/** The integral of Gauss over two lines: from -0.5 to 0.5, more than 0 for the left side, and about 0 for lines that do not cross. */
export const crossingOf = (a: Line, b: Line): number => {
  const turn = cross(minus(a.end, a.start), minus(b.end, b.start));
  const from = pointsOf(a);
  const to = pointsOf(b);
  const sum = from.flatMap((p) => to.map((q) => minus(q, p))).reduce((total, way) => total + dot(way, turn) / (dot(way, way) + 1e-6) ** 1.5, 0);
  return sum / (from.length * to.length * 4 * Math.PI);
};

const sideOf = (crossing: number): Side => (crossing > 0 ? 'left' : 'right');

const crossings = ({ bones }: Skeleton): [pair: string, crossing: number][] =>
  LIMBS.flatMap((a, i) => LIMBS.slice(i + 1).map((b): [string, number] => [`${a} ${b}`, crossingOf(bones[a], bones[b])]));

export const factsOf = (skeleton: Skeleton): Record<string, Side> =>
  Object.fromEntries(crossings(skeleton).filter(([, by]) => Math.abs(by) >= CROSSING).map(([pair, by]) => [pair, sideOf(by)]));

/** What of a figure does not fit its facts: a pair that passes on the other side or not at all, and one that crosses clearly and has no fact. */
export const misfits = (skeleton: Skeleton, facts: Readonly<Record<string, Side>> = {}): string[] => {
  const now = new Map(crossings(skeleton));
  const broken = Object.entries(facts).flatMap(([pair, side]) => {
    const by = now.get(pair);
    if (by === undefined) return [`${pair}: no such pair of limbs`];
    if (Math.abs(by) < PASSING) return [`${pair}: should pass on the ${side}, and do not pass each other`];
    return sideOf(by) === side ? [] : [`${pair}: should pass on the ${side}, and pass on the ${sideOf(by)}`];
  });
  const unknown = [...now].filter(([pair, by]) => Math.abs(by) >= CLEAR && !(pair in facts));
  return [...broken, ...unknown.map(([pair, by]) => `${pair}: cross on the ${sideOf(by)}, and there is no fact about it`)];
};

export const storedFacts = (): Facts => JSON.parse(readFileSync(new URL('../tests/library/limb-order.json', import.meta.url), 'utf8')) as Facts;

const named = (id: string): PoseSpec => {
  const pose = bundledLibrary().poses.get(id);
  if (pose === undefined) throw new Error(`No bundled asana "${id}"`);
  return pose;
};

const report = (ids: readonly string[]): string[] => {
  if (ids.length > 0) return ids.map((id) => `"${id}": ${JSON.stringify(factsOf(solvePose(named(id))))}`);
  const facts = storedFacts();
  return [...bundledLibrary().poses.values()].flatMap((pose) => misfits(solvePose(pose), facts[pose.id]).map((text) => `${pose.id}: ${text}`));
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const text of report(process.argv.slice(2))) console.log(text);
}
