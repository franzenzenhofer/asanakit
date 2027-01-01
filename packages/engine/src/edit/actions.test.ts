import { describe, expect, it } from 'vitest';
import { radToDeg } from '../core/angles.js';
import { poseSchema, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { mirrorAction, reduce, type EditorAction } from './actions.js';
import { blankPose } from './blank.js';
import { readJoint } from './joints.js';
import { roomToFigure } from './solved.js';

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
  it('sets a joint channel and takes the direction of that bone away', () => {
    const aimed = reduce(blankPose(), { type: 'set-aim', bone: 'upperArmL', channel: 'elevation', value: -50 });
    expect(aimed.figure?.aim?.upperArmL).toMatchObject({ elevation: -50 });

    const edited = reduce(aimed, { type: 'set-joint', bone: 'upperArmL', channel: 'abduct', value: 90 });
    expect(edited.figure?.joints?.upperArmL).toEqual({ abduct: 90 });
    expect(edited.figure?.aim?.upperArmL).toBeUndefined();
  });

  it('mirrors edits to the other side when sides are linked', () => {
    const linked = reduce(blankPose(), { type: 'set-joint', bone: 'forearmL', channel: 'flex', value: 90 }, 'both');
    expect(linked.figure?.joints?.forearmL).toBe(90);
    expect(linked.figure?.joints?.forearmR).toBe(90);

    const aimed = reduce(armRaised(), { type: 'set-aim', bone: 'upperArmL', channel: 'azimuth', value: 40 }, 'both');
    expect(aimed.figure?.aim?.upperArmL?.azimuth).toBe(40);
    expect(aimed.figure?.aim?.upperArmR?.azimuth).toBe(-40);
  });

  it('switching to a direction keeps the solved direction so the pose never jumps', () => {
    const bent = reduce(blankPose(), { type: 'set-joint', bone: 'upperArmL', channel: 'abduct', value: 90 });
    const aimed = reduce(bent, { type: 'set-bone-mode', bone: 'upperArmL', mode: 'aim' });
    const direction = aimed.figure?.aim?.upperArmL;
    expect(direction?.azimuth).toBe(90);
    expect(direction?.elevation).toBe(0);
    expect(aimed.figure?.joints?.upperArmL).toBeUndefined();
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
    expect(doc.contact).toEqual(['toeR', 'toeL']);
  });

  it('never writes into the pose it was given', () => {
    const start = frozen(reduce(armRaised(), { type: 'set-joint', bone: 'shinL', channel: 'flex', value: 60 }));
    const actions: EditorAction[] = [
      { type: 'set-joint', bone: 'shinL', channel: 'flex', value: 10 },
      { type: 'set-aim', bone: 'upperArmL', channel: 'twist', value: 10 },
      { type: 'aim-bone', bone: 'shinL', azimuth: 10, elevation: 10 },
      { type: 'set-bone-mode', bone: 'shinL', mode: 'aim' },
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

describe('a muscle that is switched on and off', () => {
  type SetMuscle = Extract<EditorAction, { type: 'set-muscle' }>;
  const engaged = (...changes: readonly Pick<SetMuscle, 'muscle' | 'on'>[]) =>
    changes.reduce((pose, change) => reduce(pose, { type: 'set-muscle', list: 'engaged', ...change }), blankPose()).muscles?.engaged;

  it('on one side leaves the other side as it is', () => {
    expect(engaged({ muscle: 'quadricepsL', on: true })).toEqual(['quadricepsL']);
    expect(engaged({ muscle: 'quadricepsL', on: true }, { muscle: 'quadricepsR', on: true })).toEqual(['quadriceps']);
    expect(engaged({ muscle: 'quadriceps', on: true }, { muscle: 'quadricepsL', on: false })).toEqual(['quadricepsR']);
    expect(engaged({ muscle: 'quadricepsL', on: true }, { muscle: 'quadriceps', on: false })).toEqual([]);
  });
});

describe('aiming a bone', () => {
  it('takes the joint angles of the bone away, so the pose stays valid', () => {
    const bent = reduce(blankPose(), { type: 'set-joint', bone: 'thighL', channel: 'flex', value: 40 });
    const aimed = reduce(bent, { type: 'aim-bone', bone: 'thighL', azimuth: 20, elevation: -30 });
    expect(errorsOf(aimed)).toEqual([]);
    expect(aimed.figure?.joints?.thighL).toBeUndefined();
    expect(aimed.figure?.aim?.thighL).toEqual({ azimuth: 20, elevation: -30 });
  });

  it('keeps the azimuth of a bone that leaves the pole', () => {
    const hanging = reduce(blankPose(), { type: 'set-bone-mode', bone: 'upperArmL', mode: 'aim' });
    expect(hanging.figure?.aim?.upperArmL).toEqual({ azimuth: 0, elevation: -90 });
    const aimed = reduce(hanging, { type: 'aim-bone', bone: 'upperArmL', azimuth: 40, elevation: 10 });
    expect(aimed.figure?.aim?.upperArmL).toEqual({ azimuth: 40, elevation: 10 });
  });

  it('writes azimuth 0 at the pole and keeps the twist', () => {
    let doc = reduce(blankPose(), { type: 'aim-bone', bone: 'upperArmL', azimuth: 40, elevation: 80 });
    doc = reduce(doc, { type: 'set-aim', bone: 'upperArmL', channel: 'twist', value: 25 });
    doc = reduce(doc, { type: 'set-aim', bone: 'upperArmL', channel: 'elevation', value: 90 });
    expect(doc.figure?.aim?.upperArmL).toEqual({ azimuth: 0, elevation: 90, twist: 25 });
    expect(errorsOf(doc)).toEqual([]);
  });
});

describe('switching a bone', () => {
  it('keeps the twist, so the forearm stays where it was', () => {
    let doc = reduce(blankPose(), { type: 'set-joint', bone: 'upperArmL', channel: 'twist', value: 50 });
    doc = reduce(doc, { type: 'set-joint', bone: 'forearmL', channel: 'flex', value: 90 });
    const aimed = reduce(doc, { type: 'set-bone-mode', bone: 'upperArmL', mode: 'aim' });
    expect(aimed.figure?.aim?.upperArmL).toEqual({ azimuth: 0, elevation: -90, twist: 50 });

    const [before, after] = [doc, aimed].map((pose) => solvePose(poseSchema.parse(pose)).landmarks.wristL);
    after?.forEach((value, axis) => expect(value).toBeCloseTo(before?.[axis] ?? NaN, 6));

    const joint = reduce(aimed, { type: 'set-bone-mode', bone: 'upperArmL', mode: 'joint' });
    expect(joint.figure?.joints?.upperArmL).toEqual({ twist: 50 });
  });

  it('gives a knee no sideways bend that is only the rounding of its direction', () => {
    const aim = { thighL: { azimuth: -67.7, elevation: -40.3, twist: 12.1 } };
    const lost = Array.from({ length: 200 }, (_, i) => i * 0.7).filter((flex) => {
      const bent: PoseSpecInput = { ...blankPose(), figure: { aim, joints: { shinL: { flex, twist: -23 } } } };
      const there = reduce(bent, { type: 'set-bone-mode', bone: 'shinL', mode: 'aim' });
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
    doc = reduce(doc, { type: 'set-bone-mode', bone: 'upperArmR', mode: 'aim' });
    // An arm aimed out to its side has the palm up; one that was lifted there has it in front.
    expect(doc.figure?.aim).toEqual({ upperArmR: { azimuth: -90, elevation: 0, twist: -90 } });
    expect(doc.figure?.joints?.upperArmL).toBeUndefined();
  });

  it('refuses a figure it cannot solve', () => {
    const broken: PoseSpecInput = { ...blankPose(), figure: { aim: { thighL: { azimuth: 30, elevation: 90 } } } };
    expect(() => reduce(broken, { type: 'set-bone-mode', bone: 'shinL', mode: 'aim' })).toThrow('points straight up');
  });
});

describe('a figure whose root is turned', () => {
  const root = { yaw: 90, pitch: 30, roll: -20 };
  const lying: PoseSpecInput = { ...blankPose(), figure: { root, joints: { upperArmL: { flex: 50, abduct: 20, twist: 15 } } } };

  it('has the direction of a bone from its root', () => {
    const upright: PoseSpecInput = { ...lying, figure: { ...lying.figure, root: {} } };
    const directionIn = (pose: PoseSpecInput) => reduce(pose, { type: 'set-bone-mode', bone: 'upperArmL', mode: 'aim' }).figure?.aim?.upperArmL;
    expect(directionIn(lying)).toEqual(directionIn(upright));
  });

  it('has a bone that is aimed along a way through the room pointing that way', () => {
    const [x, y, z] = roomToFigure(lying.figure ?? {}, [0, 1, 0]);
    const azimuth = radToDeg(Math.atan2(x, z));
    const elevation = radToDeg(Math.asin(y));
    const { start, end } = solvePose(poseSchema.parse(reduce(lying, { type: 'aim-bone', bone: 'upperArmL', azimuth, elevation }))).bones.upperArmL;
    [0, 0.165, 0].forEach((length, axis) => expect((end[axis] ?? NaN) - (start[axis] ?? NaN)).toBeCloseTo(length, 9));
  });
});

describe('mirrorAction', () => {
  it('turns the azimuth of a direction around and leaves elevation and twist', () => {
    const edit = { type: 'set-aim', bone: 'thighL', value: 30 } as const;
    expect(mirrorAction({ ...edit, channel: 'azimuth' })).toMatchObject({ bone: 'thighR', value: -30 });
    expect(mirrorAction({ ...edit, channel: 'twist' })).toMatchObject({ bone: 'thighR', value: 30 });
    expect(mirrorAction({ ...edit, channel: 'elevation' })).toMatchObject({ bone: 'thighR', value: 30 });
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
