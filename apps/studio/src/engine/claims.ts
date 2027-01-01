/** What an asana says of itself in `expect`, while somebody changes its body. */
import { completePose, validatePose, type Issue, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';

const isSame = (one: unknown, other: unknown): boolean => one === other || JSON.stringify(one) === JSON.stringify(other);

/** A claim of `expect` is about the asana as its author drew it. All other findings are about the body. */
export type ClaimIssue = Extract<Issue, { readonly code: 'expect-false' | 'expect-order' }>;

export const isAboutClaim = (issue: Issue): issue is ClaimIssue => issue.code === 'expect-false' || issue.code === 'expect-order';

/**
 * The changed asana without the claims that its body makes false. Whoever changes an asana wants it different, so nobody is asked.
 * `start` is the asana at the beginning of the gesture: what was false on the way and is true in the end is there again.
 */
export const withTrueClaims = (next: PoseSpecInput, now: PoseSpecInput, start: PoseSpecInput): PoseSpecInput => {
  if (next === now || isSame(next.figure, start.figure)) return next;
  const claims = isSame(next.expect, now.expect) ? start.expect : next.expect;
  if (claims === undefined || claims.length === 0) return next;
  const wrong = new Set(validatePose(completePose({ ...next, contact: [], expect: claims })).filter(isAboutClaim).map(({ index }) => index));
  const expect = claims.filter((_, index) => !wrong.has(index));
  return isSame(expect, next.expect) ? next : { ...next, expect };
};
