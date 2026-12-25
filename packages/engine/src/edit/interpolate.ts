import { contactIssues } from '../anatomy/ground.js';
import { isSymmetric } from '../anatomy/symmetry.js';
import type { LandmarkId } from '../core/types.js';
import { completePose, FORMAT_VERSION, type PoseSpec } from '../format/index.js';
import { solvePose } from '../solve.js';
import { figureBetween } from './between.js';

const checkWay = (a: PoseSpec, b: PoseSpec, t: number): void => {
  // Written so that NaN, which is neither, does not pass.
  if (!(t >= 0 && t <= 1)) throw new Error(`t is the share of the way from "${a.id}" to "${b.id}", from 0 to 1, got ${t}`);
  const [from, to] = [a.figure.root.scale, b.figure.root.scale];
  if (from !== to) throw new Error(`there is no way from "${a.id}" to "${b.id}": their figures have the scales ${from} and ${to}, and nobody grows on the way`);
};

const heldByBoth = <Item>(a: readonly Item[], b: readonly Item[]): Item[] => {
  const others = new Set(b.map((item) => JSON.stringify(item)));
  return a.filter((item) => others.has(JSON.stringify(item)));
};

/** What touches the floor in both poses and has not left it on the way: a foot that steps is in the air. */
const contactOf = (pose: PoseSpec, shared: readonly LandmarkId[]): LandmarkId[] => {
  const lifted = contactIssues(solvePose(pose), shared).flatMap((issue) => ('landmark' in issue ? [issue.landmark] : []));
  return shared.filter((landmark) => !lifted.includes(landmark));
};

/**
 * A figure on the way can be the same on both sides although neither end is, and then it shows none. The other way round it
 * gets the side that asanas are written in first, because a figure with a side has to say one.
 */
const showsOf = (pose: PoseSpec, nearer: PoseSpec, other: PoseSpec): Pick<PoseSpec, 'shows'> => {
  return isSymmetric(pose) ? {} : { shows: nearer.shows ?? other.shows ?? 'right' };
};

/** A pose on the way says only what holds there. */
const poseBetween = (a: PoseSpec, b: PoseSpec, t: number): PoseSpec => {
  const [nearer, other] = t < 0.5 ? [a, b] : [b, a];
  const percent = Math.round(t * 100);
  const pose = completePose({
    asanakit: FORMAT_VERSION,
    kind: 'pose',
    id: `${a.id}-to-${b.id}-${percent}`,
    name: `${a.name} to ${b.name}, ${percent} %`,
    ...(a.breath !== undefined && a.breath === b.breath ? { breath: a.breath } : {}),
    ...(a.drishti !== undefined && a.drishti === b.drishti ? { drishti: a.drishti } : {}),
    figure: figureBetween(a.figure, b.figure, t),
    props: nearer.props,
    annotations: heldByBoth(a.annotations, b.annotations),
    muscles: {
      engaged: heldByBoth(a.muscles.engaged, b.muscles.engaged),
      stretched: heldByBoth(a.muscles.stretched, b.muscles.stretched),
    },
    camera: a.camera,
  });
  return { ...pose, contact: contactOf(pose, heldByBoth(a.contact, b.contact)), ...showsOf(pose, nearer, other) };
};

/**
 * The pose after a share `t` of the way from `a` to `b`. 0 is `a` and 1 is `b`, each as it is. In between every joint turns
 * against the bone it hangs on, and the figure stands on the floor like any other. The bones keep their lengths.
 *
 * What a pose in between says:
 * - `id` and `name` are made of both and the percent, as in `tadasana-to-vrksasana-50`. Two of the same percent share an id.
 * - `contact` lists what touches the floor in both poses and at this moment. `shows` is the side of the nearer pose, if the
 *   figure has a side.
 * - `breath`, `drishti`, `annotations` and `muscles` are there as far as both poses agree. `camera` is the one of `a`, so that
 *   all frames are seen from one place.
 * - `props` stand as in the nearer pose: a chair is in the room or not, never half.
 * - `expect`, the cues and everything else that describes an asana are gone, because it is none. So is `derivedFrom`: a trail
 *   leads from one parent to the next, and here are two.
 *
 * It is an error when the figures have different scales. It is only the body that moves: nothing keeps two limbs from
 * passing through each other, or a foot from sliding on the floor.
 */
export const interpolatePose = (a: PoseSpec, b: PoseSpec, t: number): PoseSpec => {
  checkWay(a, b, t);
  if (t === 0) return a;
  return t === 1 ? b : poseBetween(a, b, t);
};
