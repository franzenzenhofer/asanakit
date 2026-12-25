import { describe, expect, test } from 'vitest';
import type { BoneId, Skeleton } from '../core/types.js';
import { dot3, lerp3, sub3, type Vec3 } from '../core/vec3.js';
import { parsePose } from '../format/index.js';
import { MUSCLE_IDS, type MuscleId } from '../format/vocabulary.js';
import { solvePose } from '../solve.js';
import { belliesOf, type Belly, bonesShowing } from './bellies.js';
import { MUSCLES } from './muscles.js';

const figure = (text: string): Skeleton =>
  solvePose(parsePose(`asanakit: 3\nkind: pose\nid: sample\nname: Sample\nfigure: { ${text} }\n`));

const bellyOn = (skeleton: Skeleton, muscle: MuscleId, bone: BoneId): Belly => {
  const belly = belliesOf(MUSCLES[muscle], skeleton).find((one) => one.bone === bone);
  if (belly === undefined) throw new Error(`No ${muscle} on ${bone}`);
  return belly;
};

/** How far the middle of a belly lies from its bone in a direction. */
const reach = (skeleton: Skeleton, belly: Belly, direction: Vec3): number => {
  const { start, end } = skeleton.bones[belly.bone];
  const { t0, t1 } = MUSCLES.quadriceps.pieces[0];
  return dot3(sub3(belly.bow, lerp3(start, end, (t0 + t1) / 2)), direction);
};

describe('a belly turns with the figure', () => {
  test.each([0, 90, 180, 270])('turned by %d degrees the quadriceps is on the front of both thighs', (yaw) => {
    const skeleton = figure(`root: { yaw: ${yaw} }`);
    const turn = (yaw * Math.PI) / 180;
    const facing: Vec3 = [Math.sin(turn), 0, Math.cos(turn)];
    for (const bone of ['thighL', 'thighR'] as const) {
      expect(reach(skeleton, bellyOn(skeleton, 'quadriceps', bone), facing)).toBeGreaterThan(MUSCLES.quadriceps.pieces[0].sagittal);
      expect(dot3(bellyOn(skeleton, 'hamstrings', bone).offset, facing)).toBeCloseTo(MUSCLES.hamstrings.pieces[0].sagittal, 9);
    }
  });

  test('with the thigh raised forward the quadriceps is on top and the hamstrings are below', () => {
    const skeleton = figure('joints: { thighL: 90 }');
    expect(bellyOn(skeleton, 'quadriceps', 'thighL').offset[1]).toBeCloseTo(MUSCLES.quadriceps.pieces[0].sagittal, 9);
    expect(bellyOn(skeleton, 'hamstrings', 'thighL').offset[1]).toBeCloseTo(MUSCLES.hamstrings.pieces[0].sagittal, 9);
  });

  test('a twist of the chest takes the chest muscles along', () => {
    const skeleton = figure('joints: { spine: { twist: 90 } }');
    // Turned to its left, the chest faces +x.
    for (const { offset } of belliesOf(MUSCLES.pectoralis, skeleton)) {
      expect(offset[0]).toBeCloseTo(MUSCLES.pectoralis.pieces[0].sagittal, 9);
    }
  });
});

/** The parts of a muscle of a standing figure in one direction, its round ends included. */
const span = (bellies: readonly Belly[], axis: 0 | 1 | 2): { from: number; to: number } => ({
  from: Math.min(...bellies.flatMap(({ start, end, width }) => [start[axis] - width / 2, end[axis] - width / 2])),
  to: Math.max(...bellies.flatMap(({ start, end, width }) => [start[axis] + width / 2, end[axis] + width / 2])),
});

describe('from where to where a muscle runs in a standing figure', () => {
  const standing = figure('');
  const { bones, landmarks } = standing;
  const heights = (id: MuscleId): { from: number; to: number } => span(belliesOf(MUSCLES[id], standing), 1);
  const leftOnly = (id: MuscleId): Belly[] => belliesOf(MUSCLES[id], standing).filter(({ start }) => start[0] > 0);
  /** A height on the pelvis: 0 between the hip joints, 1 at the waist. */
  const onPelvis = (t: number): number => lerp3(bones.pelvis.start, bones.pelvis.end, t)[1];

  test('the straight belly muscle reaches from the ribs down to the pubic bone, between the hip joints', () => {
    const { from, to } = heights('rectusAbdominis');
    expect(from).toBeLessThan(onPelvis(0.1));
    expect(from).toBeGreaterThan(onPelvis(-0.2));
    expect(to).toBeGreaterThan(landmarks.waist[1] + bones.spine.length);
  });

  test('the hip flexors begin at the front of the pelvis and end inside, high on the thigh', () => {
    const { from, to } = heights('hipFlexors');
    expect(to).toBeGreaterThan(onPelvis(0.5));
    expect(from).toBeLessThan(bones.thighL.start[1]);
    expect(from).toBeGreaterThan(lerp3(bones.thighL.start, bones.thighL.end, 0.25)[1]);
    const ending = leftOnly('hipFlexors').at(-1) as Belly;
    expect(ending.end[0]).toBeLessThan(bones.thighL.start[0]);
    expect(ending.end[2]).toBeGreaterThan(0);
  });

  test('the rotator cuff lies on the shoulder blade: behind the ribs, from there to the shoulder joint', () => {
    const cuff = leftOnly('rotatorCuff');
    expect(cuff[0]?.start[0]).toBeLessThan(0.75 * landmarks.shoulderL[0]);
    expect(cuff[0]?.start[1]).toBeLessThan(landmarks.shoulderL[1]);
    expect(cuff.at(-1)?.end[0]).toBeCloseTo(landmarks.shoulderL[0], 2);
    for (const { offset } of cuff) expect(offset[2]).toBeLessThan(0);
  });

  test('the spinal erectors begin at the sacrum', () => {
    expect(heights('erectorSpinae').from).toBeLessThan(onPelvis(0.4));
  });

  test('the trapezius reaches from the last thoracic vertebra to the back of the skull', () => {
    const { from, to } = heights('trapezius');
    expect(from).toBeLessThan(bones.thorax.start[1] + 0.1 * bones.thorax.length);
    expect(from).toBeGreaterThan(bones.spine.start[1]);
    expect(to).toBeGreaterThan(bones.head.start[1]);
  });

  test('the lats begin at the iliac crest and spread toward the armpits', () => {
    expect(heights('latissimus').from).toBeLessThan(onPelvis(0.65));
    const lat = leftOnly('latissimus');
    expect(lat.at(-1)?.end[0]).toBeGreaterThan(lat[0]?.start[0] as number);
  });

  test('the deltoid caps the shoulder and ends in the middle of the upper arm', () => {
    const { from, to } = heights('deltoid');
    const { start, end } = bones.upperArmL;
    expect(to).toBeGreaterThan(start[1]);
    expect(to).toBeLessThan(start[1] + 0.12 * bones.upperArmL.length);
    expect(from).toBeCloseTo(lerp3(start, end, 0.53)[1], 2);
  });

  test('the glutes run from beside the sacrum outward to the thigh', () => {
    const glute = leftOnly('gluteus');
    expect(span(glute, 0).from).toBeLessThan(0.02);
    expect(glute.at(-1)?.end[0]).toBeCloseTo(bones.thighL.start[0], 9);
    expect(glute.at(-1)?.end[1]).toBeLessThan(bones.thighL.start[1]);
  });

  test('the serratus lies on the side of the ribs, farther out than the chest muscle', () => {
    expect(span(leftOnly('serratus'), 0).to).toBeGreaterThan(span(leftOnly('pectoralis'), 0).to);
  });
});

describe('a muscle over a joint', () => {
  const JOINTED = MUSCLE_IDS.filter((id) => MUSCLES[id].pieces.length > 1);
  const DEEP_BENDS = {
    'a fold': 'joints: { spine: 70, neck: 60, thighL: 130, thighR: 130 }',
    'a backbend': 'joints: { spine: -60, neck: -60, thighL: -30, thighR: -30 }',
    'a twist': 'joints: { spine: { twist: 45 }, neck: { twist: 60 }, thighL: { abduct: 45, twist: 60 } }',
  };

  test.each(Object.entries(DEEP_BENDS))('has no gap in %s: every piece begins where the last one ended', (_, bend) => {
    const skeleton = figure(bend);
    for (const id of JOINTED) {
      const count = MUSCLES[id].pieces.length;
      belliesOf(MUSCLES[id], skeleton).forEach((belly, i, all) => {
        if (i % count > 0) expect(belly.start, id).toEqual(all[i - 1]?.end);
      });
    }
  });

  test('bends there with the body: folded, the belly muscle still ends at the pubic bone', () => {
    const lowEnd = (skeleton: Skeleton): number => {
      const { start } = belliesOf(MUSCLES.rectusAbdominis, skeleton)[0] as Belly;
      return Math.hypot(...sub3(start, skeleton.landmarks.hipCenter));
    };
    expect(lowEnd(figure('joints: { spine: 70 }'))).toBeCloseTo(lowEnd(figure('')), 9);
  });
});

describe('the bones that show a muscle where whole bones are coloured', () => {
  test('one bone of the trunk, or the same bone of both limbs', () => {
    expect(bonesShowing(MUSCLES.erectorSpinae)).toEqual(['spine']);
    expect(bonesShowing(MUSCLES.quadriceps)).toEqual(['thighL', 'thighR']);
  });
});

describe('how many bellies', () => {
  test('one on each limb, a pair beside the middle of the trunk, one in the middle, each in its pieces', () => {
    const skeleton = figure('');
    const bones = (id: MuscleId): BoneId[] => belliesOf(MUSCLES[id], skeleton).map(({ bone }) => bone);
    expect(bones('quadriceps')).toEqual(['thighL', 'thighR']);
    expect(bones('pectoralis')).toEqual(['thorax', 'thorax']);
    expect(bones('rectusAbdominis')).toEqual(['pelvis', 'spine']);
    expect(bones('hipFlexors')).toEqual(['pelvis', 'thighL', 'pelvis', 'thighR']);
  });
});

const POSTURE = `root: { yaw: 20, roll: 10 }, joints: { spine: { twist: 30, abduct: 10, flex: 20 },
  thighL: { flex: 80, abduct: 30, twist: 25 }, shinL: 60, upperArmR: { flex: 40, abduct: 70, twist: -15 }, forearmR: 50 },
  aim: { shinR: { azimuth: 30, elevation: -60 } }`;
/** The same posture in a mirror: sides swapped, and turned, tilted and aimed the other way. */
const IN_THE_MIRROR = `root: { yaw: -20, roll: -10 }, joints: { spine: { twist: -30, abduct: -10, flex: 20 },
  thighR: { flex: 80, abduct: 30, twist: 25 }, shinR: 60, upperArmL: { flex: 40, abduct: 70, twist: -15 }, forearmL: 50 },
  aim: { shinL: { azimuth: -30, elevation: -60 } }`;

const mirrored = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
const rounded = (points: readonly Vec3[]): string => points.map((p) => p.map((v) => (v + 1).toFixed(7)).join(' ')).join(', ');
const swapSide = (bone: BoneId): string => bone.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L'));

test.each(MUSCLE_IDS)('left and right are mirror images: %s', (id) => {
  const here = belliesOf(MUSCLES[id], figure(POSTURE)).map(
    ({ bone, start, bow, end }) => `${swapSide(bone)}: ${rounded([start, bow, end].map(mirrored))}`,
  );
  const there = belliesOf(MUSCLES[id], figure(IN_THE_MIRROR)).map(
    ({ bone, start, bow, end }) => `${bone}: ${rounded([start, bow, end])}`,
  );
  expect(there.sort()).toEqual(here.sort());
});

test('a figure of half the size has muscles of half the size', () => {
  const [full, half] = [figure(''), figure('root: { scale: 0.5 }')].map((s) => bellyOn(s, 'quadriceps', 'thighL')) as [Belly, Belly];
  expect(half.width).toBeCloseTo(full.width / 2, 12);
  expect(half.offset[2]).toBeCloseTo(full.offset[2] / 2, 12);
});
