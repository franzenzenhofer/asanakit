import { describe, expect, it } from 'vitest';
import { completePose, parseAuthoredPose, parsePose, type PoseSpecInput } from '../format/index.js';
import { solvePose } from '../solve.js';
import { isSymmetric } from '../anatomy/symmetry.js';
import { validatePose } from '../anatomy/validate.js';
import { reduce, type EditorAction } from './actions.js';
import { limitJoint } from './limit-joint.js';

const PLAIN = `
asanakit: 3
kind: pose
id: p
name: P
figure:
  root: { yaw: 10 }
  joints: { shinL: { flex: 20 }, handL: 5 }
  aim: { upperArmL: { azimuth: 30, elevation: 10 } }
props: [{ type: mat }]
muscles: { engaged: [deltoid] }
camera: { azimuth: 30 }
`;

/** The same pose with an `x-` key in every map, each with a value of its own. */
const EXTENDED = `
asanakit: 3
kind: pose
id: p
name: P
x-pose: 1.123456789
figure:
  x-figure: null
  root: { yaw: 10, x-root: { any: [1] } }
  joints: { shinL: { flex: 20, x-shinL: a }, handL: 5, x-toolL: b }
  aim: { upperArmL: { azimuth: 30, elevation: 10, x-armL: c }, x-toolL: null }
props: [{ type: mat, x-mat: d }]
muscles: { engaged: [deltoid], x-muscles: e }
camera: { azimuth: 30, x-camera: f }
`;

const extensionsIn = (value: unknown): string[] => {
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value)
    .flatMap(([key, item]) => (key.startsWith('x-') ? [`${key} ${JSON.stringify(item)}`] : extensionsIn(item))).sort();
};

/** One edit or more of every kind; the compiler refuses a list that leaves a kind out. */
const EDITS: { readonly [K in EditorAction['type']]: readonly Extract<EditorAction, { type: K }>[] } = {
  'set-joint': [
    { type: 'set-joint', bone: 'shinL', channel: 'flex', value: 30 }, { type: 'set-joint', bone: 'shinL', channel: 'flex', value: 0 },
    { type: 'set-joint', bone: 'upperArmL', channel: 'abduct', value: 30 },
  ],
  'set-aim': [{ type: 'set-aim', bone: 'upperArmL', channel: 'azimuth', value: 5 }],
  'aim-bone': [
    { type: 'aim-bone', bone: 'upperArmL', azimuth: 0, elevation: 90 }, { type: 'aim-bone', bone: 'shinL', azimuth: 0, elevation: 0 },
  ],
  'set-bone-mode': [
    { type: 'set-bone-mode', bone: 'shinL', mode: 'aim' }, { type: 'set-bone-mode', bone: 'upperArmL', mode: 'joint' },
  ],
  'reset-bone': [{ type: 'reset-bone', bone: 'shinL' }, { type: 'reset-bone', bone: 'upperArmL' }],
  'set-root': [{ type: 'set-root', field: 'pitch', value: 5 }],
  'set-camera': [{ type: 'set-camera', camera: { azimuth: 5 } }],
  mirror: [{ type: 'mirror' }],
  'set-meta': [{ type: 'set-meta', patch: { name: 'Q' } }],
  'set-muscle': [{ type: 'set-muscle', list: 'engaged', muscle: 'deltoid', on: false }],
  'set-contact': [{ type: 'set-contact', landmark: 'toeL', on: true }],
  'set-props': [{ type: 'set-props', props: parseAuthoredPose(EXTENDED).props }],
};

describe('x- keys', () => {
  it('stay when a pose is edited', () => {
    const pose = parseAuthoredPose(EXTENDED);
    expect(extensionsIn(pose)).toHaveLength(10);
    for (const edit of Object.values(EDITS).flat()) {
      expect(extensionsIn(reduce(pose, edit, 'both')), JSON.stringify(edit)).toEqual(extensionsIn(pose));
    }
  });

  it('stay on their bone when it is given the other way, and when it goes back to rest', () => {
    const pose = parseAuthoredPose(EXTENDED);
    const aimed = reduce(pose, { type: 'set-bone-mode', bone: 'shinL', mode: 'aim' });
    expect(aimed.figure?.aim?.shinL).toMatchObject({ 'x-shinL': 'a' });
    const angled = reduce(pose, { type: 'set-bone-mode', bone: 'upperArmL', mode: 'joint' });
    expect(angled.figure?.joints?.upperArmL).toMatchObject({ 'x-armL': 'c' });
    const atRest = reduce(pose, { type: 'reset-bone', bone: 'shinL' });
    expect(atRest.figure?.joints).toEqual({ shinL: { 'x-shinL': 'a' }, handL: 5, 'x-toolL': 'b' });
  });

  it.each([
    ['angles, and a key on each side', 'joints: { upperArmL: { flex: 300, x-label: left }, upperArmR: { flex: 300, x-label: right }, x-toolL: 1, x-toolR: 2 }'],
    ['angles, and a key on the repaired side only', 'joints: { upperArmL: { flex: 300, x-label: left }, upperArmR: 300 }'],
    ['angles, and a key on the other side only', 'joints: { upperArmL: 300, upperArmR: { flex: 300, x-label: right } }'],
    ['directions', 'aim: { thighL: { azimuth: 180, elevation: 0, x-label: left }, thighR: { azimuth: 180, elevation: 0, x-label: right } }'],
    ['a bone at rest beside it', 'joints: { upperArmL: 300, upperArmR: 300, forearmL: { x-label: left }, handR: { x-label: right } }'],
  ])('stay on their side when a joint is brought back into its range on both: %s', (_what, figure) => {
    const pose = parseAuthoredPose(`{ asanakit: 3, kind: pose, id: p, name: P, figure: { ${figure} } }`);
    const bone = figure.includes('thighL') ? 'thighL' : 'upperArmL';
    const fix = limitJoint(pose, bone);
    if (!fix.fixed) throw new Error(`not fixed: ${fix.reason}`);
    const labels = ({ figure: { joints = {}, aim = {} } = {} }: PoseSpecInput): string[] =>
      Object.entries({ ...joints, ...aim }).flatMap(([id, value]) => (id.startsWith('x-') ? [`${id} ${JSON.stringify(value)}`] : extensionsIn(value).map((key) => `${id} ${key}`))).sort();
    expect(labels(fix.pose)).toEqual(labels(pose));
    expect(isSymmetric(completePose(fix.pose))).toBe(true);
  });

  it('go with the camera map when a preset takes its place, because a name holds no keys', () => {
    expect(reduce(parseAuthoredPose(EXTENDED), { type: 'set-camera', camera: 'side' }).camera).toBe('side');
  });

  it('change nothing about the figure, mirrored or not', () => {
    const mirrored = (pose: PoseSpecInput): string => JSON.stringify(reduce(pose, { type: 'mirror' }));
    for (const change of [(text: string) => text, (text: string) => mirrored(parseAuthoredPose(text))]) {
      const [plain, extended] = [parsePose(change(PLAIN)), parsePose(change(EXTENDED))];
      expect(solvePose(extended)).toEqual(solvePose(plain));
      expect(validatePose(extended)).toEqual(validatePose(plain));
    }
  });
});
