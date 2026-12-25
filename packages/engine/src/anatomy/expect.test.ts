import { describe, expect, test } from 'vitest';
import { mirrorPose, parsePose, type PoseSpec } from '../format/index.js';
import type { Issue } from './issue.js';
import { validatePose } from './validate.js';

/** Figures that are easy to picture, with what is measured on them. All lengths are statures. */
const STANDING = '';
const LYING_ON_THE_BACK = 'root: { pitch: -90 }';
const LYING_ON_THE_FRONT = 'root: { pitch: 90 }';
/** A seat with a level left thigh: the knee is as high as the hip joint. */
const LEFT_KNEE_UP = 'joints: { thighL: 90, shinL: 90 }';
const leaning = (pitch: number): string => `root: { pitch: ${pitch} }`;
const kneeBent = (degrees: number): string => `joints: { shinL: ${degrees} }`;
const elbowBent = (degrees: number): string => `joints: { forearmL: ${degrees} }`;
const chestTurned = (degrees: number): string => `joints: { thorax: { twist: ${degrees} } }`;

const poseOf = (claim: string, figure: string): PoseSpec =>
  parsePose(`asanakit: 3\nkind: pose\nid: x\nname: X\nexpect: [{ ${claim} }]\nfigure: { ${figure} }\n`);

const claimsIn = (pose: PoseSpec): Issue[] => validatePose(pose).filter(({ code }) => code.startsWith('expect-'));

/** The claim, the figure, and whether the claim holds on it. */
type Example = readonly [claim: string, figure: string, holds: boolean];

const EXAMPLES: readonly Example[] = [
  // The hip joints of the rig are 0.17 apart.
  ['touch: [hipJointL, hipJointR], within: 0.18', STANDING, true],
  ['touch: [hipJointL, hipJointR], within: 0.17', STANDING, true],
  ['touch: [hipJointL, hipJointR], within: 0.16', STANDING, false],
  ['touch: [hipJointL, hipJointR]', STANDING, false],
  ['apart: [hipJointL, hipJointR], atLeast: 0.17', STANDING, true],
  ['apart: [hipJointL, hipJointR], atLeast: 0.18', STANDING, false],
  ['onFloor: toeL', STANDING, true],
  ['onFloor: kneeL', STANDING, false],
  ['onFloor: kneeL, within: 0.3', STANDING, true],
  ['onFloor: kneeL', 'grounded: false, root: { position: [0, 0.1, 0] }', false],
  ['offFloor: kneeL', STANDING, true],
  ['offFloor: ankleL', STANDING, false],
  ['offFloor: ankleL, atLeast: 0.02', STANDING, true],
  ['offFloor: kneeL, atLeast: 0.4', STANDING, false],
  // Far away from the floor, but below it.
  ['offFloor: kneeL', 'grounded: false, root: { position: [0, 0, 0] }', false],
  ['level: [kneeL, kneeR]', STANDING, true],
  ['level: [kneeL, kneeR]', LEFT_KNEE_UP, false],
  ['level: [kneeL, kneeR], within: 0.25', LEFT_KNEE_UP, true],
  ['stacked: [kneeL, ankleL]', STANDING, true],
  ['stacked: [ankleL, kneeL]', STANDING, false],
  ['stacked: [kneeL, ankleR]', STANDING, false],
  ['stacked: [kneeL, ankleR], within: 0.18', STANDING, true],
  ['stacked: [kneeL, kneeR], within: 0.18', STANDING, false],
  ['straight: kneeL', kneeBent(10), true],
  ['straight: kneeL', kneeBent(11), false],
  ['straight: kneeL', kneeBent(-8), true],
  ['straight: kneeL, within: 3', kneeBent(4), false],
  ['straight: elbowL, within: 20', elbowBent(19), true],
  ['bent: kneeL', kneeBent(30), true],
  ['bent: kneeL', kneeBent(29), false],
  ['bent: kneeL', 'joints: { shinR: 90 }', false],
  ['bent: elbowL, atLeast: 90', elbowBent(91), true],
  ['bent: elbowL, atLeast: 90', elbowBent(89), false],
  ['twist: 30', chestTurned(31), true],
  ['twist: 30', chestTurned(29), false],
  ['twist: 30', chestTurned(-31), false],
  ['twist: -30', chestTurned(-31), true],
  ['twist: -30', chestTurned(-29), false],
  ['twist: 20', `root: { pitch: 70, yaw: 50 }, ${chestTurned(25)}`, true],
  ['faces: up', LYING_ON_THE_BACK, true],
  ['faces: down', LYING_ON_THE_BACK, false],
  ['faces: down', LYING_ON_THE_FRONT, true],
  ['faces: up', LYING_ON_THE_FRONT, false],
  ['faces: up', STANDING, false],
  ['faces: down', STANDING, false],
  ['faces: down', leaning(46), true],
  ['faces: down', leaning(44), false],
];

describe('a claim about the figure', () => {
  test.each(EXAMPLES)('%s on { %s }: %s', (claim, figure, holds) => {
    expect(claimsIn(poseOf(claim, figure)).map(({ message }) => message)).toHaveLength(holds ? 0 : 1);
  });

  test.each(EXAMPLES)('%s on { %s } is as true on the other side', (claim, figure, holds) => {
    expect(claimsIn(mirrorPose(poseOf(claim, figure)))).toHaveLength(holds ? 0 : 1);
  });

  test('every false one is reported, with its place in the list, and the true ones are not', () => {
    const pose = parsePose(`asanakit: 3
kind: pose
id: x
name: X
expect:
  - { onFloor: kneeL }
  - { onFloor: toeL }
  - { bent: kneeL }
`);
    expect(claimsIn(pose)).toMatchObject([
      { code: 'expect-false', severity: 'error', index: 0, relation: 'onFloor', limit: 0.035 },
      { code: 'expect-false', severity: 'error', index: 2, relation: 'bent', measured: 0, limit: 30 },
    ]);
  });

  test('a length grows with the scale of the figure, an angle does not', () => {
    const twice = (claim: string, joints = ''): number => claimsIn(poseOf(claim, `root: { scale: 2 }, joints: { ${joints} }`)).length;
    expect(twice('touch: [hipJointL, hipJointR], within: 0.17')).toBe(0);
    expect(twice('apart: [hipJointL, hipJointR], atLeast: 0.18')).toBe(1);
    expect(twice('bent: kneeL', 'shinL: 29')).toBe(1);
    expect(twice('bent: kneeL', 'shinL: 31')).toBe(0);
  });
});

describe('the front of the trunk', () => {
  test('belongs to the chest: hips and legs turned aside do not change what a body on its back faces', () => {
    const turned = 'root: { pitch: -90 }, joints: { pelvis: { twist: 60 }, thorax: { twist: -60 } }';
    expect(claimsIn(poseOf('faces: up', turned))).toEqual([]);
  });
});
