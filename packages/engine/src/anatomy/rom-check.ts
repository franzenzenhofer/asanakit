import { normalizeJoint } from '../core/joints.js';
import type { BoneId, JointValue, KinematicPose } from '../core/types.js';
import type { Issue } from './issue.js';
import { jointName } from './joint-name.js';
import { CHANNELS, channelsOf, ROM, termFor, type Channel, type Range } from './rom.js';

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
const ANGLE_EPSILON = 1e-4;

type Limits = Pick<Range, 'min' | 'max'>;

/** The one rule of all joints: nothing inside the range, a warning outside, an error far outside. */
export const severityOf = (value: number, { min, max }: Limits): Issue['severity'] | null => {
  const beyond = Math.max(min - value, value - max) - ANGLE_EPSILON;
  if (beyond <= 0) return null;
  return beyond <= FAR_OUTSIDE_DEG ? 'warning' : 'error';
};

/** Degrees as a person reads them: 160.4 stays apart from a limit of 160, noise does not show. */
export const degrees = (value: number): string => `${Math.round(Math.abs(value) * 10) / 10}°`;

const movement = (bone: BoneId, channel: Channel, value: number): string =>
  `${termFor(bone, channel, value)?.toLowerCase()} of ${degrees(value)}`;

const rangeInWords = ({ min, max, negative, positive }: Range): string =>
  `${degrees(min)} ${negative.toLowerCase()} to ${degrees(max)} ${positive.toLowerCase()}`;

/** One angle of a joint, authored or measured, against the range of that joint. */
export const rangeIssues = (bone: BoneId, channel: Channel, value: number): Issue[] => {
  const range = ROM[bone][channel];
  if (range === undefined) return value === 0 ? [] : [cannotMove(bone, channel, value)];
  const severity = severityOf(value, range);
  if (severity === null) return [];
  const verdict = severity === 'error' ? 'far outside' : 'outside';
  const joint = `${jointName(bone, channel)} ("${bone}")`;
  const finding = `${joint}: ${movement(bone, channel, value)} is ${verdict} the range of a trained body, ${rangeInWords(range)}.`;
  const message = range.zero === undefined ? finding : `${finding} ${range.zero}`;
  return [{ code: 'joint-range', severity, message }];
};

const cannotMove = (bone: BoneId, channel: Channel, value: number): Issue => {
  const able = channelsOf(bone).map((c) => `${termFor(bone, c, 1)} / ${termFor(bone, c, -1)}`.toLowerCase());
  return {
    code: 'joint-cannot',
    severity: 'error',
    message: `${jointName(bone, channel)} ("${bone}"): "${channel}" is set to ${value}°, but this joint cannot move that way. It has ${able.join(' and ')}.`,
  };
};

/** Every angle written under `joints`, on every channel. */
export const authoredJointIssues = (joints: KinematicPose['joints']): Issue[] =>
  (Object.entries(joints) as [BoneId, JointValue][]).flatMap(([bone, value]) => {
    const joint = normalizeJoint(value);
    return CHANNELS.flatMap((channel) => rangeIssues(bone, channel, joint[channel]));
  });
