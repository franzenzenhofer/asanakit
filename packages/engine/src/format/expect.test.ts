import { describe, expect, test } from 'vitest';
import { FormatError, mirrorPose, parseAuthoredPose, parsePose, serializePose, type PoseSpec } from './index.js';

const withClaim = (claim: string): string => `asanakit: 4\nkind: pose\nid: x\nname: X\nexpect:\n  - { ${claim} }\n`;

const problemsOf = (claim: string): string[] => {
  try {
    parsePose(withClaim(claim), 'x.pose.yaml');
  } catch (error) {
    if (error instanceof FormatError) return error.problems.map(({ message }) => message);
    throw error;
  }
  return [];
};

const ALL = [
  { touch: ['ankleL', 'hipJointR'], within: 0.14 },
  { apart: ['ankleL', 'ankleR'], atLeast: 0.6 },
  { onFloor: 'kneeL', within: 0.07 },
  { offFloor: 'hipCenter', atLeast: 0.15 },
  { level: ['hipCenter', 'chest'] },
  { stacked: ['kneeR', 'ankleR'] },
  { straight: 'kneeR', within: 5 },
  { bent: 'elbowL', atLeast: 90 },
  { twist: 30 },
  { faces: 'up' },
  { forward: ['ankleL', 'toeL'] },
  { backward: ['hipJointL', 'kneeR'], within: 30 },
  { leftward: ['hipJointL', 'ankleL'] },
  { rightward: ['hipJointR', 'ankleR'], within: 15 },
];

const MIRRORED = [
  { touch: ['ankleR', 'hipJointL'], within: 0.14 },
  { apart: ['ankleR', 'ankleL'], atLeast: 0.6 },
  { onFloor: 'kneeR', within: 0.07 },
  { offFloor: 'hipCenter', atLeast: 0.15 },
  { level: ['hipCenter', 'chest'] },
  { stacked: ['kneeL', 'ankleL'] },
  { straight: 'kneeL', within: 5 },
  { bent: 'elbowR', atLeast: 90 },
  { twist: -30 },
  { faces: 'up' },
  { forward: ['ankleR', 'toeR'] },
  { backward: ['hipJointR', 'kneeL'], within: 30 },
  { rightward: ['hipJointR', 'ankleR'] },
  { leftward: ['hipJointL', 'ankleL'], within: 15 },
];

const poseWith = (claims: unknown): PoseSpec => parsePose(JSON.stringify({ asanakit: 4, kind: 'pose', id: 'x', name: 'X', expect: claims }));

describe('expect', () => {
  test('is a list of relations, empty when the pose says nothing', () => {
    expect(parsePose('asanakit: 4\nkind: pose\nid: x\nname: X\n').expect).toEqual([]);
    expect(poseWith(ALL).expect).toEqual(ALL);
  });

  test('is written as it was read', () => {
    expect(parseAuthoredPose(serializePose(poseWith(ALL))).expect).toEqual(ALL);
  });

  test('is mirrored with the pose, and twice gives the same', () => {
    expect(mirrorPose(poseWith(ALL)).expect).toEqual(MIRRORED);
    expect(mirrorPose(mirrorPose(poseWith(ALL)))).toEqual(poseWith(ALL));
  });

  test('keeps the keys of other programs when it is mirrored', () => {
    const claims = [{ onFloor: 'kneeL', 'x-noteL': 'kneeL' }];
    expect(mirrorPose(poseWith(claims)).expect).toEqual([{ onFloor: 'kneeR', 'x-noteL': 'kneeL' }]);
  });
});

describe('an entry of expect that says too little, too much or nothing', () => {
  test.each([
    ['within: 0.1', 'expect.0 (line 6): an entry needs one relation: touch, apart, onFloor, offFloor, level, stacked, straight, bent, twist, faces, forward, backward, leftward, rightward'],
    ['forward: [toeL, ankleL], within: 0.05', 'expect.0.within (line 6): this must be a number from 1 to 180, not 0.05'],
    ['touch: [toeL, toeR], twist: 30', 'expect.0 (line 6): "touch" and "twist" are two relations; give each an entry of its own'],
    ['touch: [toeL, toeR], atLeast: 0.1', 'expect.0.atLeast (line 6): "touch" has no "atLeast"; its limit is "within"'],
    ['twist: 30, within: 5', 'expect.0.within (line 6): "twist" has no "within"; it takes no limit'],
    ['apart: [toeL, toeR]', 'expect.0.atLeast (line 6): this is missing; it must be a number of 0.0001 or more'],
    ['level: [kneeL, kneeL]', 'expect.0.level (line 6): "kneeL" stands here twice; a relation is between two different landmarks'],
    ['twist: 0', 'expect.0.twist (line 6): a twist of 0 has no side; give at least so many degrees, positive to the figure\'s left and negative to its right'],
    ['twist: 0.0000001', 'expect.0.twist (line 6): a twist of 0 has no side; give at least so many degrees, positive to the figure\'s left and negative to its right'],
    ['bent: kneeL, atLeast: 0.4', 'expect.0.atLeast (line 6): this must be a number from 1 to 180, not 0.4'],
    ['straight: kneeL, within: 0.05', 'expect.0.within (line 6): this must be a number from 1 to 180, not 0.05'],
    ['straight: hipCenter', 'expect.0.straight (line 6): there is no "hipCenter" here; allowed: with L or R at the end knee, elbow'],
    ['touch: [toeL]', 'expect.0.touch (line 6): this must be a list of two, each one of these words: hipCenter, waist,'],
    ['touch: [toeL]', 'shoulder, elbow, wrist, handTip, hipJoint, knee, ankle, toe, and it has 1'],
    ['touch: toeL', 'knee, ankle, toe, not the text "toeL"'],
  ])('%s', (claim, message) => {
    const problems = problemsOf(claim);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(message);
  });
});
