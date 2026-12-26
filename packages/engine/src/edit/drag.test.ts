import { describe, expect, it } from 'vitest';
import { validatePose } from '../anatomy/validate.js';
import type { BoneId, LandmarkId } from '../core/types.js';
import { add3, len3, sub3, type Vec3 } from '../core/vec3.js';
import { completePose, mirrorPose, poseSchema, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { blankPose } from './blank.js';
import { aimBone, setJoint } from './bone.js';
import { dragLandmark, type DragLandmark, type DragOptions } from './drag.js';

const WHOLE_WAY: DragOptions = { maxTurn: 180 };

/** A quarter of a percent of the height: what whole degrees may miss a target by. */
const ROUNDING = 0.0025;

const at = (pose: PoseSpecInput, landmark: LandmarkId): Vec3 => solvePose(completePose(pose)).landmarks[landmark];
const distance = (a: Vec3, b: Vec3): number => len3(sub3(a, b));
/** As the file says it: a completed pose has a `twist` of 0 where nobody wrote one. */
const aimOf = (pose: PoseSpecInput, bone: BoneId): object => pose.figure?.aim?.[bone] ?? {};

const pull = (pose: PoseSpecInput, landmark: DragLandmark, way: Vec3, options: DragOptions = WHOLE_WAY): PoseSpecInput =>
  dragLandmark(pose, landmark, add3(at(pose, landmark), way), options);

const angle = (pose: PoseSpecInput, middle: LandmarkId, from: LandmarkId, to: LandmarkId): number => {
  const [a, b] = [sub3(at(pose, from), at(pose, middle)), sub3(at(pose, to), at(pose, middle))];
  return Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / len3(a) / len3(b)) * 180 / Math.PI;
};

/** Standing with both feet on the floor and one arm bent, given by directions. */
const armBent = (): PoseSpecInput => aimBone(aimBone(aimBone(blankPose(),
  'upperArmL', { azimuth: 60, elevation: -30 }), 'forearmL', { azimuth: 0, elevation: 10 }), 'handL', { azimuth: 0, elevation: 10 });

/** What lint finds wrong with the body. That a figure with one arm up must say which side it shows is no matter of the body. */
const bodyFindings = (pose: PoseSpecInput): readonly string[] =>
  validatePose(completePose(pose)).filter(({ code }) => code !== 'side-missing').map(({ message }) => message);

/** Both knees bent, feet flat, so that the hips can go up and down over them. */
const crouched = (): PoseSpecInput => {
  const legs = (['L', 'R'] as const).reduce((pose, side) => aimBone(aimBone(aimBone(pose,
    `thigh${side}`, { azimuth: 0, elevation: -50 }), `shin${side}`, { azimuth: 180, elevation: -60 }),
  `foot${side}`, { azimuth: 0, elevation: 0 }), blankPose());
  return { ...legs, contact: ['ankleL', 'ankleR', 'toeL', 'toeR'] };
};

describe('dragLandmark on a hand', () => {
  it('brings the wrist to the target and moves no other bone', () => {
    const pose = armBent();
    const target = add3(at(pose, 'wristL'), [0.03, 0.08, 0.04]);
    const next = dragLandmark(pose, 'wristL', target, WHOLE_WAY);
    expect(distance(at(next, 'wristL'), target)).toBeLessThan(ROUNDING);
    for (const still of ['shoulderL', 'elbowR', 'wristR', 'kneeL', 'toeR', 'headTop'] as const) expect(at(next, still)).toEqual(at(pose, still));
  });

  it('writes whole degrees, no roll, and a pose the format takes', () => {
    const next = pull(armBent(), 'handTipL', [0.02, 0.05, 0.03]);
    for (const bone of ['upperArmL', 'forearmL', 'handL'] as const) {
      const aim = aimOf(next, bone);
      expect(Object.keys(aim)).toEqual(['azimuth', 'elevation']);
      expect(Object.values(aim).every(Number.isInteger)).toBe(true);
    }
    expect(poseSchema.safeParse(next).success).toBe(true);
  });

  it('leaves the elbow near where it was', () => {
    const pose = armBent();
    const next = pull(pose, 'wristL', [0, 0.02, 0]);
    expect(distance(at(next, 'elbowL'), at(pose, 'elbowL'))).toBeLessThan(0.03);
  });

  it('stretches the arm toward a target out of reach and stops there', () => {
    const pose = armBent();
    const target = add3(at(pose, 'shoulderL'), [2, 0.2, 1]);
    const next = dragLandmark(pose, 'wristL', target, WHOLE_WAY);
    expect(angle(next, 'elbowL', 'shoulderL', 'wristL')).toBeGreaterThan(177);
    const shoulder = at(pose, 'shoulderL');
    expect(distance(at(next, 'wristL'), target)).toBeCloseTo(distance(shoulder, target) - distance(shoulder, at(next, 'wristL')), 2);
  });

  it('bends an arm that hangs straight', () => {
    const pose = blankPose();
    const next = pull(pose, 'wristL', [0.02, 0.1, 0.1]);
    expect(angle(next, 'elbowL', 'shoulderL', 'wristL')).toBeLessThan(150);
    expect(bodyFindings(next)).toEqual([]);
  });

  it('folds the arm for a target on the shoulder itself, and does not turn it about', () => {
    const pose = armBent();
    const next = dragLandmark(pose, 'wristL', at(pose, 'shoulderL'), WHOLE_WAY);
    const reach = (of: PoseSpecInput): number => distance(at(of, 'wristL'), at(of, 'shoulderL'));
    expect(reach(next)).toBeLessThan(reach(pose));
    expect(bodyFindings(next)).toEqual([]);
  });

  it('turns no bone by more than 15 degrees unless it is told to', () => {
    const pose = armBent();
    const turnedBy = (next: PoseSpecInput): number => {
      const [a, b] = [pose, next].map((of) => sub3(at(of, 'elbowL'), at(of, 'shoulderL'))) as [Vec3, Vec3];
      return Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / len3(a) / len3(b)) * 180 / Math.PI;
    };
    expect(turnedBy(pull(pose, 'wristL', [-0.1, 0.4, 0], {}))).toBeLessThan(15);
    expect(turnedBy(pull(pose, 'wristL', [-0.1, 0.4, 0]))).toBeGreaterThan(15);
  });

  it('gets to the target in several calls, and then returns the same pose', () => {
    const target = add3(at(armBent(), 'wristL'), [0, 0.2, 0]);
    let pose = armBent();
    for (let call = 0; call < 30; call += 1) pose = dragLandmark(pose, 'wristL', target);
    expect(distance(at(pose, 'wristL'), target)).toBeLessThan(ROUNDING);
    expect(dragLandmark(pose, 'wristL', target)).toBe(pose);
  });

  it('gives directions to an arm that has joint angles', () => {
    const pose = setJoint(setJoint(blankPose(), 'upperArmL', 'flex', 40), 'forearmL', 'flex', 60);
    const next = pull(pose, 'wristL', [0, 0.05, 0]);
    expect(aimOf(next, 'upperArmL')).toHaveProperty('azimuth');
    expect(next.figure?.joints?.upperArmL).toBeUndefined();
  });

  it('keeps extension keys and does not change the pose it is given', () => {
    const pose = { ...armBent(), 'x-mine': { a: 1 } } as PoseSpecInput;
    const before = JSON.stringify(pose);
    expect(pull(pose, 'wristL', [0, 0.05, 0])).toMatchObject({ 'x-mine': { a: 1 } });
    expect(JSON.stringify(pose)).toBe(before);
  });
});

it('refuses a variation, which says only a part of the body', () => {
  const variation = { ...armBent(), extends: { id: 'tadasana' } } as PoseSpecInput;
  expect(() => dragLandmark(variation, 'wristL', [0, 1, 0])).toThrow('is a variation, and a pull needs a whole pose');
});

describe('dragLandmark and the floor', () => {
  it('lets no hand or foot go below it', () => {
    const next = pull(armBent(), 'handTipL', [0, -3, 0]);
    expect(at(next, 'handTipL')[1]).toBeGreaterThanOrEqual(-1e-6);
    expect(at(next, 'hipCenter')).toEqual(at(armBent(), 'hipCenter'));
  });

  it('does not lift the only thing that carries the figure', () => {
    const oneLeg = pull(blankPose(), 'ankleL', [0, 0.2, 0.1]);
    expect(at(oneLeg, 'toeL')[1]).toBeGreaterThan(0.05);
    const next = pull(oneLeg, 'ankleR', [0, 0.1, 0]);
    expect(distance(at(next, 'toeR'), at(oneLeg, 'toeR'))).toBeLessThan(0.01);
  });

  it('lets a figure that is not grounded move freely', () => {
    const pose = armBent();
    const floating: PoseSpecInput = { ...pose, figure: { ...pose.figure, grounded: false } };
    const next = pull(floating, 'hipCenter', [0, 0.1, 0], { ...WHOLE_WAY, planted: [] });
    expect(at(next, 'hipCenter')[1] - at(floating, 'hipCenter')[1]).toBeCloseTo(0.1, 3);
  });

  it('go no farther than a file can say, so the pose can still be read', () => {
    const edge: PoseSpecInput = { ...blankPose(), figure: { grounded: false, root: { position: [99.9, 0, -99.9] } } };
    const next = pull(edge, 'hipCenter', [0.5, 0.2, -0.5], { ...WHOLE_WAY, planted: [] });
    expect(completePose(next).figure.root.position).toEqual([100, 0.2, -100]);
    const standing: PoseSpecInput = { ...crouched(), figure: { ...crouched().figure, root: { position: [0, 0, 99.98] } } };
    expect(completePose(pull(standing, 'hipCenter', [0, 0, 0.06])).figure.root.position[2]).toBeLessThanOrEqual(100);
  });
});

describe('dragLandmark on the hips', () => {
  it('bends the legs over feet that stay', () => {
    const pose = crouched();
    const next = pull(pose, 'hipCenter', [0, -0.04, 0]);
    expect(at(pose, 'hipCenter')[1] - at(next, 'hipCenter')[1]).toBeGreaterThan(0.035);
    for (const foot of ['ankleL', 'ankleR', 'toeL', 'toeR'] as const) expect(distance(at(next, foot), at(pose, foot))).toBeLessThan(0.01);
  });

  it('stops where the legs are straight', () => {
    const pose = crouched();
    const next = pull(pose, 'hipCenter', [0, 1, 0]);
    expect(at(next, 'hipCenter')[1]).toBeGreaterThan(at(pose, 'hipCenter')[1] + 0.02);
    for (const foot of ['ankleL', 'ankleR'] as const) expect(distance(at(next, foot), at(pose, foot))).toBeLessThan(0.01);
  });

  it('does not move them when a part of the trunk is planted', () => {
    const pose = crouched();
    expect(pull(pose, 'hipCenter', [0, -0.04, 0], { planted: ['chest'] })).toBe(pose);
  });
});

describe('dragLandmark on a knee or an elbow', () => {
  it('takes the hand along when nothing is planted', () => {
    const pose = armBent();
    const next = pull(pose, 'elbowL', [0, 0.08, 0]);
    expect(at(next, 'elbowL')[1]).toBeGreaterThan(at(pose, 'elbowL')[1] + 0.05);
    expect(distance(at(next, 'wristL'), at(pose, 'wristL'))).toBeGreaterThan(0.02);
  });

  it('swings the elbow around a hand that is planted', () => {
    const pose = armBent();
    const next = pull(pose, 'elbowL', [0, 0.05, 0], { ...WHOLE_WAY, planted: ['wristL'] });
    expect(distance(at(next, 'elbowL'), at(pose, 'elbowL'))).toBeGreaterThan(0.01);
    expect(distance(at(next, 'wristL'), at(pose, 'wristL'))).toBeLessThan(0.01);
  });

  it('moves only the forearm when the elbow is planted and the hand is pulled', () => {
    const pose = armBent();
    const next = pull(pose, 'wristL', [0, 0.08, 0], { ...WHOLE_WAY, planted: ['elbowL'] });
    expect(distance(at(next, 'elbowL'), at(pose, 'elbowL'))).toBeLessThan(ROUNDING);
    expect(distance(at(next, 'wristL'), at(pose, 'wristL'))).toBeGreaterThan(0.03);
  });
});

describe('dragLandmark on the head', () => {
  it('turns neck and head to the target, and nothing else', () => {
    const pose = blankPose();
    const next = pull(pose, 'headTop', [0.05, 0, 0]);
    expect(at(next, 'headTop')[0] - at(pose, 'headTop')[0]).toBeGreaterThan(0.03);
    expect(at(next, 'neckBase')).toEqual(at(pose, 'neckBase'));
  });

  it('writes no roll for a neck and a head that had none', () => {
    const pose = aimBone(aimBone(blankPose(), 'neck', { azimuth: 0, elevation: 80 }), 'head', { azimuth: 0, elevation: 80 });
    const next = pull(pose, 'headTop', [0.06, -0.02, 0.04]);
    expect(next).not.toBe(pose);
    for (const bone of ['neck', 'head'] as const) expect(Object.keys(aimOf(next, bone))).toEqual(['azimuth', 'elevation']);
  });

  it('stops at the end of the neck', () => {
    const next = pull(blankPose(), 'headTop', [0, -1, 0.5]);
    expect(bodyFindings(next)).toEqual([]);
  });
});

describe('dragLandmark on both sides', () => {
  it('keeps a symmetric figure symmetric', () => {
    for (const landmark of ['wristL', 'handTipR', 'elbowL', 'kneeL'] as const) {
      const next = pull(crouched(), landmark, [0.03, 0.06, 0.05], { ...WHOLE_WAY, bothSides: true });
      expect(distance(at(next, landmark), at(crouched(), landmark))).toBeGreaterThan(0.01);
      expect(distance(at(next, landmark), at(mirrorPose(next), landmark))).toBeLessThan(1e-12);
    }
  });

  it('leaves the other arm alone without it', () => {
    const next = pull(blankPose(), 'wristL', [0.05, 0.1, 0.05]);
    expect(at(next, 'wristR')).toEqual(at(blankPose(), 'wristR'));
  });
});

it('takes the target in the room of a turned figure', () => {
  const pose = armBent();
  const lying: PoseSpecInput = { ...pose, contact: [], figure: { ...pose.figure, root: { yaw: 30, pitch: -80 } } };
  const target = add3(at(lying, 'wristL'), [0.02, 0.05, 0.02]);
  expect(distance(at(dragLandmark(lying, 'wristL', target, WHOLE_WAY), 'wristL'), target)).toBeLessThan(ROUNDING);
});
