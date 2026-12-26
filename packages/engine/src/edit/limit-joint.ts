/** The fix for a joint that is turned further than it can. */
import type { Issue } from '../anatomy/issue.js';
import { isSymmetric } from '../anatomy/symmetry.js';
import { mirrorId, sideOf, type BoneId } from '../core/types.js';
import { completePose, requireWhole, type PoseSpecInput } from '../format/index.js';
import { figureOf } from './bone.js';
import { mirroredFigure } from './drag.js';
import { issuesOf, noFix, raisedIn, type PoseFix } from './fix.js';
import { limiterOf, type Limiting } from './limited.js';
import { postureOf } from './posture.js';
import { withPlantedBack } from './put-back.js';

/** Whole degrees can miss the end of a range by a little, so then the joint stops a degree or two before it. */
const MARGINS = [0, 1, 2];

/**
 * What is done with the rest of the body, the first that brings no other fault: what hangs on the joint goes along and what was
 * on the floor is put back in its place; it goes along and nothing is put back; it keeps its directions.
 */
const WAYS = [{ rest: 'along', putsBack: true }, { rest: 'along', putsBack: false }, { rest: 'still', putsBack: true }] as const;

type Way = Limiting & { readonly putsBack: boolean };

const ATTEMPTS: readonly Way[] = WAYS.flatMap((way) => MARGINS.map((margin) => ({ ...way, margin })));

const isAt = (bone: BoneId) => (issue: Issue): boolean => 'bone' in issue && issue.bone === bone;

/** The bones of one side taken from one figure, and all others from another. */
const withSideOf = <T extends object>(bones: T | undefined, from: T | undefined, letter: 'L' | 'R'): T => {
  const isOfSide = ([bone]: [string, unknown]): boolean => bone.endsWith(letter);
  return Object.fromEntries([
    ...Object.entries(bones ?? {}).filter((entry) => !isOfSide(entry)), ...Object.entries(from ?? {}).filter(isOfSide),
  ]) as T;
};

/** The pose with its other side as the mirror image of the side of this bone. */
const madeAlike = (pose: PoseSpecInput, bone: BoneId): PoseSpecInput => {
  const other = sideOf(bone) === 'right' ? 'L' : 'R';
  const [figure, mirrored] = [figureOf(pose), figureOf(mirroredFigure(pose))];
  const [joints, aim] = [withSideOf(figure.joints, mirrored.joints, other), withSideOf(figure.aim, mirrored.aim, other)];
  return { ...pose, figure: { ...figure, joints, aim } };
};

/**
 * The pose with a joint back within its range: each angle beyond it goes to the end of the range, the others stay. A bone that
 * was given by joint angles is so afterwards, and one given by a direction has a direction, in whole degrees. Only a limb that
 * is brought back to the floor gets directions in any case, as from every pull.
 *
 * What hangs on the bone goes along as one piece: a hip that opens takes knee and foot with it. Hands and feet on the floor are
 * brought back to their place, and nothing sinks through the floor. Where that brings another fault, the other `WAYS` are tried.
 * A figure that is the same on both sides stays so: the other side becomes the mirror image of the repaired one.
 *
 * `neck` is the whole neck, as in the findings of lint: neck and head turn back as one.
 *
 * Not repaired is a joint lint finds nothing at (`no-fault`) and one that gets into its range only at the price of another
 * finding, a false line of `expect` included (`new-fault`).
 */
export const limitJoint = (pose: PoseSpecInput, bone: BoneId): PoseFix => {
  requireWhole(pose, 'a fix');
  const before = issuesOf(pose);
  if (!before.some(isAt(bone))) return noFix('no-fault');
  const posture = postureOf(pose);
  const [wasAlike, isOnBothSides] = [isSymmetric(completePose(pose)), before.some(isAt(mirrorId(bone)))];
  const elsewhere = before.filter((issue) => !isAt(bone)(issue));
  const limited = limiterOf(posture, bone);
  let first: readonly Issue[] = [];
  for (const way of ATTEMPTS) {
    const next = way.putsBack ? withPlantedBack(posture, limited(way)) : limited(way);
    const repaired = wasAlike && (isOnBothSides || !isSymmetric(completePose(next))) ? madeAlike(next, bone) : next;
    // Measured against the faults of the other joints alone, a fault that stays at this one counts as raised.
    const raised = raisedIn(issuesOf(repaired), elsewhere);
    if (raised.length === 0) return { fixed: true, pose: repaired };
    if (first.length === 0) first = raised;
  }
  return noFix('new-fault', first);
};
