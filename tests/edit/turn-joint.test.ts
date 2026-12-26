/** One tap on a button of the Studio, on the bundled asanas: what the joint does, and what stays where it is. */
import { describe, expect, it } from 'vitest';
import {
  completePose, isSymmetric, jointAngle, solvePose, turnJoint, validatePose, type BoneId, type LandmarkId, type PoseSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

const { poses } = bundledLibrary();
const poseOf = (id: string): PoseSpecInput => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`no pose "${id}"`);
  return pose;
};

const FEET = ['ankleL', 'toeL', 'ankleR', 'toeR'] as const;
const places = (pose: PoseSpecInput): Readonly<Record<LandmarkId, readonly number[]>> => solvePose(completePose(pose)).landmarks;
const apart = (one: PoseSpecInput, other: PoseSpecInput, id: LandmarkId): number =>
  Math.hypot(...places(one)[id].map((value, i) => value - (places(other)[id][i] ?? 0)));
const bodyFaults = (pose: PoseSpecInput): string[] =>
  validatePose(completePose(pose)).map(({ code }) => code).filter((code) => !/^(expect|side)/.test(code));
const bend = (pose: PoseSpecInput, bone: BoneId): number => jointAngle(pose, bone, 'flex').value;

const tapped = (pose: PoseSpecInput, times: number, tap: (pose: PoseSpecInput) => PoseSpecInput): PoseSpecInput =>
  Array.from({ length: times }).reduce<PoseSpecInput>(tap, pose);

describe('a knee over a foot on the floor', () => {
  const warrior = poseOf('virabhadrasana-b');

  it('straightens the front knee of Warrior II by 15 degrees in three taps: the feet stay, the hips rise, the back leg stays straight', () => {
    const next = tapped(warrior, 3, (pose) => turnJoint(pose, 'shinR', 'flex', { by: -5 }));
    expect(bend(warrior, 'shinR')).toBe(90);
    expect(Math.abs(bend(next, 'shinR') - 75)).toBeLessThanOrEqual(1);
    for (const foot of FEET) expect(apart(warrior, next, foot)).toBeLessThan(0.01);
    expect(places(next).hipCenter[1]).toBeGreaterThan((places(warrior).hipCenter[1] ?? 0) + 0.02);
    expect(bend(next, 'shinL')).toBeLessThan(8);
    expect(bodyFaults(next)).toEqual([]);
  });

  it('stops at straight, and gives the same pose back from then on', () => {
    let next = warrior;
    for (let tap = 0; tap < 30; tap += 1) next = turnJoint(next, 'shinR', 'flex', { by: -5 });
    expect(bend(next, 'shinR')).toBeLessThanOrEqual(3);
    expect(turnJoint(next, 'shinR', 'flex', { by: -5 })).toBe(next);
  });

  it('sinks into a squat over both feet, and the figure stays alike on both sides', () => {
    const mountain = poseOf('tadasana');
    const next = tapped(mountain, 6, (pose) => turnJoint(pose, 'shinL', 'flex', { by: 5, bothSides: true }));
    expect(Math.abs(bend(next, 'shinL') - 30)).toBeLessThanOrEqual(2);
    expect(bend(next, 'shinR')).toBe(bend(next, 'shinL'));
    for (const foot of FEET) expect(apart(mountain, next, foot)).toBeLessThan(0.02);
    expect(isSymmetric(completePose(next))).toBe(true);
  });

  it('keeps every asana that is alike on both sides alike with each tap on both', () => {
    const alike = [...poses.values()].filter((pose) => isSymmetric(completePose(pose)));
    expect(alike.length).toBeGreaterThan(20);
    const uneven = alike.flatMap((pose) => (['shinL', 'thighR', 'forearmR', 'upperArmL'] as const).flatMap((bone) => [-5, 5].flatMap((by) =>
      (isSymmetric(completePose(turnJoint(pose, bone, 'flex', { by, bothSides: true }))) ? [] : [`${pose.id} ${bone} ${by}`]))));
    expect(uneven).toEqual([]);
  });

  it('lets the foot slide along the floor where the trunk lies on it', () => {
    const bridge = poseOf('setu-bandha-sarvangasana');
    const next = turnJoint(bridge, 'shinL', 'flex', { by: -5 });
    expect(Math.abs(bend(next, 'shinL') - (bend(bridge, 'shinL') - 5))).toBeLessThanOrEqual(2);
    expect(apart(bridge, next, 'shoulderL')).toBeLessThan(0.005);
    expect(apart(bridge, next, 'ankleL')).toBeGreaterThan(0.01);
    expect(places(next).toeL[1]).toBeCloseTo(places(bridge).toeL[1] ?? 0, 2);
  });
});

describe('a joint with nothing on the floor behind it', () => {
  const mountain = poseOf('tadasana');

  it('takes along what hangs on it, and nothing else moves', () => {
    const next = tapped(mountain, 6, (pose) => turnJoint(pose, 'upperArmL', 'flex', { by: 5 }));
    expect(Math.abs(jointAngle(next, 'upperArmL', 'flex').value - jointAngle(mountain, 'upperArmL', 'flex').value - 30)).toBeLessThanOrEqual(2);
    expect(bend(next, 'forearmL')).toBeCloseTo(bend(mountain, 'forearmL'), -0.5);
    expect(apart(mountain, next, 'handTipL')).toBeGreaterThan(0.15);
    for (const id of [...FEET, 'chest', 'handTipR', 'headTop'] as const) expect(apart(mountain, next, id)).toBeLessThan(1e-9);
  });

  it('keeps a foot level that would go through the floor', () => {
    const next = turnJoint(mountain, 'thighL', 'flex', { by: -5 });
    expect(Math.abs(jointAngle(next, 'thighL', 'flex').value + 5)).toBeLessThanOrEqual(2);
    expect(places(next).ankleL[2]).toBeLessThan((places(mountain).ankleL[2] ?? 0) - 0.03);
    expect(apart(mountain, next, 'toeR')).toBeLessThan(0.005);
  });

  it('keeps angles that are written as angles, to the letter but for the one that turns', () => {
    const written: PoseSpecInput = { asanakit: 3, kind: 'pose', id: 'own', name: 'Own', figure: { joints: { upperArmL: { flex: 20.5, abduct: 10.25 }, forearmL: 30 } } };
    expect(turnJoint(written, 'upperArmL', 'abduct', { by: 5 }).figure?.joints).toEqual({ upperArmL: { flex: 20.5, abduct: 15 }, forearmL: 30 });
  });

  it('stops at the end of its range, and one that is beyond it only comes back', () => {
    const with_ = (flex: number): PoseSpecInput => ({ asanakit: 3, kind: 'pose', id: 'own', name: 'Own', figure: { joints: { neck: { flex } } } });
    expect(bend(turnJoint(with_(48), 'neck', 'flex', { by: 5 }), 'neck')).toBe(50);
    const [beyond, end] = [with_(60), with_(50)];
    expect(turnJoint(end, 'neck', 'flex', { by: 5 })).toBe(end);
    expect(turnJoint(beyond, 'neck', 'flex', { by: 5 })).toBe(beyond);
    expect(bend(turnJoint(beyond, 'neck', 'flex', { by: -5 }), 'neck')).toBe(55);
  });
});

describe('the trunk', () => {
  it('turns over hands and feet that stay on the floor', () => {
    const dog = poseOf('adho-mukha-svanasana');
    const next = turnJoint(dog, 'thorax', 'twist', { by: 5 });
    expect(jointAngle(next, 'thorax', 'twist').value - jointAngle(dog, 'thorax', 'twist').value).toBe(5);
    for (const id of [...FEET, 'wristL', 'wristR'] as const) expect(apart(dog, next, id)).toBeLessThan(0.01);
  });

  it('tilts with the pelvis over legs that keep standing', () => {
    const mountain = poseOf('tadasana');
    const next = turnJoint(mountain, 'pelvis', 'flex', { by: 5 });
    expect(places(next).headTop[2]).toBeGreaterThan((places(mountain).headTop[2] ?? 0) + 0.02);
    for (const foot of FEET) expect(apart(mountain, next, foot)).toBeLessThan(0.005);
  });
});

it('changes nothing where the body is in the way of the angle', () => {
  const lying = poseOf('salamba-bhujangasana');
  expect(turnJoint(lying, 'forearmL', 'flex', { by: -5 })).toBe(lying);
});

it('refuses a movement that the joint does not have', () => {
  expect(() => turnJoint(poseOf('tadasana'), 'shinL', 'abduct', { by: 5 })).toThrow('"shinL" has no "abduct"');
});

it('gets every joint of every bundled asana to the asked angle, or leaves the asana as it is', { timeout: 60_000 }, () => {
  const missed: string[] = [];
  for (const [id, pose] of poses) {
    for (const [bone, channel] of [['shinL', 'flex'], ['forearmL', 'flex'], ['thighL', 'abduct'], ['spine', 'flex']] as const) {
      const before = jointAngle(pose, bone, channel);
      const next = turnJoint(pose, bone, channel, { by: 5 });
      const to = Math.max(before.value, Math.min(before.max, before.value + 5));
      if (next !== pose && Math.abs(jointAngle(next, bone, channel).value - to) > 2) missed.push(`${id} ${bone}`);
    }
  }
  expect(missed).toEqual([]);
});
