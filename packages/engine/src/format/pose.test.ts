import { describe, expect, test } from 'vitest';
import { completePose, completeSheet, DOCUMENT_KINDS, FormatError, jsonSchema, parseAuthoredPose, parsePose, resolveFigure, type PoseSpec } from './index.js';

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

describe('a bone in aim', () => {
  const aimed = (direction: string): string => `asanakit: 3\nkind: pose\nid: x\nname: X\nfigure:\n  aim:\n    handL: ${direction}\n`;

  // Without a word about its height it could be a slip as well as a level bone, and a reader could not tell it from a bone that is left out.
  test.each(['{}', '{ azimuth: 90 }', '{ twist: 10 }'])('%s does not say how far it rises, and that is an error', (direction) => {
    expect(() => parsePose(aimed(direction), 'x.pose.yaml')).toThrow(
      'x.pose.yaml: 1 problem(s)\n  - figure.aim.handL.elevation (line 7): this is missing; it must be a number from -90 to 90',
    );
  });

  test('points straight ahead without an azimuth', () => {
    expect(parsePose(aimed('{ elevation: 0 }')).figure.aim.handL).toEqual({ azimuth: 0, elevation: 0, twist: 0 });
  });
});

describe('what is no part of a pose', () => {
  const problemsOf = (extra: string): unknown => {
    try {
      parsePose(`${MINIMAL}${extra}\n`, 'x.pose.yaml');
    } catch (error) {
      if (error instanceof FormatError) return error.problems.map(({ code, path }) => [code, path.join('.')]);
      throw error;
    }
    return [];
  };

  test('physics: how a figure is solved is an option of a program', () => {
    expect(problemsOf('physics: settle')).toEqual([['unknown-key', 'physics']]);
    expect(problemsOf('physics: none')).toEqual([['unknown-key', 'physics']]);
  });

  test.each([
    ['block', 'props: [{ type: block, at: [0, 0] }]', ['props.0.at']],
    ['strap', 'props: [{ type: strap, from: [0, 0], to: [1, 2] }]', ['props.0.from', 'props.0.to']],
    ['line', 'annotations: [{ type: line, from: [0, 0], to: [1, 2] }]', ['annotations.0.from', 'annotations.0.to']],
    ['arrow', 'annotations: [{ type: arrow, from: [0, 0], to: [1, 2] }]', ['annotations.0.from', 'annotations.0.to']],
    ['plumb line', 'annotations: [{ type: plumb, at: [0, 0] }]', ['annotations.0.at']],
    ['label', 'annotations: [{ type: label, at: [0, 0], text: T }]', ['annotations.0.at']],
    ['point', 'annotations: [{ type: point, at: [0, 0] }]', ['annotations.0.at']],
  ])('%s: held by numbers and not by a landmark', (_what, extra, paths) => {
    expect(problemsOf(extra)).toEqual(paths.map((path) => ['wrong-type', path]));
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
});

describe('completePose and completeSheet', () => {
  test('fill in the defaults a document leaves out, like parsing its text', () => {
    expect(completePose(parseAuthoredPose(MINIMAL))).toEqual(parsePose(MINIMAL));
    expect(completeSheet({ asanakit: 3, kind: 'sheet', id: 's', name: 'S' }).print.columns).toBe(4);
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
    expect(schema['$schema']).toContain('json-schema.org');
    const text = JSON.stringify(schema);
    expect(text).toContain('family');
    expect(text).toContain('thighL');
    expect(text).toContain('abduct');
    expect(text).toContain('azimuth');
  });

  test('says which kind of document it describes', () => {
    expect(DOCUMENT_KINDS.map((kind) => jsonSchema(kind)['title'])).toEqual(['asanakit pose', 'asanakit sheet', 'asanakit collection', 'asanakit backup']);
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

describe('how large a figure can be and how far away', () => {
  const root = (text: string) => (): PoseSpec => parsePose(`{ asanakit: 3, kind: pose, id: p, name: P, figure: { root: { ${text} } } }`);

  test.each(['scale: 10', 'scale: 0.0001', 'position: [100, -100, 100]', 'position: [-100, 100, -100]'])('%s is within the limits', (text) => {
    expect(root(text)).not.toThrow();
  });

  test.each([
    ['scale: 10.01', 'figure.root.scale (line 1): this must be a number from 0.0001 to 10, not 10.01'],
    ['scale: 1e160', 'figure.root.scale (line 1): this must be a number from 0.0001 to 10'],
    ['position: [100.01, 0, 0]', 'figure.root.position.0 (line 1): this must be a number from -100 to 100, not 100.01'],
    ['position: [0, 1e16, 0]', 'figure.root.position.1 (line 1): this must be a number from -100 to 100'],
    ['position: [0, 0, -100.01]', 'figure.root.position.2 (line 1): this must be a number from -100 to 100, not -100.01'],
  ])('%s is refused', (text, message) => {
    expect(root(text)).toThrow(message);
  });
});

describe('how large a prop and an annotation can be, how far away and how far turned', () => {
  const read = (text: string) => (): PoseSpec => parsePose(`{ asanakit: 3, kind: pose, id: p, name: P, ${text} }`);

  test.each([
    ['props: [{ type: mat, width: 14.01 }]', 'props.0.width (line 1): this must be a number from 0.0001 to 14, not 14.01'],
    ['props: [{ type: mat, at: [0, 1e40] }]', 'props.0.at.1 (line 1): this must be a number from -100 to 100'],
    ['props: [{ type: ground, y: -100.01 }]', 'props.0.y (line 1): this must be a number from -100 to 100, not -100.01'],
    ['props: [{ type: chair, y: 101 }]', 'props.0.y (line 1): this must be a number from 0 to 100, not 101'],
    ['props: [{ type: block, at: chest, rotation: 361 }]', 'props.0.rotation (line 1): this must be a number from -360 to 360, not 361'],
    ['props: [{ type: strap, from: chest, to: toeL, sag: -15 }]', 'props.0.sag (line 1): this must be a number from -14 to 14, not -15'],
    ['annotations: [{ type: line, from: chest, to: toeL, extend: 1e6 }]', 'annotations.0.extend (line 1): this must be a number from 0 to 14'],
    ['annotations: [{ type: label, at: chest, text: A, offset: [15, 0] }]', 'annotations.0.offset.0 (line 1): this must be a number from -14 to 14, not 15'],
    ['figure: { root: { yaw: 400 } }', 'figure.root.yaw (line 1): this must be a number from -360 to 360, not 400'],
  ])('%s is refused', (text, message) => {
    expect(read(text)).toThrow(message);
  });
});
