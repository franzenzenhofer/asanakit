/** What a one-tap fix gives back, and the question every fix has to answer: is the fault gone, and did it bring no other? */
import type { Issue } from '../anatomy/issue.js';
import { validatePose } from '../anatomy/validate.js';
import { completePose, type PoseSpecInput } from '../format/index.js';

/** Why there is no fix. A pose that cannot be repaired is no mistake of the caller, so this is an answer and not an error. */
export type NoFixReason =
  /** Lint does not find the fault that this would repair. */
  | 'no-fault'
  /** The point is no part of a hand or a foot. */
  | 'not-hand-or-foot'
  /** The body does not get there: a limb is too short, or a joint is in the way. */
  | 'out-of-reach'
  /** The fault does not go without another one. `raised` says which, the joint itself included if it stays out of its range. */
  | 'new-fault';

/** A repaired pose, or why there is none. `raised` is empty but for `new-fault`. */
export type PoseFix =
  | { readonly fixed: true; readonly pose: PoseSpecInput }
  | { readonly fixed: false; readonly reason: NoFixReason; readonly raised: readonly Issue[] };

export const noFix = (reason: NoFixReason, raised: readonly Issue[] = []): PoseFix => ({ fixed: false, reason, raised });

export const issuesOf = (pose: PoseSpecInput): readonly Issue[] => validatePose(completePose(pose));

/**
 * What makes two findings the same one, whatever they measure. A warning that became an error is another one. The point that a
 * lopsided or a floating figure names is only its farthest or lowest, so it does not count.
 */
const nameOf = (issue: Issue): string => {
  const what = [issue.code, issue.severity];
  if (issue.code === 'joint-range' || issue.code === 'joint-cannot' || issue.code === 'leg-turned-out') return [...what, issue.bone, issue.channel].join(' ');
  if (issue.code === 'contact-off-ground') return [...what, issue.landmark].join(' ');
  if (issue.code === 'expect-false' || issue.code === 'expect-order') return [...what, issue.index].join(' ');
  return what.join(' ');
};

/** The findings of a pose that were not there before. */
export const raisedIn = (issues: readonly Issue[], before: readonly Issue[]): readonly Issue[] => {
  const known = new Set(before.map(nameOf));
  return issues.filter((issue) => !known.has(nameOf(issue)));
};
