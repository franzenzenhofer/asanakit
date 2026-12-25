/**
 * The rolls of a borrowed limb that its donor never wrote.
 *
 * A bone aimed without `twist` is rolled by a formula that counts from the root. On another trunk the formula rolls it
 * differently, so a borrowed bone comes with the `twist` that keeps the donor's roll. But lint takes a written twist as the
 * author's word, and here nobody gave it. So a limb keeps as little of it as it can:
 *
 * 1. No twist where the formula comes within `UNSEEN` degrees of the donor's roll.
 * 2. Else the donor's roll, if lint finds nothing in the limb that it does not find in the donor.
 * 3. Else the roll that `limb-fit.ts` finds, for every such bone of the limb. The donor was drawn with a roll no body has;
 *    its bones stay where they are, and muscles and soles go where a body has them.
 */
import { aimedJointIssues } from '../anatomy/aimed-check.js';
import { freelyRolled, limbRolls } from '../anatomy/limb-fit.js';
import { aimedTwistAxis } from '../core/aim.js';
import { tidyDeg } from '../core/angles.js';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import type { BoneId, KinematicPose } from '../core/types.js';
import { dot3 } from '../core/vec3.js';
import { completeFigure, resolveFigure, type PoseSpecInput } from '../format/index.js';
import { aimBone, figureOf } from './bone.js';

/** Degrees of roll that no eye sees on a limb, the same ten that lint leaves for an angle judged by eye. */
const UNSEEN = 10;

const kinematicsOf = (pose: PoseSpecInput): KinematicPose => resolveFigure(completeFigure(figureOf(pose)));

/** What lint says about the aimed joints of a pose, by bone and channel. */
const findingsOf = (pose: PoseSpecInput): ReadonlySet<string> => {
  const figure = kinematicsOf(pose);
  return new Set(aimedJointIssues(solveSkeleton(figure, DEFAULT_RIG), figure.aim, DEFAULT_RIG)
    .flatMap((issue) => ('channel' in issue ? [`${issue.bone} ${issue.channel}`] : [])));
};

const twistOf = (pose: PoseSpecInput, bone: BoneId): number => figureOf(pose).aim?.[bone]?.twist ?? 0;

/** A roll about the length of the bone as a change of its `twist`, which counts the other way round on some bones. */
const asTwist = (bone: BoneId, roll: number): number => {
  const def = DEFAULT_RIG.bones.find(({ id }) => id === bone);
  if (def === undefined) throw new Error(`The rig has no bone "${bone}"`);
  return roll * Math.sign(dot3(def.dir, aimedTwistAxis(def)));
};

/** The borrowing pose, whose `bones` have every twist written that keeps the rolls of the donor, with no more twists than needed. */
export const withFewestTwists = (pose: PoseSpecInput, donor: PoseSpecInput, bones: readonly BoneId[]): PoseSpecInput => {
  const figure = kinematicsOf(donor);
  const unwritten = freelyRolled(figure.aim, DEFAULT_RIG).filter((bone) => bones.includes(bone));
  const unseen = unwritten.filter((bone) => Math.abs(twistOf(pose, bone)) <= UNSEEN);
  const kept = unseen.reduce((edited, bone) => aimBone(edited, bone, { twist: 0 }), pose);
  if (unseen.length === unwritten.length) return kept;
  const [known, found] = [findingsOf(donor), findingsOf(kept)];
  const added = [...found].filter((finding) => !known.has(finding)).map((finding) => finding.split(' ')[0]);
  if (added.length === 0) return kept;
  return limbRolls(solveSkeleton(figure, DEFAULT_RIG), figure.aim, DEFAULT_RIG)
    .filter((limb) => limb.bones.some((bone) => added.includes(bone) && bones.includes(bone)))
    .flatMap(({ rolls }) => [...rolls])
    .reduce((edited, [bone, roll]) => aimBone(edited, bone, { twist: tidyDeg(twistOf(pose, bone) + asTwist(bone, roll)) }), kept);
};
