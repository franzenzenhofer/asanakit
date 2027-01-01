/**
 * Which parts of a figure are in each other, and whether its weight is over what carries it.
 *
 *   npm run overlaps                    every bundled asana with a part too deep in another, or that would fall over
 *   npm run overlaps -- padmasana ...   only these asanas, with every overlap, however small
 */
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type BoneId, type PoseSpec, type Skeleton, solvePose } from '@franzenzenhofer/asanakit-engine';
import { fileURLToPath } from 'node:url';
import { outsideBase } from './balance.js';
import { type Overlap, overlapsOf } from './body-overlap.js';

/**
 * How deep a part may be in another, in fractions of stature. The foot of a Lotus lies 0.031 deep in the thigh, and
 * nothing that is surely right goes deeper.
 */
export const LIMIT = 0.032;
/** A hand is 0.018 thick, so at this depth it has vanished. The arms bound behind the back reach 0.021. */
export const HAND_LIMIT = 0.022;

const isHand = (bone: BoneId): boolean => bone === 'handL' || bone === 'handR';
/** What a hand can close round. The rig has no fingers, so a grip and a clasp are an overlap too. */
const GRIPPED: readonly BoneId[] = ['handL', 'handR', 'forearmL', 'forearmR', 'shinL', 'shinR', 'footL', 'footR'];

const limitFor = ([a, b]: Overlap['parts']): number => {
  const other = isHand(a) ? b : a;
  return (isHand(a) || isHand(b)) && !GRIPPED.includes(other) ? HAND_LIMIT : LIMIT;
};

export const tooDeep = (skeleton: Skeleton): Overlap[] => overlapsOf(skeleton).filter(({ parts, depth }) => depth > limitFor(parts));

const line = (pose: PoseSpec, overlaps: readonly Overlap[], skeleton: Skeleton): string => {
  const off = outsideBase(skeleton);
  const balance = off > 0 ? `; weight ${off.toFixed(3)} outside its base` : '';
  return `${pose.id}: ${overlaps.map(({ parts, depth }) => `${parts.join(' + ')} ${depth.toFixed(3)}`).join(', ') || 'nothing too deep'}${balance}`;
};

const report = (ids: readonly string[]): string[] => {
  const { poses } = bundledLibrary();
  const named = ids.map((id) => {
    const pose = poses.get(id);
    if (pose === undefined) throw new Error(`No bundled asana "${id}"`);
    const skeleton = solvePose(pose);
    return line(pose, overlapsOf(skeleton), skeleton);
  });
  if (ids.length > 0) return named;
  return [...poses.values()].flatMap((pose) => {
    const skeleton = solvePose(pose);
    const deep = tooDeep(skeleton);
    return deep.length > 0 || outsideBase(skeleton) > 0 ? [line(pose, deep, skeleton)] : [];
  });
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const text of report(process.argv.slice(2))) console.log(text);
}
