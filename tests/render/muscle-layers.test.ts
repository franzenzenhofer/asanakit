/** Where two muscles overlap, the one that is nearer to the skin lies on top, in the picture and in 3D. */
import { expect, test, vi } from 'vitest';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type MuscleEntry, type MuscleId, muscleAndSide, muscleSheets, MUSCLES, type PoseSpec, renderSvg, solvePose, STYLES } from '@franzenzenhofer/asanakit-engine';
import { breathe } from './breathe.js';
import { pathContours } from './path-points.js';

/** Every asana from several sides: a busy computer needs longer than for other tests. */
vi.setConfig({ testTimeout: 180_000 });

/**
 * The upper muscle and the one under it, as the plates of Gray's Anatomy have them (Gray409, Gray1194, Gray430, Gray434). In the
 * model of `scripts/anatomy` the first is the outer one in at least four of five places in which both are, except trapezius and
 * latissimus: there the plates alone decide.
 */
const KNOWN: readonly (readonly [over: MuscleId, under: MuscleId])[] = [
  ['trapezius', 'latissimus'], ['trapezius', 'rotatorCuff'], ['trapezius', 'erectorSpinae'],
  ['latissimus', 'rotatorCuff'], ['latissimus', 'erectorSpinae'], ['latissimus', 'serratus'], ['latissimus', 'obliques'],
  ['rotatorCuff', 'erectorSpinae'], ['rotatorCuff', 'serratus'],
  ['pectoralis', 'serratus'], ['pectoralis', 'rectusAbdominis'],
  ['obliques', 'hipFlexors'],
  ['deltoid', 'biceps'], ['deltoid', 'triceps'], ['forearmFlexors', 'biceps'],
  ['gluteus', 'hamstrings'], ['gluteus', 'adductors'], ['quadriceps', 'adductors'], ['quadriceps', 'hipFlexors'],
  ['hamstrings', 'adductors'], ['hamstrings', 'gastrocnemius'],
];

const poses = [...bundledLibrary().poses.values()];

const idsIn = ({ muscles }: PoseSpec): Set<MuscleId> => new Set([...muscles.engaged, ...muscles.stretched].map((id) => muscleAndSide(id).muscle));
const pairsIn = (pose: PoseSpec): typeof KNOWN => KNOWN.filter((pair) => pair.every((id) => idsIn(pose).has(id)));

const without = (pose: PoseSpec, muscles: readonly MuscleId[]): PoseSpec => {
  const left = (ids: readonly MuscleEntry[]): MuscleEntry[] => ids.filter((id) => !muscles.includes(muscleAndSide(id).muscle));
  return { ...pose, muscles: { ...pose.muscles, engaged: left(pose.muscles.engaged), stretched: left(pose.muscles.stretched) } };
};

const pictureOf = (pose: PoseSpec, camera: 'front' | 'back' | undefined): string => renderSvg(pose, { style: 'anatomy', ...(camera === undefined ? {} : { camera }) });

/** Everything that is drawn of a muscle. */
const patchesIn = (svg: string, muscle: MuscleId): string =>
  [...svg.matchAll(/<path data-muscle="(\w+)"[^>]*>/g)].filter(([, id]) => muscleAndSide(id as MuscleEntry).muscle === muscle).map(([path]) => path).join();

test('the layer of each muscle says what the plates say', () => {
  expect(KNOWN.filter(([over, under]) => MUSCLES[over].layer <= MUSCLES[under].layer)).toEqual([]);
});

test.each(['own', 'front', 'back'] as const)('in the pictures of all poses from %s, a muscle under another one takes nothing away from it', async (view) => {
  const camera = view === 'own' ? undefined : view;
  const wrong: string[] = [];
  let compared = 0;
  for (const pose of poses) {
    const pairs = pairsIn(pose);
    const whole = pairs.length === 0 ? '' : pictureOf(pose, camera);
    for (const over of new Set(pairs.map(([upper]) => upper))) {
      const unders = pairs.filter(([upper]) => upper === over).map(([, under]) => under);
      compared += unders.length;
      if (patchesIn(whole, over) !== patchesIn(pictureOf(without(pose, unders), camera), over)) wrong.push(`${pose.id}: ${unders.join(' or ')} over ${over}`);
      await breathe();
    }
  }
  expect(wrong).toEqual([]);
  expect(compared).toBeGreaterThan(50);
});

/** In square units of the picture (https://en.wikipedia.org/wiki/Shoelace_formula). */
const areaOf = (contour: readonly (readonly [number, number])[]): number =>
  Math.abs(contour.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = contour[(i + 1) % contour.length] as readonly [number, number];
    return sum + x * nextY - nextX * y;
  }, 0)) / 2;

test.each(['front', 'back'] as const)('from %s, what other muscles leave of one that works is no crumb', async (camera) => {
  const crumbs: string[] = [];
  for (const pose of poses) {
    const svg = pictureOf(pose, camera);
    const line = Math.max(...[...svg.matchAll(/data-part="muscle-gap"[^>]* stroke-width="([\d.]+)"/g)].map(([, width]) => Number(width)), 0);
    const patches = [...svg.matchAll(/<path data-muscle="(\w+)" data-muscle-state="engaged" d="([^"]+)"/g)];
    crumbs.push(...patches.filter(([, , d = '']) => pathContours(d).some((contour) => areaOf(contour) < line * line)).map(([, id]) => `${pose.id} ${id}`));
    await breathe();
  }
  expect(crumbs).toEqual([]);
});

test('in the 3D figure of all poses every sheet of the upper muscle lies above those of the one under it', () => {
  const wrong = poses.flatMap((pose) => {
    const order = muscleSheets(solvePose(pose), STYLES.anatomy, pose.muscles).map(({ id }) => muscleAndSide(id).muscle);
    return pairsIn(pose).filter(([over, under]) => order.indexOf(over) < order.lastIndexOf(under)).map(([over, under]) => `${pose.id}: ${under} over ${over}`);
  });
  expect(wrong).toEqual([]);
});
