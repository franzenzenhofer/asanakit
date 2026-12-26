import { dragLandmark, mirrorPose, parseAuthoredPose, solvePose, validatePose, completePose, type LandmarkId, type PoseSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { bundledText } from '../../tests/store-documents.js';
import { checkBody, withBody, type BodyAnswer } from './body-check.js';
import { libraryPoses } from './library.js';

const written = (body: string): PoseSpecInput => parseAuthoredPose(`asanakit: 3\nkind: pose\nid: t\nname: T\n${body}`);
const bundled = (id: string): PoseSpecInput => parseAuthoredPose(bundledText(id));
const check = (pose: PoseSpecInput, base?: PoseSpecInput): BodyAnswer => checkBody({ pose, base, looksAt: undefined, wantsFixes: true });
const wordsOf = ({ findings }: BodyAnswer): string[] => findings.map(({ words }) => words);
const labelsOf = ({ fixes = [] }: BodyAnswer): string[] => fixes.map(({ label }) => label);

/** The asana after a tap on this command. */
const after = (pose: PoseSpecInput, label: string): PoseSpecInput => {
  const fix = check(pose).fixes?.find((one) => one.label === label);
  if (fix === undefined) throw new Error(`no "${label}"`);
  return withBody(pose, fix.body);
};

const lifted = (id: string, landmark: 'handTipL' | 'toeL', by: number): PoseSpecInput => {
  const pose = bundled(id);
  const [x, y, z] = solvePose(completePose(pose)).landmarks[landmark];
  const planted = (pose.contact ?? []).filter((point): point is Exclude<LandmarkId, typeof landmark> => point !== landmark);
  let next = pose;
  for (let turn = 0; turn < 12; turn += 1) next = dragLandmark(next, landmark, [x, y + by, z], { planted });
  return next;
};

describe('the body check', () => {
  it('has nothing to say about an asana of the Library that nobody changed, also when it is mirrored', () => {
    const talking = libraryPoses().filter(({ pose }) => check(pose, pose).findings.length > 0 || check(mirrorPose(pose), pose).findings.length > 0);
    expect(talking.map(({ pose }) => pose.id)).toEqual([]);
  });

  it('says it when a joint goes further than in the original, or when there is no original', () => {
    const lotus = libraryPoses().find(({ pose }) => validatePose(pose).some((issue) => issue.code === 'joint-range'));
    if (lotus === undefined) throw new Error('every asana of the Library is within every range by now');
    expect(check(lotus.pose).findings.length).toBeGreaterThan(0);
    const more = written('figure:\n  joints:\n    shinL: 168\n');
    expect(wordsOf(check(more, written('figure:\n  joints:\n    shinL: 164\n')))).toContain('The left knee bends further than most can.');
    expect(wordsOf(check(more, more))).not.toContain('The left knee bends further than most can.');
  });

  it('puts what no body can do before what few can', () => {
    const [first, ...more] = wordsOf(check(written('shows: left\nfigure:\n  joints: { forearmL: 160, shinL: 175 }\n')));
    expect([first, ...more]).toEqual(['The left knee bends further than a knee can.', 'The left elbow bends further than most can.']);
  });

  it('brings a joint back, and then there is nothing to say', () => {
    const pose = written('shows: left\nfigure:\n  joints: { shinL: 175 }\n');
    expect(labelsOf(check(pose))).toEqual(['Limit it']);
    const next = after(pose, 'Limit it');
    expect(next.figure?.joints?.shinL).toBe(160);
    expect(wordsOf(check(next))).toEqual([]);
  });

  it('speaks of a hand that is off the floor as a whole, and reaches down with it', () => {
    const pose = lifted('adho-mukha-svanasana', 'handTipL', 0.2);
    expect(wordsOf(check(pose))[0]).toBe('The left hand does not reach the floor.');
    expect(labelsOf(check(pose))).toEqual(['Reach down', 'Let it float']);
    const down = after(pose, 'Reach down');
    expect(validatePose(completePose(down)).filter(({ code }) => code === 'contact-off-ground')).toEqual([]);
    const floating = after(pose, 'Let it float');
    expect(floating.contact).not.toContain('handTipL');
    expect(floating.figure).toEqual(pose.figure);
    expect(wordsOf(check(floating))).not.toContain('The left hand does not reach the floor.');
  });

  it('makes one finding of the two points of a hand or a foot, and names the toes when only they are up', () => {
    const both = { ...lifted('adho-mukha-svanasana', 'handTipL', 0.2), contact: ['wristL', 'handTipL'] as LandmarkId[] };
    expect(wordsOf(check(both)).filter((words) => words.includes('left hand does not'))).toHaveLength(1);
    expect(after(both, 'Let it float').contact).toEqual([]);
    const heel = written('shows: left\ncontact: [ankleL, toeL, toeR]\nfigure:\n  joints: { footL: 40 }\n');
    expect(wordsOf(check(heel))).toEqual(['The toes of the left foot do not reach the floor.']);
  });

  it('offers no way down to a part that is no hand and no foot', () => {
    expect(labelsOf(check(written('contact: [hipCenter]\n')))).toEqual(['Let it float']);
  });

  it('takes the side out when a joint that comes back makes both sides alike', () => {
    const pose = written('shows: left\nfigure:\n  joints: { shinL: 175, shinR: 160 }\n');
    const next = after(pose, 'Limit it');
    expect(next).not.toHaveProperty('shows');
    expect(wordsOf(check(next))).toEqual([]);
  });

  it('says it of the right hand too', () => {
    const pose = mirrorPose(lifted('adho-mukha-svanasana', 'handTipL', 0.2));
    expect(wordsOf(check(pose))[0]).toBe('The right hand does not reach the floor.');
  });

  it('puts a body that floats, or that is in the floor, on the floor, and speaks of hands and feet only then', () => {
    for (const [height, words] of [[0.9, 'The body floats above the floor.'], [0.3, 'A part of the body is below the floor.']] as const) {
      const pose = written(`contact: [handTipL]\nfigure:\n  grounded: false\n  root: { position: [0, ${height}, 0] }\n`);
      expect(wordsOf(check(pose))).toEqual([words]);
      expect(wordsOf(check(after(pose, 'Put it on the floor')))).toEqual(['The left hand does not reach the floor.']);
    }
  });

  it('lets the teacher leave out what the asana asks for, one thing at a time', () => {
    const pose = written('expect: [{ onFloor: kneeL }, { bent: elbowR }]\n');
    const next = after(pose, 'Leave it so');
    expect(next.expect).toEqual([{ bent: 'elbowR' }]);
    expect(after(next, 'Leave it so').expect).toEqual([]);
  });

  it('asks which side it is, and takes a side out that is not there', () => {
    const pose = written('figure:\n  joints: { forearmL: 90 }\n');
    expect(labelsOf(check(pose))).toEqual(['Left side', 'Right side']);
    expect(after(pose, 'Right side').shows).toBe('right');
    expect(after(written('shows: left\n'), 'Take that out')).not.toHaveProperty('shows');
  });

  it('works fixes out for the finding somebody looks at, and only when they are wanted', () => {
    const pose = written('expect: [{ onFloor: kneeL }, { bent: elbowR }]\n');
    const { findings, fixes } = checkBody({ pose, base: undefined, looksAt: undefined, wantsFixes: false });
    expect(fixes).toBeUndefined();
    const second = checkBody({ pose, base: undefined, looksAt: findings[1]?.key, wantsFixes: true });
    expect(second.at).toBe(1);
    expect(second.fixes?.[0]?.body.expect).toEqual([{ onFloor: 'kneeL' }]);
    expect(checkBody({ pose, base: undefined, looksAt: 'gone', wantsFixes: false }).at).toBe(0);
  });
});
