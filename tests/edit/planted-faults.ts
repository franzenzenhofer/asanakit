/** What the tests of both one-tap fixes ask of a repaired pose, and of an answer that there is no fix. */
import { expect } from 'vitest';
import {
  completePose, parseAuthoredPose, serializePose, solvePose, validatePose, type Issue, type PoseFix, type PoseSpecInput,
} from '@franzenzenhofer/asanakit-engine';

export const issuesOf = (pose: PoseSpecInput): readonly Issue[] => validatePose(completePose(pose));

/** Written a second time on purpose: what the engine calls the same finding must hold here too. */
const nameOf = (issue: Issue): string =>
  [issue.code, issue.severity, 'bone' in issue ? `${issue.bone} ${issue.channel}` : '', 'index' in issue ? issue.index : '',
    issue.code === 'contact-off-ground' ? issue.landmark : ''].join(' ');

/**
 * A repaired pose has the planted fault no more, no finding it did not have, and is the same after it was written and read.
 * What is not repaired says why.
 */
export const expectHonest = (fix: PoseFix, planted: readonly Issue[], isPlanted: (issue: Issue) => boolean): void => {
  if (!fix.fixed) {
    expect(['out-of-reach', 'new-fault']).toContain(fix.reason);
    expect(fix.raised.length > 0).toBe(fix.reason === 'new-fault');
    return;
  }
  const known = planted.filter((issue) => !isPlanted(issue)).map(nameOf);
  expect(issuesOf(fix.pose).map(nameOf).filter((name) => !known.includes(name))).toEqual([]);
  const read = parseAuthoredPose(serializePose(fix.pose), 'fixed.pose.yaml');
  expect(solvePose(completePose(read))).toEqual(solvePose(completePose(fix.pose)));
};
