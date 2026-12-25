import { describe, expect, test } from 'vitest';
import type { BoneId, Skeleton } from '../core/types.js';
import { dot3, lerp3, sub3, type Vec3 } from '../core/vec3.js';
import { parsePose } from '../format/index.js';
import { MUSCLE_IDS, type MuscleId } from '../format/vocabulary.js';
import { solvePose } from '../solve.js';
import { belliesOf, type Belly } from './bellies.js';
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
  const { t0, t1 } = MUSCLES.quadriceps;
  return dot3(sub3(belly.bow, lerp3(start, end, (t0 + t1) / 2)), direction);
};

describe('a belly turns with the figure', () => {
  test.each([0, 90, 180, 270])('turned by %d degrees the quadriceps is on the front of both thighs', (yaw) => {
    const skeleton = figure(`root: { yaw: ${yaw} }`);
    const turn = (yaw * Math.PI) / 180;
    const facing: Vec3 = [Math.sin(turn), 0, Math.cos(turn)];
    for (const bone of ['thighL', 'thighR'] as const) {
      expect(reach(skeleton, bellyOn(skeleton, 'quadriceps', bone), facing)).toBeGreaterThan(MUSCLES.quadriceps.sagittal);
      expect(dot3(bellyOn(skeleton, 'hamstrings', bone).offset, facing)).toBeCloseTo(MUSCLES.hamstrings.sagittal, 9);
    }
  });

  test('with the thigh raised forward the quadriceps is on top and the hamstrings are below', () => {
    const skeleton = figure('joints: { thighL: 90 }');
    expect(bellyOn(skeleton, 'quadriceps', 'thighL').offset[1]).toBeCloseTo(MUSCLES.quadriceps.sagittal, 9);
    expect(bellyOn(skeleton, 'hamstrings', 'thighL').offset[1]).toBeCloseTo(MUSCLES.hamstrings.sagittal, 9);
  });

  test('a twist of the chest takes the chest muscles along', () => {
    const skeleton = figure('joints: { spine: { twist: 90 } }');
    // Turned to its left, the chest faces +x.
    for (const { offset } of belliesOf(MUSCLES.pectoralis, skeleton)) {
      expect(offset[0]).toBeCloseTo(MUSCLES.pectoralis.sagittal, 9);
    }
  });
});

describe('how many bellies', () => {
  test('one on each limb, a pair beside the middle of the trunk, one in the middle', () => {
    const skeleton = figure('');
    const bones = (id: MuscleId): BoneId[] => belliesOf(MUSCLES[id], skeleton).map(({ bone }) => bone);
    expect(bones('quadriceps')).toEqual(['thighL', 'thighR']);
    expect(bones('pectoralis')).toEqual(['thorax', 'thorax']);
    expect(bones('rectusAbdominis')).toEqual(['spine']);
  });
});

const POSTURE = `root: { yaw: 20, roll: 10 }, joints: { spine: { twist: 30, abduct: 10, flex: 20 },
  thighL: { flex: 80, abduct: 30, twist: 25 }, shinL: 60, upperArmR: { flex: 40, abduct: 70, twist: -15 }, forearmR: 50 },
  world: { shinR: { azimuth: 30, elevation: -60 } }`;
/** The same posture in a mirror: sides swapped, and turned, tilted and aimed the other way. */
const IN_THE_MIRROR = `root: { yaw: -20, roll: -10 }, joints: { spine: { twist: -30, abduct: -10, flex: 20 },
  thighR: { flex: 80, abduct: 30, twist: 25 }, shinR: 60, upperArmL: { flex: 40, abduct: 70, twist: -15 }, forearmL: 50 },
  world: { shinL: { azimuth: -30, elevation: -60 } }`;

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
