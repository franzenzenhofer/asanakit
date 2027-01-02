import { describe, expect, test } from 'vitest';
import { ISSUE_CODES, type Issue, type IssueCode } from './issue.js';
import { validatePose } from './validate.js';
import { parsePose } from '../format/index.js';

const issuesOf = (body: string): Issue[] => validatePose(parsePose(`asanakit: 4\nkind: pose\nid: t\nname: T\n${body}`, 't.pose.yaml'));

const joint = (text: string): string => `figure:\n  joints:\n    ${text}\n`;
const head = (text: string): string => `figure:\n  aim:\n    head: ${text}\n`;
const standingAt = (height: number): string => `figure:\n  grounded: false\n  root: { position: [0, ${height}, 0] }\n`;

interface Example {
  readonly code: IssueCode;
  readonly body: string;
  readonly data: Record<string, unknown>;
  readonly message: string;
}

/** What each finding measures, and the sentence lint prints for it. */
const EXAMPLES: readonly Example[] = [
  {
    code: 'joint-range',
    body: joint('shinL: 175'),
    data: { severity: 'error', bone: 'shinL', side: 'left', channel: 'flex', measured: 175, limit: 160, beyond: 15 },
    message:
      'left knee ("shinL"): flexion of 175° is far outside the range of a trained body, 8° extension to 160° flexion.',
  },
  {
    code: 'joint-range',
    body: joint('thighR: { internalRotation: 70 }'),
    data: { severity: 'warning', bone: 'thighR', side: 'right', channel: 'twist', measured: -70, limit: -65, beyond: 5 },
    message:
      'right hip ("thighR"): internal rotation of 70° is outside the range of a trained body, 65° internal rotation to 75° external rotation.',
  },
  {
    code: 'joint-range',
    body: joint('clavicleL: { flex: 25 }'),
    data: { severity: 'warning', bone: 'clavicleL', side: 'left', channel: 'flex', measured: 25, limit: 20, beyond: 5 },
    message:
      'left collarbone ("clavicleL"): protraction of 25° is outside the range of a trained body, 20° retraction to 20° protraction.',
  },
  {
    code: 'joint-range',
    body: joint('hipR: { abduct: 35 }'),
    data: { severity: 'error', bone: 'hipR', side: 'right', channel: 'abduct', measured: 35, limit: 20, beyond: 15 },
    message:
      'right hip bone ("hipR"): elevation of 35° is far outside the range of a trained body, 20° depression to 20° elevation.',
  },
  {
    code: 'joint-cannot',
    body: joint('forearmR: { adduct: 3 }'),
    data: { severity: 'error', bone: 'forearmR', side: 'right', channel: 'abduct', measured: -3, limit: 0, beyond: 3 },
    message:
      'right elbow ("forearmR"): "abduct" is -3°, but this joint cannot move that way. It has flexion / extension and supination / pronation.',
  },
  {
    code: 'leg-turned-out',
    body: `shows: left\n${joint('{ thighL: { flex: 90, twist: 106.2 }, shinL: 130 }').replace('joints:\n    ', 'joints: ')}`,
    data: { severity: 'warning', bone: 'thighL', side: 'left', channel: 'twist', measured: 106.2, limit: 75, beyond: 31.2 },
    message:
      'left hip ("thighL"): the folded leg is turned out 106.2°, and a hip alone turns out 75° at most. The knee and the ankle have to give the rest, as in Lotus, up to 115° in all. Few legs do that, so never force the knee.',
  },
  {
    code: 'cervical-rotation',
    body: head('{ azimuth: 0, elevation: 90, twist: 105 }'),
    data: { severity: 'error', bone: 'neck', side: 'center', channel: 'twist', measured: 105, limit: 90, beyond: 15 },
    message:
      'The head is turned 105° from the chest, far outside the 90° a trained neck reaches. Turn the upper back with it, or turn the head less.',
  },
  {
    code: 'cervical-rotation',
    body: head('{ azimuth: 0, elevation: 90, twist: -95 }'),
    data: { severity: 'warning', bone: 'neck', side: 'center', channel: 'twist', measured: -95, limit: -90, beyond: 5 },
    message:
      'The head is turned 95° from the chest, outside the 90° a trained neck reaches. Turn the upper back with it, or turn the head less.',
  },
  {
    code: 'cervical-bend',
    body: head('{ azimuth: 0, elevation: -20 }'),
    data: { severity: 'error', bone: 'neck', side: 'center', channel: 'flex', measured: 110, limit: 70, beyond: 40 },
    message:
      'The head is bent 110° forward on the chest, far outside the 70° a trained neck reaches. Let the upper back share the curve, or lift the head. In a shoulderstand or plough, raise the shoulders on folded blankets or let the trunk slant.',
  },
  {
    code: 'cervical-bend',
    body: head('{ azimuth: 180, elevation: -20 }'),
    data: { severity: 'error', bone: 'neck', side: 'center', channel: 'flex', measured: -110, limit: -85, beyond: 25 },
    message:
      'The head is bent 110° back on the chest, far outside the 85° a trained neck reaches. Arch the upper back and let the ribcage carry the curve, not the neck.',
  },
  {
    code: 'cervical-bend',
    body: head('{ azimuth: 90, elevation: 10 }'),
    data: { severity: 'warning', bone: 'neck', side: 'center', channel: 'abduct', measured: 80, limit: 55, beyond: 25 },
    message:
      'The head is bent 80° sideways on the chest, outside the 55° a trained neck reaches. Let the upper back lean with it.',
  },
  {
    code: 'cervical-bend',
    body: head('{ azimuth: -90, elevation: 10 }'),
    data: { severity: 'warning', bone: 'neck', side: 'center', channel: 'abduct', measured: -80, limit: -55, beyond: 25 },
    message:
      'The head is bent 80° sideways on the chest, outside the 55° a trained neck reaches. Let the upper back lean with it.',
  },
  {
    code: 'below-ground',
    body: standingAt(0.3),
    data: { severity: 'error', landmark: 'toeL', side: 'left', gap: 0.221 },
    message: 'The figure sinks 0.22 below the ground plane. Raise it, or set "grounded: true".',
  },
  {
    code: 'no-ground-contact',
    body: standingAt(0.9),
    data: { severity: 'error', landmark: 'toeL', side: 'left', gap: 0.379 },
    message: 'The figure floats 0.38 above the ground plane and touches nothing.',
  },
  {
    code: 'contact-off-ground',
    body: 'contact: [handTipR]\n',
    data: { severity: 'error', landmark: 'handTipR', side: 'right', gap: 0.413 },
    message: '"handTipR" is declared as a contact point but sits 0.41 above the ground.',
  },
  {
    code: 'expect-false',
    body: 'expect: [{ touch: [hipJointL, hipJointR] }]\n',
    data: { severity: 'error', index: 0, claim: { touch: ['hipJointL', 'hipJointR'] }, relation: 'touch', measured: 0.123, limit: 0.05 },
    message:
      '"expect.0" is false, touch: [hipJointL, hipJointR]. In the figure they are 0.12 apart, and at most 0.05 is allowed.',
  },
  {
    code: 'expect-false',
    body: 'expect: [{ apart: [hipJointL, hipJointR], atLeast: 0.124 }]\n',
    data: {
      severity: 'error', index: 0, claim: { apart: ['hipJointL', 'hipJointR'], atLeast: 0.124 }, relation: 'apart', measured: 0.123, limit: 0.124,
    },
    message:
      '"expect.0" is false, apart: [hipJointL, hipJointR]. In the figure they are 0.123 apart, and at least 0.124 is needed.',
  },
  {
    code: 'expect-false',
    body: 'expect: [{ onFloor: kneeL, within: 0.01 }]\n',
    data: { severity: 'error', index: 0, claim: { onFloor: 'kneeL', within: 0.01 }, relation: 'onFloor', measured: 0.247, limit: 0.01 },
    message: '"expect.0" is false, onFloor: kneeL. In the figure it is 0.25 away from the floor, and at most 0.01 is allowed.',
  },
  {
    code: 'expect-false',
    body: 'expect: [{ offFloor: ankleL }]\n',
    data: { severity: 'error', index: 0, claim: { offFloor: 'ankleL' }, relation: 'offFloor', measured: 0, limit: 0.05 },
    message: '"expect.0" is false, offFloor: ankleL. In the figure its height is 0, and at least 0.05 is needed.',
  },
  {
    code: 'expect-false',
    body: 'expect: [{ level: [hipCenter, chest] }]\n',
    data: { severity: 'error', index: 0, claim: { level: ['hipCenter', 'chest'] }, relation: 'level', measured: 0.27, limit: 0.03 },
    message: '"expect.0" is false, level: [hipCenter, chest]. In the figure their heights differ by 0.27, and at most 0.03 is allowed.',
  },
  {
    code: 'expect-false',
    body: 'expect: [{ stacked: [kneeL, ankleR] }]\n',
    data: { severity: 'error', index: 0, claim: { stacked: ['kneeL', 'ankleR'] }, relation: 'stacked', measured: 0.123, limit: 0.05 },
    message: '"expect.0" is false, stacked: [kneeL, ankleR]. In the figure seen from above they are 0.12 apart, and at most 0.05 is allowed.',
  },
  {
    code: 'expect-false',
    body: `expect: [{ straight: kneeL }]\n${joint('shinL: 45')}`,
    data: { severity: 'error', index: 0, claim: { straight: 'kneeL' }, relation: 'straight', measured: 45, limit: 10 },
    message: '"expect.0" is false, straight: kneeL. In the figure it is bent 45°, and at most 10° is allowed.',
  },
  {
    code: 'expect-false',
    body: 'expect: [{ bent: elbowR, atLeast: 90 }]\n',
    data: { severity: 'error', index: 0, claim: { bent: 'elbowR', atLeast: 90 }, relation: 'bent', measured: 0, limit: 90 },
    message: '"expect.0" is false, bent: elbowR. In the figure it is bent 0°, and at least 90° is needed.',
  },
  {
    code: 'expect-false',
    body: `expect: [{ twist: 30 }]\n${joint('thorax: { twist: -12 }')}`,
    data: { severity: 'error', index: 0, claim: { twist: 30 }, relation: 'twist', measured: -12, limit: 30 },
    message:
      '"expect.0" is false, twist: 30. In the figure the shoulders are turned 12° to the right against the hips, and at least 30° to the left is needed.',
  },
  {
    code: 'expect-false',
    body: 'expect: [{ faces: up }]\n',
    data: { severity: 'error', index: 0, claim: { faces: 'up' }, relation: 'faces', measured: 90, limit: 45 },
    message: '"expect.0" is false, faces: up. In the figure the front of the trunk is 90° away from that, and at most 45° is allowed.',
  },
  {
    code: 'expect-false',
    body: 'expect: [{ rightward: [ankleL, toeL] }]\n',
    data: { severity: 'error', index: 0, claim: { rightward: ['ankleL', 'toeL'] }, relation: 'rightward', measured: 90, limit: 20 },
    message: '"expect.0" is false, rightward: [ankleL, toeL]. In the figure seen from above that way is 90° off, and at most 20° is allowed.',
  },
  {
    code: 'expect-false',
    body: 'expect: [{ forward: [hipJointL, kneeL] }]\n',
    data: { severity: 'error', index: 0, claim: { forward: ['hipJointL', 'kneeL'] }, relation: 'forward', measured: null, limit: 20 },
    message: '"expect.0" is false, forward: [hipJointL, kneeL]. In the figure the one is straight over the other, so it goes no way.',
  },
  {
    code: 'expect-order',
    body: 'expect: [{ stacked: [ankleL, kneeL] }]\n',
    data: { severity: 'error', index: 0, claim: { stacked: ['ankleL', 'kneeL'] }, upper: 'ankleL', lower: 'kneeL', drop: 0.245 },
    message: '"expect.0" is false, stacked: [ankleL, kneeL]. In the figure "ankleL" is 0.24 below "kneeL", and it must be above it.',
  },
  {
    code: 'expect-order',
    body: 'expect: [{ stacked: [kneeR, kneeL] }]\n',
    data: { severity: 'error', index: 0, claim: { stacked: ['kneeR', 'kneeL'] }, upper: 'kneeR', lower: 'kneeL', drop: 0 },
    message: '"expect.0" is false, stacked: [kneeR, kneeL]. In the figure "kneeR" is as high as "kneeL", and it must be above it.',
  },
  {
    code: 'side-missing',
    body: joint('forearmL: 90'),
    data: { severity: 'error', landmark: 'handTipL', side: 'left', distance: 0.283 },
    message:
      'The figure is not the same on both sides ("handTipL" is 0.28 away from its mirror image), so the pose must say which side it shows. Add "shows: left" or "shows: right".',
  },
  {
    code: 'side-needless',
    body: 'shows: left\n',
    data: { severity: 'error', shows: 'left' },
    message: 'The figure is the same on both sides, so it cannot show one of them. Take out "shows: left".',
  },
];

/** Numbers of a solved skeleton are floats, so they are compared to a thousandth. */
const rounded = (value: unknown): unknown => (typeof value === 'number' ? Math.round(value * 1000) / 1000 : value);

const dataOf = (issue: Issue): Record<string, unknown> =>
  Object.fromEntries(Object.entries(issue).map(([key, value]) => [key, rounded(value)]));

describe('an issue is data first, and its sentence is made from that data', () => {
  test.each(EXAMPLES)('$code: $body', ({ code, body, data, message }) => {
    const found = issuesOf(body).filter((issue) => issue.code === code);
    expect(found.map(dataOf)).toEqual([{ code, ...data, message }]);
  });

  test('every code of the exported list is raised above, and no other', () => {
    expect([...new Set(EXAMPLES.map((example) => example.code))].sort()).toEqual([...ISSUE_CODES].sort());
  });

  test('no code is listed twice', () => {
    expect(new Set(ISSUE_CODES).size).toBe(ISSUE_CODES.length);
  });

  test('the knee of an aimed shin is measured, and has the same data as a written angle', () => {
    const [issue] = issuesOf(
      'figure:\n  aim:\n    thighL: { azimuth: 0, elevation: -90 }\n    shinL: { azimuth: 0, elevation: -40 }\n',
    );
    expect(issue && dataOf(issue)).toMatchObject({ code: 'joint-range', bone: 'shinL', measured: -50, limit: -8, beyond: 42 });
  });
});
