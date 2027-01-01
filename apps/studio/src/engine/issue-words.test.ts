import { BONE_IDS, ISSUE_CODES, jointName, LANDMARK_IDS, parsePose, RELATION_IDS, ROM, validatePose, type Channel, type Issue, type IssueCode } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { issueWords } from './issue-words.js';

const issuesOf = (body: string): Issue[] => validatePose(parsePose(`asanakit: 4\nkind: pose\nid: t\nname: T\n${body}`));
const joint = (text: string): string => `figure:\n  joints:\n    ${text}\n`;
const head = (text: string): string => `figure:\n  aim:\n    head: ${text}\n`;
const claim = (text: string, joints = ''): string => `expect: [{ ${text} }]\n${joints}`;
const standingAt = (height: number): string => `figure:\n  grounded: false\n  root: { position: [0, ${height}, 0] }\n`;

/** Real findings of the engine, and what a teacher reads. */
const SENTENCES: readonly (readonly [code: IssueCode, body: string, words: string])[] = [
  ['joint-range', joint('shinL: 175'), 'The left knee bends further than a knee can.'],
  ['joint-range', joint('shinL: 165'), 'The left knee bends further than most can.'],
  ['joint-range', joint('forearmR: -30'), 'The right elbow straightens further than an elbow can.'],
  ['joint-range', joint('thighR: { internalRotation: 70 }'), 'The right hip turns further than most can.'],
  ['joint-range', joint('thighR: 170'), 'The right hip moves further than a hip can.'],
  ['joint-range', joint('shinL: { twist: 40 }'), 'The left knee turns further than a knee can while it is this straight.'],
  ['joint-range', joint('shinL: { flex: 90, twist: 80 }'), 'The left knee turns further than a knee can.'],
  ['joint-range', joint('forearmL: { twist: 20 }'), 'The left forearm turns further than a forearm can.'],
  ['joint-range', joint('footL: { abduct: 40 }'), 'The left foot turns further than a foot can.'],
  ['joint-range', joint('pelvis: 45'), 'The pelvis tilts further than a pelvis can.'],
  ['joint-range', joint('thorax: 50'), 'The upper back bends further than an upper back can.'],
  ['joint-cannot', joint('forearmR: { adduct: 3 }'), 'The right elbow bends sideways, and an elbow cannot do that.'],
  ['leg-turned-out', 'shows: right\nfigure:\n  joints:\n    thighR: { flex: 90, twist: 105 }\n    shinR: 130\n',
    'The right leg is folded and turned out further than most can. Never force the knee.'],
  ['cervical-rotation', head('{ azimuth: 0, elevation: 90, twist: 105 }'), 'The neck turns further than a neck can.'],
  ['cervical-rotation', head('{ azimuth: 0, elevation: 90, twist: -95 }'), 'The neck turns further than most can.'],
  ['cervical-bend', head('{ azimuth: 0, elevation: -20 }'), 'The neck bends further than a neck can.'],
  ['cervical-bend', head('{ azimuth: 90, elevation: 10 }'), 'The neck bends further than most can without weight on it.'],
  ['below-ground', standingAt(0.3), 'A part of the body is below the floor.'],
  ['no-ground-contact', standingAt(0.9), 'The body floats above the floor.'],
  ['contact-off-ground', 'contact: [handTipR]\n', 'The fingertips of the right hand do not reach the floor.'],
  ['contact-off-ground', 'contact: [kneeL]\n', 'The left knee does not reach the floor.'],
  ['contact-off-ground', 'contact: [hipCenter]\n', 'The hips do not reach the floor.'],
  ['expect-false', claim('touch: [handTipL, kneeR]'), 'In this asana the left hand and the right knee should be closer together.'],
  ['expect-false', claim('touch: [hipJointL, hipJointR]'), 'In this asana the left and the right hip should be closer together.'],
  ['expect-false', claim('apart: [toeL, toeR], atLeast: 0.9'), 'In this asana the left and the right foot should be further apart.'],
  ['expect-false', claim('onFloor: kneeL'), 'In this asana the left knee should be closer to the floor.'],
  ['expect-false', claim('offFloor: ankleL'), 'In this asana the left ankle should be higher above the floor.'],
  ['expect-false', claim('level: [hipCenter, chest]'), 'In this asana the hips and the chest should be closer to the same height.'],
  ['expect-false', claim('stacked: [kneeL, ankleR]'), 'In this asana the left knee should be more directly above the right ankle.'],
  ['expect-false', claim('straight: kneeL', joint('shinL: 45')), 'In this asana the left knee should be straighter.'],
  ['expect-false', claim('bent: elbowR, atLeast: 90'), 'In this asana the right elbow should be bent more.'],
  ['expect-false', claim('twist: 30', joint('thorax: { twist: 12 }')), 'In this asana the chest should be turned further to the left against the hips.'],
  ['expect-false', claim('twist: -30'), 'In this asana the chest should be turned further to the right against the hips.'],
  ['expect-false', claim('faces: up'), 'In this asana the chest should face up.'],
  ['expect-order', claim('stacked: [ankleL, kneeL]'), 'In this asana the left ankle should be higher than the left knee.'],
  ['side-missing', joint('forearmL: 90'), 'Left and right are not alike in this asana, and it does not say which side this is.'],
  ['side-needless', 'shows: left\n', 'Left and right are alike in this asana, but it says that this is the left side.'],
];

describe('what is wrong with a body, in the words of a teacher', () => {
  it.each(SENTENCES)('%s: %s', (code, body, words) => {
    expect(issuesOf(body).filter((issue) => issue.code === code).map(issueWords)).toContain(words);
  });

  it('has a sentence for every code and for every relation of the engine', () => {
    expect([...new Set(SENTENCES.map(([code]) => code))].sort()).toEqual([...ISSUE_CODES].sort());
    const claims = SENTENCES.filter(([code]) => code === 'expect-false').map(([, body]) => body);
    expect(RELATION_IDS.filter((relation) => !claims.some((body) => body.includes(`{ ${relation}:`)))).toEqual([]);
  });

  it('names every joint and every point of the body without a word of the format', () => {
    const angles = BONE_IDS.flatMap((bone) => (Object.keys(ROM[bone]) as Channel[]).flatMap((channel) => [-300, 300].map((measured): Issue =>
      ({ code: 'joint-range', severity: 'error', bone, side: 'center', channel, measured, limit: 0, beyond: 300, message: '' }))));
    const points = LANDMARK_IDS.flatMap((landmark): Issue[] => [
      { code: 'contact-off-ground', severity: 'error', landmark, side: 'center', gap: 1, message: '' },
      { code: 'expect-false', severity: 'error', index: 0, claim: { onFloor: landmark }, relation: 'onFloor', measured: 1, limit: 0, message: '' },
    ]);
    for (const issue of [...angles, ...points]) expect(issueWords(issue)).toMatch(/^[A-Z][a-z ]+\.$/);
    for (const issue of angles) if (issue.code === 'joint-range') expect(issueWords(issue)).toContain(jointName(issue.bone, issue.channel));
  });

  it('claims no further turn where the figure has nothing to measure one by', () => {
    const [issue] = issuesOf(claim('twist: 30'));
    if (issue?.code !== 'expect-false') throw new Error('no such finding');
    expect(issueWords({ ...issue, measured: null })).toBe('In this asana the chest should be turned to the left against the hips.');
  });
});
