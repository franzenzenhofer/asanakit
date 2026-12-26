import { normalizeJoint } from '../core/joints.js';
import { sideOf, type BoneId, type JointRotation, type JointValue, type KinematicPose } from '../core/types.js';
import { issueOf } from './issue-message.js';
import type { AngleData, Issue, Severity } from './issue.js';
import { CHANNELS, rangeAt, type Channel, type Range } from './rom.js';

/**
 * How many degrees beyond its range a joint is far outside, the same for every joint. The
 * ranges in `rom.ts` already end where a trained body ends. Ten degrees more leave room for
 * the unusually mobile and for an angle judged by eye; what lies beyond is a mistake.
 */
export const FAR_OUTSIDE_DEG = 10;

/**
 * An angle measured from a solved skeleton is a float, so a joint placed exactly on its
 * limit can land a few millionths of a degree beyond it. No body cares about this much.
 */
export const ANGLE_EPSILON = 1e-4;

/** Directions are written in whole degrees, so an angle between two of them is not known better than this. */
export const WHOLE_DEGREE = 1;

type Overshoot = Pick<AngleData, 'measured' | 'limit' | 'beyond'> & { readonly severity: Severity };

/** The one rule of all joints: nothing inside the range, a warning outside, an error far outside. */
export const overshootOf = (measured: number, { min, max }: Pick<Range, 'min' | 'max'>): Overshoot | null => {
  const limit = measured > max ? max : min;
  const beyond = Math.max(min - measured, measured - max);
  if (beyond <= ANGLE_EPSILON) return null;
  return { measured, limit, beyond, severity: beyond - ANGLE_EPSILON <= FAR_OUTSIDE_DEG ? 'warning' : 'error' };
};

/**
 * One angle of a joint, authored or measured, against the range of that joint. A movement that the joint does not have is none
 * up to a whole degree: so much of it is left when a knee between two directions is said in joint angles, which must not move
 * the figure. The same body then gets the same verdict, whichever way it is written.
 */
export const rangeIssues = (bone: BoneId, channel: Channel, joint: JointRotation): Issue[] => {
  const measured = joint[channel];
  const place = { bone, side: sideOf(bone), channel };
  const range = rangeAt(bone, channel, joint.flex);
  if (range === undefined) {
    if (Math.abs(measured) <= WHOLE_DEGREE) return [];
    return [issueOf({ code: 'joint-cannot', severity: 'error', ...place, measured, limit: 0, beyond: Math.abs(measured) })];
  }
  const overshoot = overshootOf(measured, range);
  return overshoot === null ? [] : [issueOf({ code: 'joint-range', ...place, ...overshoot })];
};

/** Every angle written under `joints`, on every channel. */
export const authoredJointIssues = (joints: KinematicPose['joints']): Issue[] =>
  (Object.entries(joints) as [BoneId, JointValue][]).flatMap(([bone, value]) => {
    const joint = normalizeJoint(value);
    return CHANNELS.flatMap((channel) => rangeIssues(bone, channel, joint));
  });
