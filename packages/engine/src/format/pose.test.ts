import { describe, expect, test } from 'vitest';
import { completePose, completeSheet, FormatError, jsonSchema, parseAuthoredPose, parsePose, resolveFigure } from './index.js';

const MINIMAL = `
asanakit: 3
kind: pose
id: tadasana
name: Mountain Pose
figure:
  joints:
    upperArmL: 5
`;

describe('parsePose', () => {
  test('parses YAML and fills in defaults', () => {
    const pose = parsePose(MINIMAL, 'tadasana.pose.yaml');
    expect(pose.id).toBe('tadasana');
    expect(pose.figure.grounded).toBe(true);
    expect(pose.figure.root.yaw).toBe(0);
    expect(pose.figure.root.pitch).toBe(0);
    expect(pose.figure.root.scale).toBe(1);
    expect(pose.figure.joints.upperArmL).toBe(5);
    expect(pose.camera).toBe('front');
    expect(pose.physics).toBe('none');
    expect(pose.props).toEqual([]);
    expect(pose.annotations).toEqual([]);
  });

  test('parses the object form of a joint value', () => {
    const pose = parsePose(
      'asanakit: 3\nkind: pose\nid: x\nname: X\nfigure:\n  joints:\n    upperArmL: { abduct: 90, twist: -15 }\n',
      'x.pose.yaml',
    );
    expect(pose.figure.joints.upperArmL).toEqual({ abduct: 90, twist: -15 });
  });

  test('speaks anatomical antonyms: extend, adduct, internal and external rotation', () => {
    const pose = parsePose(
      [
        'asanakit: 3',
        'kind: pose',
        'id: x',
        'name: X',
        'figure:',
        '  joints:',
        '    upperArmL: { extend: 30, adduct: 10, internalRotation: 20 }',
      ].join('\n'),
      'x.pose.yaml',
    );
    expect(pose.figure.joints.upperArmL).toEqual({ extend: 30, adduct: 10, internalRotation: 20 });
  });

  test('rejects contradictions: both directions of one axis', () => {
    expect(() =>
      parsePose(
        'asanakit: 3\nkind: pose\nid: x\nname: X\nfigure:\n  joints:\n    upperArmL: { flex: 30, extend: 10 }\n',
        'x.pose.yaml',
      ),
    ).toThrow(/flex.*extend/);
  });

  test('parses a camera preset and camera angles', () => {
    const preset = parsePose('asanakit: 3\nkind: pose\nid: x\nname: X\ncamera: side\n', 'x.pose.yaml');
    expect(preset.camera).toBe('side');
    const angles = parsePose(
      'asanakit: 3\nkind: pose\nid: x\nname: X\ncamera: { azimuth: 30, elevation: 15 }\n',
      'x.pose.yaml',
    );
    expect(angles.camera).toEqual({ azimuth: 30, elevation: 15, roll: 0 });
  });

  test('parses JSON as well as YAML', () => {
    const pose = parsePose(JSON.stringify({ asanakit: 3, kind: 'pose', id: 'x', name: 'X', family: 'seated' }), 'x.pose.json');
    expect(pose.family).toBe('seated');
  });

  test('reports the offending field when validation fails', () => {
    expect(() => parsePose('asanakit: 3\nkind: pose\nid: x\nname: X\nbreath: knitting\n', 'x.pose.yaml')).toThrow(
      /breath/,
    );
  });

  test('rejects an unknown joint name with a helpful message', () => {
    const src = 'asanakit: 3\nkind: pose\nid: x\nname: X\nfigure:\n  joints:\n    kneecapL: 20\n';
    expect(() => parsePose(src, 'x.pose.yaml')).toThrow(/kneecapL/);
  });

  test('names the file in the error message', () => {
    expect(() => parsePose('asanakit: 3\nkind: pose\n', 'broken.pose.yaml')).toThrow(/broken\.pose\.yaml/);
  });
});

describe('resolveFigure', () => {
  test('produces a kinematic pose the solver understands', () => {
    const pose = parsePose(MINIMAL, 'tadasana.pose.yaml');
    const kin = resolveFigure(pose.figure);
    expect(kin.grounded).toBe(true);
    expect(kin.joints.upperArmL).toBe(5);
    expect(kin.root.position).toEqual([0, 0, 0]);
  });

  test('mirror swaps left and right joint values', () => {
    const pose = parsePose(
      'asanakit: 3\nkind: pose\nid: x\nname: X\nfigure:\n  mirror: true\n  joints:\n    thighL: 40\n    thighR: 10\n',
      'x.pose.yaml',
    );
    const kin = resolveFigure(pose.figure);
    expect(kin.joints.thighL).toBe(10);
    expect(kin.joints.thighR).toBe(40);
  });

  test('mirror leaves centre joints untouched', () => {
    const pose = parsePose(
      'asanakit: 3\nkind: pose\nid: x\nname: X\nfigure:\n  mirror: true\n  joints:\n    spine: 25\n',
      'x.pose.yaml',
    );
    expect(resolveFigure(pose.figure).joints.spine).toBe(25);
  });

  test('mirror reflects absolute world directions across the sagittal plane', () => {
    const pose = parsePose(
      [
        'asanakit: 3',
        'kind: pose',
        'id: x',
        'name: X',
        'figure:',
        '  mirror: true',
        '  root: { yaw: 30 }',
        '  world:',
        '    thighL: { azimuth: 60, elevation: -45, twist: 10 }',
      ].join('\n'),
      'x.pose.yaml',
    );
    const kin = resolveFigure(pose.figure);
    expect(kin.world.thighR).toEqual({ azimuth: -60, elevation: -45, twist: -10 });
    expect(kin.world.thighL).toBeUndefined();
    expect(kin.root.yaw).toBe(-30);
  });
});

describe('completePose and completeSheet', () => {
  test('fill in the defaults a document leaves out, like parsing its text', () => {
    expect(completePose(parseAuthoredPose(MINIMAL))).toEqual(parsePose(MINIMAL));
    expect(completeSheet({ asanakit: 3, kind: 'sheet', id: 's', name: 'S' }).columns).toBe(4);
  });

  test('list everything that is wrong, under the id of the document', () => {
    const broken = { asanakit: 3, kind: 'pose', id: 'crow', name: '', difficulty: 9 } as const;
    const attempt = (): unknown => completePose(broken);
    expect(attempt).toThrow(FormatError);
    expect(attempt).toThrow(/^crow: 2 problem\(s\)\n {2}- name: .*\n {2}- difficulty: /);
  });
});

describe('jsonSchema', () => {
  test('emits a JSON Schema that documents the pose format', () => {
    const schema = jsonSchema('pose');
    expect(schema.$schema).toContain('json-schema.org');
    const text = JSON.stringify(schema);
    expect(text).toContain('family');
    expect(text).toContain('thighL');
    expect(text).toContain('abduct');
    expect(text).toContain('azimuth');
  });

  test('says which kind of document it describes', () => {
    expect([jsonSchema('pose').title, jsonSchema('sequence').title]).toEqual(['asanakit pose', 'asanakit sequence']);
  });
});

describe('props', () => {
  test('a prop type the format does not have is rejected, and the error names the place, the type and the allowed types', () => {
    const text = `${MINIMAL}props:\n  - type: mat\n  - type: trampoline\n`;
    expect(() => parsePose(text, 'old.pose.yaml')).toThrow(
      'old.pose.yaml: 1 problem(s)\n  - props.1.type (line 11): there is no "trampoline" here; allowed: ground, mat, block, strap, wall',
    );
  });

  test('a prop without a type is told which types there are', () => {
    expect(() => parsePose(`${MINIMAL}props:\n  - width: 1\n`, 'old.pose.yaml')).toThrow(
      'props.0.type (line 10): this is missing; it must be one of these words: ground, mat, block, strap, wall',
    );
  });
});
