import { describe, expect, it } from 'vitest';
import type { BoneId } from '../core/types.js';
import { completePose, contentHash, mirrorPose, parsePose, type PoseSpec, type PoseSpecInput } from '../format/index.js';
import { reduce } from './actions.js';
import { aimBone, setBoneMode, setJoint } from './bone.js';
import { diffPoses } from './diff.js';

const POSE = parsePose(`{ asanakit: 3, kind: pose, id: lunge, name: Lunge, tags: [a], cues: [Breathe], figure: {
  root: { yaw: 20, pitch: 10 }, joints: { spine: { flex: 12, twist: 6 }, thighL: { flex: 70, abduct: 10 }, shinL: 80, upperArmR: 90, forearmR: 30 },
  aim: { thighR: { azimuth: 170, elevation: -40 }, shinR: { azimuth: 175, elevation: -20 }, neck: { azimuth: 5, elevation: 80 } } } }`);

const edited = (edit: (pose: PoseSpecInput) => PoseSpecInput): PoseSpec => completePose(edit(POSE));

describe('diffPoses', () => {
  it('finds nothing between a pose and itself', () => {
    expect(diffPoses(POSE, POSE)).toEqual([]);
  });

  it('names the one joint that moved, and no bone that hangs off it', () => {
    expect(diffPoses(POSE, edited((pose) => setJoint(pose, 'shinL', 'flex', 48)))).toEqual([
      { type: 'joint', bone: 'shinL', channel: 'flex', before: 80, after: 48 },
    ]);
    expect(diffPoses(POSE, edited((pose) => setJoint(pose, 'upperArmR', 'flex', 100)))).toEqual([
      { type: 'joint', bone: 'upperArmR', channel: 'flex', before: 90, after: 100 },
    ]);
  });

  it('gives an entry for each movement of a joint', () => {
    expect(diffPoses(POSE, edited((pose) => setJoint(setJoint(pose, 'thighL', 'flex', 60), 'thighL', 'abduct', 0)))).toEqual([
      { type: 'joint', bone: 'thighL', channel: 'flex', before: 70, after: 60 },
      { type: 'joint', bone: 'thighL', channel: 'abduct', before: 10, after: 0 },
    ]);
  });

  it('tells a small move as a small change, also where the solver changes to other angles for the same arm', () => {
    const arm = (flex: number): PoseSpec => edited((pose) => setJoint(pose, 'upperArmR', 'flex', flex));
    expect(diffPoses(arm(170), arm(187))).toEqual([{ type: 'joint', bone: 'upperArmR', channel: 'flex', before: 170, after: 187 }]);
    const back = diffPoses(arm(187), arm(170));
    expect(back).toHaveLength(1);
    expect(back[0]).toMatchObject({ type: 'joint', bone: 'upperArmR', channel: 'flex' });
  });

  it('names a joint that bends because its bone keeps its own direction while its parent moves', () => {
    const lower = edited((pose) => aimBone(pose, 'thighR', { azimuth: 175, elevation: -50 }));
    const joints = diffPoses(POSE, lower).map((entry) => (entry.type === 'joint' ? entry.bone : entry.type));
    expect(new Set(joints)).toEqual(new Set(['thighR', 'shinR']));
  });

  it('finds nothing when a bone is given the other way', () => {
    const bones: readonly BoneId[] = ['spine', 'thighL', 'shinL', 'upperArmR', 'forearmR', 'thighR', 'shinR', 'neck', 'handR'];
    const other = edited((pose) => bones.reduce(
      (all, bone) => setBoneMode(all, bone, POSE.figure.aim[bone] === undefined ? 'aim' : 'joint'), pose));
    expect(Object.keys(other.figure.aim)).not.toEqual(Object.keys(POSE.figure.aim));
    expect(diffPoses(POSE, other)).toEqual([]);
  });

  it('gives a turned figure as one entry, also with aimed bones, and none for a full turn', () => {
    const turned = edited((pose) => reduce(reduce(pose, { type: 'set-root', field: 'yaw', value: 90 }), { type: 'set-root', field: 'roll', value: 5 }));
    expect(diffPoses(POSE, turned)).toEqual([
      { type: 'turn', before: { yaw: 20, pitch: 10, roll: 0 }, after: { yaw: 90, pitch: 10, roll: 5 } },
    ]);
    expect(diffPoses(POSE, edited((pose) => reduce(pose, { type: 'set-root', field: 'yaw', value: -340 })))).toEqual([]);
  });

  it('passes over an angle nobody sees, and never over a joint that moved in three small ways', () => {
    const by = (angle: number): PoseSpec => edited((pose) =>
      (['flex', 'abduct', 'twist'] as const).reduce((all, channel) => setJoint(all, 'handL', channel, angle), pose));
    expect(diffPoses(POSE, by(0.05))).toEqual([]);
    expect(diffPoses(POSE, by(0.07)).map((entry) => entry.type === 'joint' && [entry.bone, entry.channel])).toEqual([
      ['handL', 'flex'], ['handL', 'abduct'], ['handL', 'twist'],
    ]);
  });

  it('gives the place, the size and the ground of the figure as fields', () => {
    const { figure } = POSE;
    const other: PoseSpec = { ...POSE, figure: { ...figure, grounded: false, root: { ...figure.root, position: [0, 1, 0], scale: 0.9 } } };
    expect(diffPoses(POSE, other)).toEqual([
      { type: 'field', field: 'figure.grounded', before: true, after: false },
      { type: 'field', field: 'figure.root.position', before: [0, 0, 0], after: [0, 1, 0] },
      { type: 'field', field: 'figure.root.scale', before: 1, after: 0.9 },
    ]);
  });

  it('gives every other field with both values, defaults filled in, in the order of the format', () => {
    const other: PoseSpec = {
      ...POSE, camera: 'side', name: 'Low lunge', breath: 'inhale', contact: ['toeL'], cues: [],
      muscles: { engaged: ['quadriceps'], stretched: [] }, expect: [{ straight: 'kneeR' }],
    };
    expect(diffPoses(POSE, other)).toEqual([
      { type: 'field', field: 'name', before: 'Lunge', after: 'Low lunge' },
      { type: 'field', field: 'breath', before: undefined, after: 'inhale' },
      { type: 'field', field: 'cues', before: ['Breathe'], after: [] },
      { type: 'field', field: 'contact', before: [], after: ['toeL'] },
      { type: 'field', field: 'expect', before: [], after: [{ straight: 'kneeR' }] },
      { type: 'field', field: 'muscles', before: { engaged: [], stretched: [] }, after: { engaged: ['quadriceps'], stretched: [] } },
      { type: 'field', field: 'camera', before: 'front', after: 'side' },
    ]);
  });

  it('finds no difference in what the hash does not count', async () => {
    const other: PoseSpec = { ...POSE, by: 'Ada', updated: '2026-12-25', review: { status: 'draft' }, ...{ 'x-a': 1 } };
    expect(await contentHash(other)).toBe(await contentHash(POSE));
    expect(diffPoses(POSE, other)).toEqual([]);
  });

  it('gives the mirrored differences for two mirrored poses', () => {
    const other = edited((pose) => setJoint(setJoint(pose, 'shinL', 'flex', 48), 'head', 'twist', 10));
    expect(diffPoses(mirrorPose(POSE), mirrorPose(other))).toEqual([
      { type: 'joint', bone: 'head', channel: 'twist', before: 0, after: -10 },
      { type: 'joint', bone: 'shinR', channel: 'flex', before: 80, after: 48 },
    ]);
  });

  it('changes neither pose', () => {
    const [a, b] = [structuredClone(POSE), completePose({ ...POSE, figure: {} })];
    const before = structuredClone(b);
    diffPoses(a, b);
    expect([a, b]).toEqual([POSE, before]);
  });
});
