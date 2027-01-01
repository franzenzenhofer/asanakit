import { describe, expect, test } from 'vitest';
import { LANDMARK_IDS, mirrorId } from '../core/types.js';
import { solvePose } from '../solve.js';
import { CAMERA_PRESET_IDS, resolveCamera } from '../core/camera.js';
import { annotationSchema, completePose, mirrorPose, parseAuthoredPose, parsePose, propSchema, serializePose, type PoseSpecInput } from './index.js';

const pose = (body: string): string => `asanakit: 4\nkind: pose\nid: x\nname: X\n${body}`;

/** Every form a joint value has, on the trunk and on a limb, and all that a root can say. */
const EVERYTHING = pose(`shows: left
figure:
  root: { yaw: 20, pitch: 5, roll: 8, position: [0.1, 0.2, 0.3] }
  joints:
    pelvis: 12
    spine: { flex: 10, abduct: 15, twist: 5 }
    thorax: { extend: 4, adduct: 7, internalRotation: 9 }
    neck: { externalRotation: 30 }
    forearmL: { flex: 90, twist: -40 }
    thighR: { abduct: 25, externalRotation: 10 }
  aim:
    head: { azimuth: 50, elevation: 60, twist: 20 }
    upperArmL: { azimuth: 30, elevation: -20, twist: 10 }
    shinL: { elevation: -80 }
contact: [toeL, hipCenter, handTipR]
muscles: { engaged: [quadricepsL, rectusAbdominis, gluteus], stretched: [hamstringsR, quadricepsR] }
expect:
  - { touch: [ankleL, hipJointR], within: 0.1 }
  - { twist: 20 }
annotations:
  - { type: angle, at: kneeL, from: hipJointL, to: ankleL }
  - { type: line, from: shoulderL, to: shoulderR, extend: 0.1 }
  - { type: plumb, at: ankleR }
  - { type: arrow, from: wristL, to: headTop, curve: 0.2 }
  - { type: label, at: elbowL, text: Lift, offset: [0.1, 0.2] }
  - { type: point, at: chest }
props:
  - { type: ground, y: 0.1, width: 2 }
  - { type: mat, at: [0.1, 0.2], yaw: 30 }
  - { type: block, at: handTipL, rotation: 15 }
  - { type: strap, from: handTipL, to: toeR, sag: 0.1 }
  - { type: wall, at: [0.4, -0.5], yaw: 30 }
  - { type: bolster, at: [-0.1, 0.2], y: 0.1, yaw: 90 }
  - { type: chair, at: [0, 0.2], yaw: -45 }
  - { type: blanket, at: [0.3, 0], yaw: 180 }
camera: { azimuth: -60, elevation: 20, roll: 5 }
`);

const OPTIONS = { annotations: annotationSchema.options, props: propSchema.options } as const;

/** Every type of a list with the landmarks it cannot do without, and nothing else said. */
const SHORTEST: PoseSpecInput = {
  asanakit: 4, kind: 'pose', id: 'x', name: 'X',
  annotations: [
    { type: 'angle', at: 'kneeL', from: 'hipJointL', to: 'ankleL' }, { type: 'line', from: 'wristL', to: 'chest' },
    { type: 'plumb', at: 'ankleL' }, { type: 'arrow', from: 'wristL', to: 'chest' },
    { type: 'label', at: 'kneeL', text: 'T' }, { type: 'point', at: 'kneeL' },
  ],
  props: [
    { type: 'ground' }, { type: 'mat' }, { type: 'block', at: 'wristL' }, { type: 'strap', from: 'wristL', to: 'toeL' },
    { type: 'wall' }, { type: 'bolster' }, { type: 'chair' }, { type: 'blanket' },
  ],
};

describe('mirrorPose', () => {
  test('writes the other side as a normal document', () => {
    const otherSide = pose(`shows: right
figure:
  root: { yaw: -20, pitch: 5, roll: -8, position: [-0.1, 0.2, 0.3] }
  joints:
    pelvis: 12
    spine: { flex: 10, abduct: -15, twist: -5 }
    thorax: { extend: 4, adduct: -7, internalRotation: -9 }
    neck: { externalRotation: -30 }
    forearmR: { flex: 90, twist: -40 }
    thighL: { abduct: 25, externalRotation: 10 }
  aim:
    head: { azimuth: -50, elevation: 60, twist: -20 }
    upperArmR: { azimuth: -30, elevation: -20, twist: 10 }
    shinR: { elevation: -80 }
contact: [toeR, hipCenter, handTipL]
muscles: { engaged: [quadricepsR, rectusAbdominis, gluteus], stretched: [hamstringsL, quadricepsL] }
expect:
  - { touch: [ankleR, hipJointL], within: 0.1 }
  - { twist: -20 }
annotations:
  - { type: angle, at: kneeR, from: hipJointR, to: ankleR }
  - { type: line, from: shoulderR, to: shoulderL, extend: 0.1 }
  - { type: plumb, at: ankleL }
  - { type: arrow, from: wristR, to: headTop, curve: -0.2 }
  - { type: label, at: elbowR, text: Lift, offset: [-0.1, 0.2] }
  - { type: point, at: chest }
props:
  - { type: ground, y: 0.1, width: 2 }
  - { type: mat, at: [-0.1, 0.2], yaw: -30 }
  - { type: block, at: handTipR, rotation: -15 }
  - { type: strap, from: handTipR, to: toeL, sag: 0.1 }
  - { type: wall, at: [-0.4, -0.5], yaw: -30 }
  - { type: bolster, at: [0.1, 0.2], y: 0.1, yaw: -90 }
  - { type: chair, at: [0, 0.2], yaw: 45 }
  - { type: blanket, at: [-0.3, 0], yaw: 180 }
camera: { azimuth: 60, elevation: 20, roll: -5 }
`);
    expect(mirrorPose(parsePose(EVERYTHING))).toEqual(parsePose(otherSide));
    expect(serializePose(mirrorPose(parseAuthoredPose(EVERYTHING)))).toBe(serializePose(parseAuthoredPose(otherSide)));
  });

  test.each(['annotations', 'props'] as const)('is tested here with every type of the %s', (list) => {
    const types = OPTIONS[list].map((option) => option.shape.type.value);
    expect(parsePose(EVERYTHING)[list].map(({ type }) => type)).toEqual(types);
    expect(SHORTEST[list]?.map(({ type }) => type)).toEqual(types);
  });

  test('writes out a default that has a side, and no other one', () => {
    const mirrored = mirrorPose(SHORTEST);
    expect(completePose(mirrored)).toEqual(mirrorPose(completePose(SHORTEST)));
    expect(mirrored.annotations?.[4]).toEqual({ type: 'label', at: 'kneeR', text: 'T', offset: [-0.08, 0.04] });
    expect(mirrored.props?.[4]).toEqual({ type: 'wall' });
    expect(mirrored.props?.[1]).toEqual({ type: 'mat' });
    expect(serializePose(mirrorPose(mirrored))).toBe(serializePose(SHORTEST));
  });

  test('solves to the mirror image: names swapped, x negated', () => {
    const [authored, mirrored] = [parsePose(EVERYTHING), mirrorPose(parsePose(EVERYTHING))].map((each) => solvePose(each).landmarks);
    for (const id of LANDMARK_IDS) {
      const [x, y, z] = authored?.[id] ?? [NaN, NaN, NaN];
      [-x, y, z].forEach((value, axis) => expect(mirrored?.[mirrorId(id)][axis], id).toBeCloseTo(value, 12));
    }
  });

  test('twice gives the same document, with every default filled in or none', () => {
    for (const document of [parsePose(EVERYTHING), parseAuthoredPose(EVERYTHING), parseAuthoredPose(pose(''))]) {
      expect(mirrorPose(mirrorPose(document))).toEqual(document);
    }
  });

  test('writes no negative zero', () => {
    const { figure } = mirrorPose(parsePose(pose('figure: { joints: { spine: { twist: 0 } }, aim: { head: { elevation: 0 } } }\n')));
    expect(figure.root).toEqual({ yaw: 0, pitch: 0, roll: 0, position: [0, 0, 0], scale: 1 });
    const { props } = mirrorPose(parsePose(pose('props: [{ type: mat }, { type: wall, at: [0, 1], yaw: 180 }, { type: chair, yaw: -180 }]\n')));
    expect(props).toMatchObject([{ at: [0, 0], yaw: 0 }, { at: [0, 1], yaw: 180 }, { yaw: -180 }]);
    expect([figure.joints.spine, figure.aim.head]).toEqual([{ twist: 0 }, { azimuth: 0, elevation: 0, twist: 0 }]);
  });

  test('leaves the keys of other programs alone, also one that ends like a left bone', () => {
    const text = (figure: unknown): string => pose(`figure: ${JSON.stringify(figure)}\n`);
    expect(mirrorPose(parseAuthoredPose(text({ joints: { 'x-toolL': 5, thighL: 40, spine: { twist: 5, 'x-twist': 5 } } }))))
      .toEqual(parseAuthoredPose(text({ joints: { 'x-toolL': 5, thighR: 40, spine: { twist: -5, 'x-twist': 5 } } })));
    const prop = pose('props: [{ type: block, at: wristL, x-heldL: wristL }]\n');
    expect(mirrorPose(parseAuthoredPose(prop)).props).toEqual([{ type: 'block', at: 'wristR', 'x-heldL': 'wristL' }]);
  });
});

test('a file with the flag `mirror` fails as an unknown key', () => {
  expect(() => parsePose(pose('figure:\n  mirror: true\n'), 'old.pose.yaml'))
    .toThrow('figure.mirror (line 6): the format has no such key');
});

describe('the camera of a mirrored pose', () => {
  type Camera = NonNullable<PoseSpecInput['camera']>;
  const document = (camera: Camera): PoseSpecInput => ({ asanakit: 4, kind: 'pose', id: 'x', name: 'X', camera });
  const otherSide = (camera: Camera): Camera | undefined => mirrorPose(document(camera)).camera;

  test('looks from the other side: a view from the left is one from the right, and front, back, top and bottom stay', () => {
    expect(CAMERA_PRESET_IDS.map((id) => [id, otherSide(id)])).toEqual([
      ['front', 'front'], ['back', 'back'], ['left', 'right'], ['right', 'left'], ['side', { azimuth: 84, elevation: 0, roll: 0 }],
      ['three-quarter', { azimuth: 45, elevation: 10, roll: 0 }], ['top', 'top'], ['bottom', 'bottom'],
    ]);
  });

  test.each(CAMERA_PRESET_IDS)('%s has the azimuth and the roll negated and the elevation unchanged, and twice is %s again', (id) => {
    const { azimuth, elevation, roll } = resolveCamera(id);
    const mirrored = resolveCamera(otherSide(id));
    expect([(mirrored.azimuth + azimuth) % 360, mirrored.elevation, mirrored.roll + roll]).toEqual([0, elevation, 0]);
    expect(mirrorPose(mirrorPose(document(id)))).toEqual(document(id));
  });

  test('says no more than was written, keeps half a turn and the keys of other programs', () => {
    expect(otherSide({ azimuth: 30 })).toEqual({ azimuth: -30 });
    expect(otherSide({ elevation: 20 })).toEqual({ elevation: 20 });
    expect(otherSide({ azimuth: -180, roll: 180 })).toEqual({ azimuth: -180, roll: 180 });
    expect(otherSide({ azimuth: 84, 'x-lens': 'wide' } as Camera)).toEqual({ azimuth: -84, 'x-lens': 'wide' });
    expect(mirrorPose(SHORTEST)).not.toHaveProperty('camera');
  });
});
