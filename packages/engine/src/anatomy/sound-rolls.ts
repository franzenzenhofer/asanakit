/**
 * The rolls with which every joint of a limb is within its range, or the answer that there are none. Nothing here is a search in steps.
 *
 * A limb is a girdle bone, an upper bone, a hinge bone and a hand or foot. Two things make it easy to take apart:
 *
 * - The roll of a bone about its length is the twist of its own joint. What the bone points to does not move, so it changes no other
 *   angle there. Only a foot rolls about another axis, its sole, and `limit-rolls.ts` takes care of that.
 * - A knee or an elbow bends about one axis. A limb that is bent leaves its upper bone two rolls, half a turn apart.
 *
 * So each joint allows a roll in a few arcs, whose ends are worked out, and the limb is sound where the arcs of its joints meet.
 */
import { normalizeDeg, radToDeg } from '../core/angles.js';
import { axisAngleDeg, conjugateQuat, mulQuat, rotateVec3, type Quat } from '../core/quat.js';
import type { BoneDef, JointRotation } from '../core/types.js';
import { cross3, dot3, len3 } from '../core/vec3.js';
import { arcsWhere, middleOf, sharedArcs, WHOLE_TURN, type Arc } from './arc.js';
import { beyondEach, limitsAt, measuredJointAngles, twistsToShare } from './decompose.js';
import { rollsAtLimits, rollsAtReach } from './limit-rolls.js';
import { ANGLE_EPSILON, WHOLE_DEGREE } from './rom-check.js';
import { CHANNELS, ROM } from './rom.js';

/** A bone of a limb as it was solved. `free` says that nobody wrote its roll and nothing shows it. */
export interface LimbBone {
  readonly bone: BoneDef;
  readonly orientation: Quat;
  readonly free: boolean;
}

/** The roll as it is drawn, and no other one. */
const DRAWN: Arc = { from: 0, length: 0 };

/** A bent knee or elbow shows where its axis is. Up to this bend, as a sine, lint takes no notice whichever way it goes. */
const STRAIGHT = Math.sin(WHOLE_DEGREE * Math.PI / 180);

const rolled = ({ bone, orientation }: LimbBone, roll: number): Quat =>
  roll === 0 ? orientation : mulQuat(orientation, axisAngleDeg(bone.dir, roll));

const turnOf = (parent: Quat, child: Quat): Quat => mulQuat(conjugateQuat(parent), child);

/** Whether lint would say nothing about this joint, with ranges that are `slack` degrees wider at each end. */
const isSound = (bone: BoneDef, turn: Quat, slack: number): boolean => {
  const beyond = beyondEach(bone, measuredJointAngles(bone, turn));
  return CHANNELS.every((channel, i) => (beyond[i] ?? 0) <= (ROM[bone.id][channel] === undefined ? WHOLE_DEGREE : slack) + ANGLE_EPSILON);
};

/** Which way a roll about the length of a bone counts as twist. */
const twistPerRoll = ({ dir, twistAxis }: BoneDef): 1 | -1 => (dot3(dir, twistAxis) < 0 ? -1 : 1);

/** The gains in twist at which a bone near its flexion axis has none left to share, as rolls. Away from that axis there are none. */
const sharedRolls = (parent: Quat, { bone, orientation }: LimbBone, slack: number): readonly number[] =>
  twistsToShare(bone, turnOf(parent, orientation), slack).map((twist) => twist * twistPerRoll(bone));

/** The rolls of a bone that keep its own joint in range, its parent being turned like this. */
const ownArcs = (parent: Quat, child: LimbBone, slack: number): readonly Arc[] => {
  const { bone, free } = child;
  const turnAt = (roll: number): Quat => turnOf(parent, rolled(child, roll));
  const holds = (roll: number): boolean => isSound(bone, turnAt(roll), slack);
  if (!free) return holds(0) ? [DRAWN] : [];
  return arcsWhere([...rollsAtLimits(bone, turnAt, slack), ...sharedRolls(parent, child, slack)], holds);
};

/** The rolls of the girdle bone, and with it those of the upper bone, that keep the girdle and the shoulder or hip in range. */
interface UpperWay {
  readonly girdle: number;
  readonly upper: Arc;
}

/**
 * The girdle bone lies along the axis about which the upper bone flexes, so its roll is flexion there and nothing else. The rolls of the upper
 * bone are the same all along an arc, but for a thigh straight out to the side, whose flexion counts as twist: that goes furthest at the ends.
 */
const upperWays = (base: Quat, girdle: LimbBone, upper: LimbBone, slack: number): readonly UpperWay[] => {
  const upperArcs = (roll: number): readonly Arc[] => ownArcs(rolled(girdle, roll), upper, slack);
  return ownArcs(base, girdle, slack).flatMap((own) => {
    const flexing = girdle.free ? rollsAtLimits(upper.bone, (roll) => turnOf(rolled(girdle, roll), upper.orientation), slack) : [];
    const arcs = flexing.length === 0 ? [WHOLE_TURN] : arcsWhere(flexing, (roll) => upperArcs(roll).length > 0);
    return arcs.flatMap((arc) => sharedArcs(own, arc));
  }).flatMap((arc) => (sharedRolls(rolled(girdle, middleOf(arc)), upper, slack).length === 0 ? [middleOf(arc)] : [arc.from, middleOf(arc), arc.from + arc.length]))
    .flatMap((roll) => upperArcs(roll).map((arc): UpperWay => ({ girdle: roll, upper: arc })));
};

/**
 * The two rolls of a bone with which the knee or elbow after it bends about its axis alone, or none if the limb is straighter than `straight`,
 * the sine of its bend.
 */
export const rollsOntoHinge = ({ bone, orientation }: LimbBone, next: LimbBone, straight: number): readonly number[] => {
  const [along, onward] = [rotateVec3(orientation, bone.dir), rotateVec3(next.orientation, next.bone.dir)];
  const [axis, hinge] = [cross3(along, onward), rotateVec3(orientation, next.bone.flexAxis)];
  if (len3(axis) < straight) return [];
  const roll = radToDeg(Math.atan2(dot3(along, cross3(hinge, axis)), dot3(hinge, axis)));
  return [roll, roll + 180];
};

/** The upper bone of a bent limb has two rolls, and only what is left of them in the arcs of the shoulder or hip. */
const ontoHinge = (ways: readonly UpperWay[], upper: LimbBone, hinge: LimbBone): readonly UpperWay[] => {
  const rolls = upper.free ? rollsOntoHinge(upper, hinge, STRAIGHT) : [];
  if (rolls.length === 0) return ways;
  return ways.flatMap((way) => rolls.flatMap((roll) => sharedArcs(way.upper, { from: roll, length: 0 }).map((arc) => ({ ...way, upper: arc }))));
};

/** The rolls of a hinge bone that keep the hand or foot after it in range, for the best roll of that. */
const endArcs = (hinge: LimbBone, end: LimbBone, slack: number): readonly Arc[] => {
  const holds = (roll: number): boolean => ownArcs(rolled(hinge, roll), end, slack).length > 0;
  if (!hinge.free) return holds(0) ? [DRAWN] : [];
  if (!end.free) return arcsWhere(rollsAtLimits(end.bone, (roll) => turnOf(rolled(hinge, roll), end.orientation), slack), holds);
  const direction = rotateVec3(turnOf(hinge.orientation, end.orientation), end.bone.dir);
  return arcsWhere(rollsAtReach(end.bone, { along: hinge.bone.dir, direction }, slack), holds);
};

/** How far a hinge bone may roll while the upper bone stays, and the arc for all rolls of the upper bone, with which it goes along. */
const hingeArcs = (way: UpperWay, upper: LimbBone, hinge: LimbBone, slack: number): { readonly one: Arc; readonly all: Arc } | null => {
  const joint: JointRotation = measuredJointAngles(hinge.bone, turnOf(rolled(upper, way.upper.from), hinge.orientation));
  const untwisted = beyondEach(hinge.bone, { ...joint, twist: 0 });
  if ((untwisted[0] ?? 0) > slack + ANGLE_EPSILON || (untwisted[1] ?? 0) > WHOLE_DEGREE + ANGLE_EPSILON) return null;
  const [min, max] = limitsAt(hinge.bone, 'twist', joint.flex);
  const from = twistPerRoll(hinge.bone) < 0 ? joint.twist - max - slack : min - slack - joint.twist;
  const length = max - min + 2 * slack;
  return { one: { from, length }, all: { from, length: length + way.upper.length } };
};

/** One roll for each bone of a limb. */
export type Rolls = readonly number[];

/**
 * Rolls with which every joint is in its range, or up to `slack` degrees beyond it: one set from the middle of each way to do it, and none
 * if there is no way.
 */
export const soundRolls = (base: Quat, limb: readonly LimbBone[], slack: number): readonly Rolls[] => {
  const [girdle, upper, hinge, end] = limb as readonly [LimbBone, LimbBone, LimbBone, LimbBone];
  const ways = ontoHinge(upperWays(base, girdle, upper, slack), upper, hinge);
  if (ways.length === 0) return [];
  const reached = endArcs(hinge, end, slack);
  return ways.flatMap((way) => {
    const arcs = hingeArcs(way, upper, hinge, slack);
    if (arcs === null) return [];
    const lower = hinge.free ? reached : reached.slice(0, 1);
    return lower.flatMap((arc) => sharedArcs(arcs.all, arc)).flatMap((arc) => {
      const roll = middleOf(arc);
      const behind: Arc = { from: way.upper.from + roll - arcs.one.from - arcs.one.length, length: arcs.one.length };
      const [above] = sharedArcs(way.upper, behind);
      const [last] = ownArcs(rolled(hinge, roll), end, slack);
      return above === undefined || last === undefined ? [] : [[way.girdle, middleOf(above), roll, middleOf(last)].map(normalizeDeg)];
    });
  });
};
