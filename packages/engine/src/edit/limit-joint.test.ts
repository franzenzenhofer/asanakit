import { describe, expect, it } from 'vitest';
import type { BoneId, LandmarkId } from '../core/types.js';
import { len3, sub3, type Vec3 } from '../core/vec3.js';
import { completePose, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { blankPose } from './blank.js';
import { aimBone, setJoint } from './bone.js';
import { issuesOf, type PoseFix } from './fix.js';
import { limitJoint } from './limit-joint.js';

const FEET: readonly LandmarkId[] = ['ankleL', 'toeL', 'ankleR', 'toeR'];

const at = (pose: PoseSpecInput, landmark: LandmarkId): Vec3 => solvePose(completePose(pose)).landmarks[landmark];
const distance = (a: Vec3, b: Vec3): number => len3(sub3(a, b));

/** The repaired pose, or the reason in the message of a failing test. */
const repaired = (fix: PoseFix): PoseSpecInput => {
  if (!fix.fixed) throw new Error(`not fixed: ${fix.reason} ${fix.raised.map(({ message }) => message).join(' ')}`);
  return fix.pose;
};

const faults = (pose: PoseSpecInput): readonly string[] => issuesOf(pose).map((issue) =>
  [issue.code, 'bone' in issue ? issue.bone : '', 'landmark' in issue ? issue.landmark : ''].join(' ').trim());

/** Standing on both feet, with a side to show, so that lint has nothing to say about one foot in the air but the foot. */
const standing = (): PoseSpecInput => ({ ...blankPose(), contact: [...FEET], shows: 'left' });

describe('limitJoint', () => {
  /** The left leg lifted and bent, by directions. */
  const legUp = (shin: number): PoseSpecInput => aimBone(aimBone(aimBone({ ...standing(), contact: ['toeR'] },
    'thighL', { azimuth: 0, elevation: -20 }), 'shinL', { azimuth: 180, elevation: shin }), 'footL', { azimuth: 180, elevation: shin });

  it('sets a written angle to the end of its range and leaves the others', () => {
    const pose = setJoint(setJoint({ ...standing(), contact: ['toeR'] }, 'thighL', 'flex', 170), 'thighL', 'abduct', 12);
    const next = repaired(limitJoint(pose, 'thighL'));
    expect(next.figure?.joints).toEqual({ thighL: { flex: 145, abduct: 12 } });
  });

  it('takes away a movement the joint does not have', () => {
    const pose = setJoint(setJoint({ ...standing(), contact: ['toeR'] }, 'shinL', 'flex', 40), 'shinL', 'abduct', 15);
    expect(repaired(limitJoint(pose, 'shinL')).figure?.joints).toEqual({ shinL: 40 });
  });

  it('keeps a direction a direction, in whole degrees and without a twist', () => {
    const pose = legUp(8);
    expect(faults(pose)).toContain('joint-range shinL');
    const next = repaired(limitJoint(pose, 'shinL'));
    expect(faults(next)).toEqual([]);
    expect(next.figure?.joints ?? {}).toEqual({});
    expect(next.figure?.aim?.thighL).toEqual({ azimuth: 0, elevation: -20 });
    for (const bone of ['shinL', 'footL'] as const) {
      expect(Object.keys(next.figure?.aim?.[bone] ?? {})).toEqual(['azimuth', 'elevation']);
      expect(Object.values(next.figure?.aim?.[bone] ?? {}).every(Number.isInteger)).toBe(true);
    }
  });

  it('takes along what hangs on the bone, whichever way that is written', () => {
    const arm = (['upperArmL', 'forearmL', 'handL'] as BoneId[]).reduce(
      (pose, bone) => aimBone(pose, bone, { azimuth: -90, elevation: -20 }), { ...standing(), contact: ['toeR'] } as PoseSpecInput);
    expect(faults(arm)).toContain('joint-range upperArmL');
    const next = repaired(limitJoint(arm, 'upperArmL'));
    const straight = distance(at(arm, 'shoulderL'), at(arm, 'handTipL'));
    expect(distance(at(next, 'shoulderL'), at(next, 'handTipL'))).toBeCloseTo(straight, 3);
  });

  it('puts a planted foot back in its place', () => {
    const pose = setJoint(standing(), 'pelvis', 'flex', 40);
    const legsStay = ['thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'].reduce(
      (edited, bone) => aimBone(edited, bone as BoneId, bone.startsWith('foot') ? { azimuth: 0, elevation: -20 } : { azimuth: 0, elevation: -90 }), pose);
    const next = repaired(limitJoint(legsStay, 'pelvis'));
    expect(next.figure?.joints).toEqual({ pelvis: 30 });
    for (const foot of FEET) expect(at(next, foot)[1]).toBeLessThan(0.035);
  });

  it('turns the head back on the neck', () => {
    const pose = aimBone(standing(), 'head', { azimuth: 0, elevation: 90, twist: 110 });
    expect(faults(pose)).toContain('cervical-rotation neck');
    const next = repaired(limitJoint(pose, 'neck'));
    expect(faults(next).filter((fault) => fault.startsWith('cervical'))).toEqual([]);
  });

  it('limits both knees of a symmetric figure', () => {
    const pose = (['shinL', 'shinR'] as const).reduce((edited, bone) => setJoint(edited, bone, 'flex', 175), blankPose());
    expect(repaired(limitJoint(pose, 'shinR')).figure?.joints).toEqual({ shinL: 160, shinR: 160 });
  });

  it('finds no fault in a sound joint', () => {
    expect(limitJoint(standing(), 'shinL')).toEqual({ fixed: false, reason: 'no-fault', raised: [] });
  });

  it('refuses a variation', () => {
    const variation = { ...legUp(8), extends: { id: 'tadasana' } } as PoseSpecInput;
    expect(() => limitJoint(variation, 'shinL')).toThrow('is a variation, and a fix needs a whole pose');
  });
});
