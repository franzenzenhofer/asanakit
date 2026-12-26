import { normalizeJoint } from '../core/joints.js';
import { sideOf, type BoneId, type JointValue, type KinematicPose } from '../core/types.js';
import { issueOf } from './issue-message.js';
import type { AngleData, Issue, Severity } from './issue.js';
import { CHANNELS, ROM, type Channel, type Range } from './rom.js';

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

type Overshoot = Pick<AngleData, 'measured' | 'limit' | 'beyond'> & { readonly severity: Severity };

/** The one rule of all joints: nothing inside the range, a warning outside, an error far outside. */
export const overshootOf = (measured: number, { min, max }: Pick<Range, 'min' | 'max'>): Overshoot | null => {
  const limit = measured > max ? max : min;
  const beyond = Math.max(min - measured, measured - max);
  if (beyond <= ANGLE_EPSILON) return null;
  return { measured, limit, beyond, severity: beyond - ANGLE_EPSILON <= FAR_OUTSIDE_DEG ? 'warning' : 'error' };
};

/** One angle of a joint, authored or measured, against the range of that joint. */
export const rangeIssues = (bone: BoneId, channel: Channel, measured: number): Issue[] => {
  const joint = { bone, side: sideOf(bone), channel };
  const range = ROM[bone][channel];
  if (range === undefined) {
    if (measured === 0) return [];
    return [issueOf({ code: 'joint-cannot', severity: 'error', ...joint, measured, limit: 0, beyond: Math.abs(measured) })];
  }
  const overshoot = overshootOf(measured, range);
  return overshoot === null ? [] : [issueOf({ code: 'joint-range', ...joint, ...overshoot })];
};

/** Every angle written under `joints`, on every channel. */
export const authoredJointIssues = (joints: KinematicPose['joints']): Issue[] =>
  (Object.entries(joints) as [BoneId, JointValue][]).flatMap(([bone, value]) => {
    const joint = normalizeJoint(value);
    return CHANNELS.flatMap((channel) => rangeIssues(bone, channel, joint[channel]));
  });
