import { describe, expect, test } from 'vitest';
import { conjugateQuat, mulQuat, yawPitchRollDeg } from '../core/quat.js';
import { DEFAULT_RIG } from '../core/rig.js';
import { solveSkeleton } from '../core/skeleton.js';
import type { BoneId } from '../core/types.js';
import { parsePose, resolveFigure } from '../format/index.js';
import { measuredJointAngles } from './decompose.js';
import { CHANNELS, channelsOf, ROM } from './rom.js';
import { validatePose } from './validate.js';

/** Bones are named without their side: `thighS` is the left thigh, and then the right one. */
const SIDES = [
  { side: 'L', out: 1 },
  { side: 'R', out: -1 },
] as const;
const ROOTS = ['{}', '{ yaw: 70 }', '{ pitch: 90 }', '{ yaw: -130, pitch: 40, roll: 165 }'];

type Aims = Readonly<Record<string, readonly [outward: number, elevation: number, twist?: number]>>;

const poseOf = (body: string): ReturnType<typeof parsePose> =>
  parsePose(`asanakit: 4\nkind: pose\nid: t\nname: T\nshows: left\nfigure:\n${body}`, 't.pose.yaml');

/** What lint says about joints: bone, channel, rounded angle, severity. */
const jointFindings = (body: string): string[] =>
  validatePose(poseOf(body)).flatMap((issue) =>
    issue.code === 'joint-range' || issue.code === 'joint-cannot'
      ? [`${issue.bone} ${issue.channel} ${Math.round(issue.measured)} ${issue.severity}`]
      : []);

const aimLines = (aims: Aims, side: 'L' | 'R', out: 1 | -1): string =>
  Object.entries(aims).map(([bone, [outward, elevation, twist]]) =>
    `    ${bone.replace(/S$/, side)}: { azimuth: ${outward * out}, elevation: ${elevation}${twist === undefined ? '' : `, twist: ${twist}`} }\n`).join('');

/** The findings of one limb, for both sides and every way the figure can lie: they must all be the same. */
const everywhere = (aims: Aims): string[] => {
  const all = SIDES.flatMap(({ side, out }) => ROOTS.map((root) =>
    jointFindings(`  root: ${root}\n  aim:\n${aimLines(aims, side, out)}`).map((line) => line.replace(/^(\w+)[LR] /, '$1S '))));
  for (const found of all) expect(found).toEqual(all[0]);
  return all[0] ?? [];
};

const LEG_DOWN = { shinS: [0, -90], footS: [0, 0] } as const;

describe('the joint angles of a solved figure', () => {
  test('are the ones it was given, within half a degree, for all 21 bones at once', () => {
    const shares = [0, 0.3, 0.8, -0.3, -0.8];
    for (const share of shares) {
      const joints = Object.fromEntries(DEFAULT_RIG.bones.map(({ id }) => [id, Object.fromEntries(
        channelsOf(id).map((channel) => [channel, (share < 0 ? -(ROM[id][channel]?.min ?? 0) : (ROM[id][channel]?.max ?? 0)) * share]),
      )])) as Record<BoneId, Record<string, number>>;
      const figure = resolveFigure(poseOf('  root: { yaw: 35, pitch: 60, roll: -20 }\n').figure);
      const { bones } = solveSkeleton({ ...figure, joints }, DEFAULT_RIG);
      expect(DEFAULT_RIG.bones).toHaveLength(21);
      for (const bone of DEFAULT_RIG.bones) {
        const parent = bone.parent === null ? yawPitchRollDeg(35, 60, -20) : bones[bone.parent].orientation;
        const found = measuredJointAngles(bone, mulQuat(conjugateQuat(parent), bones[bone.id].orientation));
        for (const channel of CHANNELS) {
          expect(Math.abs(found[channel] - (joints[bone.id][channel] ?? 0)), `${bone.id} ${channel} ${share}`).toBeLessThan(0.5);
        }
      }
    }
  });
});

describe('lint of an aimed bone', () => {
  test('is silent within the range', () => {
    expect(everywhere({ thighS: [0, 30], shinS: [0, -80], footS: [0, 0] })).toEqual([]);
    expect(everywhere({ thighS: [60, -20], ...LEG_DOWN })).toEqual([]);
    expect(everywhere({ upperArmS: [90, 0], forearmS: [90, 0], handS: [90, 0] })).toEqual([]);
  });

  test('finds a thigh behind the body or folded too far', () => {
    expect(everywhere({ thighS: [180, 0], shinS: [180, 0], footS: [180, -70] })).toEqual(['thighS flex -90 error']);
    expect(everywhere({ thighS: [0, 75], shinS: [0, 75], footS: [180, 75] })).toEqual(['thighS flex 165 error']);
  });

  test('counts an arm a little past overhead from overhead, not from the other way round', () => {
    const past = { upperArmS: [180, 82], forearmS: [180, 62], handS: [180, 62] } as const;
    expect(everywhere(past)).toEqual(['upperArmS flex 188 warning']);
  });

  test('does not tell flexion from twist where the bone lies along the flexion axis, or nearly', () => {
    for (const elevation of [0, -5, 5]) expect(everywhere({ thighS: [90, elevation], shinS: [0, -90], footS: [90, 0] })).toEqual([]);
  });

  test('finds a leg that crosses too far', () => {
    expect(everywhere({ thighS: [-90, -40], shinS: [-90, -40], footS: [0, 0] })).toEqual(['thighS abduct -50 error']);
  });

  test('finds a trunk that is turned or tipped too far, and measures neither neck nor head a second time', () => {
    expect(jointFindings('  aim:\n    spine: { azimuth: 0, elevation: 90, twist: 180 }\n    neck: { azimuth: 0, elevation: 90 }\n    head: { azimuth: 0, elevation: 90 }\n'))
      .toEqual(['spine twist 180 error']);
    expect(jointFindings('  aim:\n    spine: { azimuth: 180, elevation: 30 }\n')).toEqual(['spine flex -60 error']);
  });

  test('says nothing about the pelvis, which has no bone to turn against', () => {
    expect(jointFindings('  aim:\n    pelvis: { azimuth: 0, elevation: 0 }\n    spine: { azimuth: 0, elevation: 0 }\n')
      .filter((line) => line.startsWith('pelvis'))).toEqual([]);
  });
});

describe('the roll of an aimed bone', () => {
  test('counts when it is written', () => {
    expect(everywhere({ thighS: [0, -90, 120], shinS: [0, -90, 120], footS: [0, 0, 120] })).toContain('thighS twist 120 error');
    expect(everywhere({ upperArmS: [0, 0, -120], forearmS: [0, 0, -120], handS: [0, 0, -120] })).not.toEqual([]);
  });

  test('is no finding when nobody wrote it: an arm overhead, a flat hand, an arm to the side with a level elbow', () => {
    expect(everywhere({ upperArmS: [180, 83], forearmS: [180, 83], handS: [180, 83] })).toEqual([]);
    expect(everywhere({ upperArmS: [0, 0], forearmS: [0, 0], handS: [0, 85] })).toEqual([]);
    expect(everywhere({ upperArmS: [90, 0], forearmS: [0, 0], handS: [0, 0] })).toEqual([]);
  });

  test('is told by the knee: a thigh forward whose shin points straight out has turned in the hip', () => {
    expect(everywhere({ thighS: [0, 0], shinS: [90, 0], footS: [0, 0] })).toEqual(['thighS twist -90 error']);
  });

  test('is told by the foot of a straight leg, which cannot point backward', () => {
    expect(everywhere({ thighS: [0, -90], shinS: [0, -90], footS: [180, 0] })).not.toEqual([]);
    expect(everywhere({ thighS: [0, -90], shinS: [0, -90], footS: [90, 0] })).toEqual([]);
  });

  test('is shown by a bone that hangs on it: a shin that is not aimed itself', () => {
    expect(jointFindings('  aim:\n    thighL: { azimuth: 0, elevation: -90, twist: 120 }\n  joints:\n    shinL: 90\n')).toEqual(['thighL twist 120 error']);
    expect(jointFindings('  root: {}\n  aim:\n    pelvis: { azimuth: 0, elevation: 90, twist: 120 }\n    spine: { azimuth: 0, elevation: 90, twist: 120 }\n    thighL: { azimuth: 0, elevation: -90 }\n  joints:\n    shinL: 90\n'))
      .toEqual(['thighL twist -120 error']);
  });

  test('an arm that is sound with its elbow bent about the hinge alone is found sound, however narrow that way is', () => {
    expect(everywhere({ upperArmS: [26, 29], forearmS: [-124, -48], handS: [-4, -74] })).toEqual([]);
  });

  test('a hand bent far at the wrist is found sound whichever way round the forearm has to be turned for it', () => {
    const trunk = { spine: [180, 65] } as const;
    expect(everywhere({ ...trunk, upperArmS: [-21, -62], forearmS: [-2, 28], handS: [169, 67] })).toEqual([]);
    expect(everywhere({ ...trunk, upperArmS: [6, -33], forearmS: [8, -23], handS: [8, 61] })).toEqual([]);
  });

  test('an arm is found sound that leaves its bones only a few degrees to roll in', () => {
    const arm = { clavicleS: [99, -10], upperArmS: [47.57172, -6.27383], forearmS: [99.95584, -13.14972], handS: [133.34064, -18.31026] } as const;
    expect(everywhere(arm)).toEqual([]);
  });

  test('a nearly straight elbow is not taken for one bent the wrong way while the arm is sound the right way round', () => {
    const trunk = { pelvis: [0, 50], spine: [0, 45] } as const;
    expect(everywhere({ ...trunk, upperArmS: [15, -36], forearmS: [22, -28], handS: [68, 48] })).toEqual([]);
  });

  test('a knee pushed sideways by a written roll is a movement a knee does not have', () => {
    expect(everywhere({ thighS: [0, 0, 0.001], shinS: [30, -40], footS: [0, 0] })).toContain('shinS abduct 23 error');
    // Whole degrees leave a trace of it, which is no finding.
    expect(everywhere({ thighS: [0, 0, 0.001], shinS: [1, -40], footS: [0, 0] })).toEqual([]);
  });

  test('a trace of it is no finding either when the same bone is given by its joint angles', () => {
    const sideways = (degrees: number): string[] => jointFindings(`  joints:\n    shinL: { flex: 40, abduct: ${degrees} }\n    forearmR: { flex: 40, abduct: ${-degrees} }\n`);
    expect(sideways(0.9)).toEqual([]);
    expect(sideways(1.1)).toEqual(['forearmR abduct -1 error', 'shinL abduct 1 error']);
  });

  test('a knee that bends the wrong way is still an error', () => {
    expect(everywhere({ thighS: [0, -90], shinS: [0, -40], footS: [0, 40] })).toContain('shinS flex -50 error');
  });
});
