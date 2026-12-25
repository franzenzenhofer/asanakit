import { describe, expect, it } from 'vitest';
import { poseSchema, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { mirrorAction, reduce, type EditorAction } from './actions.js';
import { blankPose } from './blank.js';
import { readJoint } from './joints.js';

const errorsOf = (pose: PoseSpecInput): string[] =>
  poseSchema.safeParse(pose).error?.issues.map((issue) => issue.message) ?? [];

/** An edit that wrote into any part of its input would throw. */
const frozen = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
};

const armRaised = (): PoseSpecInput =>
  reduce(blankPose(), { type: 'aim-bone', bone: 'upperArmL', azimuth: 0, elevation: 0 }, 'both');

describe('reduce', () => {
  it('sets a joint channel and clears the world pin for that bone', () => {
    const withWorld = reduce(blankPose(), { type: 'set-world', bone: 'upperArmL', channel: 'elevation', value: -50 });
    expect(withWorld.figure?.world?.upperArmL).toMatchObject({ elevation: -50 });

    const edited = reduce(withWorld, { type: 'set-joint', bone: 'upperArmL', channel: 'abduct', value: 90 });
    expect(edited.figure?.joints?.upperArmL).toEqual({ abduct: 90 });
    expect(edited.figure?.world?.upperArmL).toBeUndefined();
  });

  it('mirrors edits to the other side when sides are linked', () => {
    const linked = reduce(blankPose(), { type: 'set-joint', bone: 'forearmL', channel: 'flex', value: 90 }, 'both');
    expect(linked.figure?.joints?.forearmL).toBe(90);
    expect(linked.figure?.joints?.forearmR).toBe(90);

    const world = reduce(armRaised(), { type: 'set-world', bone: 'upperArmL', channel: 'azimuth', value: 40 }, 'both');
    expect(world.figure?.world?.upperArmL?.azimuth).toBe(40);
    expect(world.figure?.world?.upperArmR?.azimuth).toBe(-40);
  });

  it('switching to world mode keeps the solved direction so the pose never jumps', () => {
    const bent = reduce(blankPose(), { type: 'set-joint', bone: 'upperArmL', channel: 'abduct', value: 90 });
    const world = reduce(bent, { type: 'set-bone-mode', bone: 'upperArmL', mode: 'world' });
    const direction = world.figure?.world?.upperArmL;
    expect(direction?.azimuth).toBe(90);
    expect(direction?.elevation).toBe(0);
    expect(world.figure?.joints?.upperArmL).toBeUndefined();
  });

  it('resets, mirrors, muscles and contact stay schema-legal', () => {
    let doc = reduce(blankPose(), { type: 'set-joint', bone: 'shinL', channel: 'flex', value: 60 });
    doc = reduce(doc, { type: 'reset-bone', bone: 'shinL' });
    expect(doc.figure?.joints?.shinL).toBeUndefined();

    doc = reduce(doc, { type: 'set-meta', patch: { shows: 'left' } });
    doc = reduce(doc, { type: 'mirror' });
    expect(doc.shows).toBe('right');

    doc = reduce(doc, { type: 'set-muscle', list: 'engaged', muscle: 'quadriceps', on: true });
    doc = reduce(doc, { type: 'set-contact', landmark: 'ankleL', on: true });
    expect(errorsOf(doc)).toEqual([]);

    doc = reduce(doc, { type: 'set-muscle', list: 'engaged', muscle: 'quadriceps', on: false });
    doc = reduce(doc, { type: 'set-contact', landmark: 'ankleL', on: false });
    expect(doc.muscles?.engaged).toEqual([]);
    expect(doc.contact).toEqual(['toeL', 'toeR']);
  });

  it('never writes into the pose it was given', () => {
    const start = frozen(reduce(armRaised(), { type: 'set-joint', bone: 'shinL', channel: 'flex', value: 60 }));
    const actions: EditorAction[] = [
      { type: 'set-joint', bone: 'shinL', channel: 'flex', value: 10 },
      { type: 'set-world', bone: 'upperArmL', channel: 'twist', value: 10 },
      { type: 'aim-bone', bone: 'shinL', azimuth: 10, elevation: 10 },
      { type: 'set-bone-mode', bone: 'shinL', mode: 'world' },
      { type: 'set-bone-mode', bone: 'upperArmL', mode: 'joint' },
      { type: 'reset-bone', bone: 'upperArmL' },
      { type: 'set-root', field: 'yaw', value: 30 },
      { type: 'set-camera', camera: 'side' },
      { type: 'mirror' },
      { type: 'set-meta', patch: { name: 'Other' } },
      { type: 'set-muscle', list: 'stretched', muscle: 'quadriceps', on: true },
      { type: 'set-contact', landmark: 'toeL', on: false },
      { type: 'set-props', props: [] },
    ];
    for (const action of actions) {
      const next = reduce(start, action, 'both');
      expect(next, action.type).not.toEqual(start);
      expect(errorsOf(next), action.type).toEqual([]);
    }
  });
});

describe('aiming a bone', () => {
  it('takes the joint angles of the bone away, so the pose stays valid', () => {
    const bent = reduce(blankPose(), { type: 'set-joint', bone: 'thighL', channel: 'flex', value: 40 });
    const aimed = reduce(bent, { type: 'aim-bone', bone: 'thighL', azimuth: 20, elevation: -30 });
    expect(errorsOf(aimed)).toEqual([]);
    expect(aimed.figure?.joints?.thighL).toBeUndefined();
    expect(aimed.figure?.world?.thighL).toEqual({ azimuth: 20, elevation: -30 });
  });

  it('keeps the azimuth of a bone that leaves the pole', () => {
    const hanging = reduce(blankPose(), { type: 'set-bone-mode', bone: 'upperArmL', mode: 'world' });
    expect(hanging.figure?.world?.upperArmL).toEqual({ azimuth: 0, elevation: -90 });
    const aimed = reduce(hanging, { type: 'aim-bone', bone: 'upperArmL', azimuth: 40, elevation: 10 });
    expect(aimed.figure?.world?.upperArmL).toEqual({ azimuth: 40, elevation: 10 });
  });

  it('writes azimuth 0 at the pole and keeps the twist', () => {
    let doc = reduce(blankPose(), { type: 'aim-bone', bone: 'upperArmL', azimuth: 40, elevation: 80 });
    doc = reduce(doc, { type: 'set-world', bone: 'upperArmL', channel: 'twist', value: 25 });
    doc = reduce(doc, { type: 'set-world', bone: 'upperArmL', channel: 'elevation', value: 90 });
    expect(doc.figure?.world?.upperArmL).toEqual({ azimuth: 0, elevation: 90, twist: 25 });
    expect(errorsOf(doc)).toEqual([]);
  });
});

describe('switching a bone', () => {
  it('keeps the twist, so the forearm stays where it was', () => {
    let doc = reduce(blankPose(), { type: 'set-joint', bone: 'upperArmL', channel: 'twist', value: 50 });
    doc = reduce(doc, { type: 'set-joint', bone: 'forearmL', channel: 'flex', value: 90 });
    const world = reduce(doc, { type: 'set-bone-mode', bone: 'upperArmL', mode: 'world' });
    // A joint twists about the axis up the arm, a direction about the way the bone points: down.
    expect(world.figure?.world?.upperArmL).toEqual({ azimuth: 0, elevation: -90, twist: -50 });

    const [before, after] = [doc, world].map((pose) => solvePose(poseSchema.parse(pose)).landmarks.wristL);
    after?.forEach((value, axis) => expect(value).toBeCloseTo(before?.[axis] ?? NaN, 6));

    const joint = reduce(world, { type: 'set-bone-mode', bone: 'upperArmL', mode: 'joint' });
    expect(joint.figure?.joints?.upperArmL).toEqual({ twist: 50 });
  });

  it('gives a knee no sideways bend that is only the rounding of its direction', () => {
    const world = { thighL: { azimuth: -67.7, elevation: -40.3, twist: 12.1 } };
    const lost = Array.from({ length: 200 }, (_, i) => i * 0.7).filter((flex) => {
      const bent: PoseSpecInput = { ...blankPose(), figure: { world, joints: { shinL: { flex, twist: -23 } } } };
      const there = reduce(bent, { type: 'set-bone-mode', bone: 'shinL', mode: 'world' });
      const back = reduce(there, { type: 'set-bone-mode', bone: 'shinL', mode: 'joint' });
      return readJoint(back.figure?.joints?.shinL).abduct !== 0;
    });
    expect(lost).toEqual([]);
  });

  it('changes nothing for a bone that is given that way already', () => {
    const pose = blankPose();
    expect(reduce(pose, { type: 'set-bone-mode', bone: 'thighL', mode: 'joint' })).toBe(pose);
  });

  it('writes the direction of the limb that is on that side after mirroring', () => {
    let doc = reduce(blankPose(), { type: 'set-joint', bone: 'upperArmL', channel: 'abduct', value: 90 });
    doc = reduce(doc, { type: 'mirror' });
    doc = reduce(doc, { type: 'set-bone-mode', bone: 'upperArmR', mode: 'world' });
    expect(doc.figure?.world).toEqual({ upperArmR: { azimuth: -90, elevation: 0 } });
    expect(doc.figure?.joints?.upperArmL).toBeUndefined();
  });

  it('refuses a figure it cannot solve', () => {
    const broken: PoseSpecInput = { ...blankPose(), figure: { world: { thighL: { azimuth: 30, elevation: 90 } } } };
    expect(() => reduce(broken, { type: 'set-bone-mode', bone: 'shinL', mode: 'world' })).toThrow('points straight up');
  });
});

describe('mirrorAction', () => {
  it('turns azimuth and twist of a direction around and leaves elevation', () => {
    const world = { type: 'set-world', bone: 'thighL', value: 30 } as const;
    expect(mirrorAction({ ...world, channel: 'azimuth' })).toMatchObject({ bone: 'thighR', value: -30 });
    expect(mirrorAction({ ...world, channel: 'twist' })).toMatchObject({ bone: 'thighR', value: -30 });
    expect(mirrorAction({ ...world, channel: 'elevation' })).toMatchObject({ bone: 'thighR', value: 30 });
  });

  it('never writes a negative zero', () => {
    const aim = mirrorAction({ type: 'aim-bone', bone: 'thighL', azimuth: 0, elevation: 5 });
    expect(aim).toEqual({ type: 'aim-bone', bone: 'thighR', azimuth: 0, elevation: 5 });
  });

  it('has nothing to mirror on the trunk or outside the bones', () => {
    expect(mirrorAction({ type: 'reset-bone', bone: 'spine' })).toBeNull();
    expect(mirrorAction({ type: 'mirror' })).toBeNull();
  });
});
