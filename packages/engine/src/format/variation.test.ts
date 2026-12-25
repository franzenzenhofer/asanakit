import { describe, expect, it } from 'vitest';
import {
  completeEmbeddedPose, completePose, contentHash, FormatError, isVariation, jsonSchema, mirrorPose, parseAnyPose, parseAuthoredPose,
  parseDocument, parsePose, parseSheet, serializePose, type PoseSpecInput, type Problem,
} from './index.js';

const HASH = `sha256:${'0123456789abcdef'.repeat(4)}`;
const START = 'asanakit: 3\nkind: pose\nid: tree-low\nname: Low Tree\n';
const EXTENDS = `extends:\n  id: tree\n  hash: ${HASH}\n`;

const problemsOf = (read: () => unknown): readonly Problem[] => {
  try {
    read();
  } catch (error) {
    if (error instanceof FormatError) return error.problems;
    throw error;
  }
  return [];
};

/** Every sort of change, and defaults that are written because the base may have something else. */
const FULL = `${START}${EXTENDS}difficulty: null
tags: []
drishti: null
cues:
  - Lower the foot
figure:
  grounded: true
  root:
    yaw: 0
    roll: null
  joints:
    spine: null
    shinL: { flex: 40 }
    x-note: null
  aim:
    neck: {}
    head: null
props: null
muscles:
  engaged: []
  stretched: null
camera: front
updated: 2026-12-25
x-app: null
`;

describe('reading a variation', () => {
  it('keeps what is written and fills nothing in', () => {
    expect(parseAnyPose(`${START}${EXTENDS}`)).toEqual({ asanakit: 3, kind: 'pose', id: 'tree-low', name: 'Low Tree', extends: { id: 'tree', hash: HASH } });
  });

  it('loses nothing when it is written and read again', () => {
    const variation = parseAnyPose(FULL);
    const text = serializePose(variation);
    expect(parseAnyPose(text)).toEqual(variation);
    expect(serializePose(parseAnyPose(text))).toBe(text);
    expect(variation).toMatchObject({
      difficulty: null, tags: [], camera: 'front', 'x-app': null, props: null, muscles: { engaged: [], stretched: null },
      figure: { grounded: true, root: { yaw: 0, roll: null }, joints: { spine: null, 'x-note': null }, aim: { neck: {}, head: null } },
    });
    expect(text).toBe(FULL);
  });

  it('is what parseDocument does with a pose that has a base', () => {
    expect(parseDocument(FULL, 'a.yaml')).toEqual(parseAnyPose(FULL));
    expect([FULL, START].map((text) => isVariation(parseAnyPose(text)))).toEqual([true, false]);
  });
});

describe('a wrong value in a variation', () => {
  it.each([
    'difficulty: 9', 'breath: exhail', 'tags: [1]', 'camera: { azimuth: 999 }', 'camera: { azimuth: null }', 'props: [null]', 'props: [{ type: boat }]',
    'figure: { root: { scale: 0 } }', 'figure: { root: { position: [1] } }', 'figure: { joints: { shinL: { flex: null } } }',
    'figure: { joints: { knee: 1 } }', 'figure: { joints: { shinL: { flex: 1, extend: 1 } } }', 'figure: { joints: { neck: 1 }, aim: { neck: {} } }',
    'figure: { aim: { neck: { elevation: 90, azimuth: 5 } } }', 'muscles: { engaged: [arm] }', 'review: { status: reviewed }', 'counterposes: [A B]',
  ])('%s is told as in a whole pose', (line) => {
    const inPose = problemsOf(() => parsePose(`${START}${line}\n`));
    // The base is on the line below, so that the lines of the problems are the same.
    const inVariation = problemsOf(() => parseAnyPose(`${START}${line}\nextends: { id: tree }\n`));
    expect(inPose.length).toBeGreaterThan(0);
    expect(inVariation).toEqual(inPose);
  });

  it('is null for one of the four fields every pose has', () => {
    const text = 'asanakit: 3\nkind: pose\nid: null\nname: null\nextends: { id: tree }\n';
    expect(problemsOf(() => parseAnyPose(text))).toMatchObject([{ code: 'wrong-type', path: ['id'], line: 3 }, { code: 'wrong-type', path: ['name'], line: 4 }]);
  });

  it('is a base that is none', () => {
    const wrong = ['null', 'tree', '{}', '{ id: Tree }', '{ id: tree, hash: sha256:12 }', '{ id: tree, hash: 12 }', '{ id: tree, name: Tree }'];
    expect(wrong.map((base) => problemsOf(() => parseAnyPose(`${START}extends: ${base}\n`)).map(({ code, path }) => `${code} ${path.join('.')}`))).toEqual([
      ['wrong-type extends'], ['wrong-type extends'], ['missing extends.id'], ['not-an-id extends.id'], ['not-a-hash extends.hash'],
      ['wrong-type extends.hash'], ['unknown-key extends.name'],
    ]);
  });
});

it('a pose without a base has nothing that null could take away', () => {
  const problems = problemsOf(() => parseAnyPose(`${START}difficulty: null\nfigure:\n  joints:\n    spine: null\n`));
  expect(problems).toMatchObject([{ code: 'wrong-type', path: ['difficulty'], line: 5 }, { code: 'wrong-type', path: ['figure', 'joints', 'spine'], line: 8 }]);
});

describe('where only a whole pose makes sense, a variation is refused', () => {
  const variation = parseAnyPose(FULL) as PoseSpecInput;

  it('by the readers of whole poses, on the line of its base', () => {
    for (const parse of [parsePose, parseAuthoredPose]) {
      expect(problemsOf(() => parse(FULL))).toMatchObject([{ code: 'base-needed', path: ['extends'], line: 5 }]);
    }
  });

  it('in a sheet, and by the functions that fill in defaults', () => {
    const sheet = 'asanakit: 3\nkind: sheet\nid: s\nname: S\nposes:\n  - { id: a, name: A, extends: { id: tree } }\n';
    expect(problemsOf(() => parseSheet(sheet))).toMatchObject([{ code: 'base-needed', path: ['poses', 0, 'extends'], line: 6 }]);
    for (const complete of [completePose, completeEmbeddedPose]) {
      expect(problemsOf(() => complete(variation)).map(({ code }) => code)).toContain('base-needed');
    }
  });

  it('by mirroring and by hashing, which would do half of it in silence', async () => {
    expect(() => mirrorPose(variation)).toThrow('the pose "tree-low" is a variation, and mirroring needs a whole pose');
    await expect(contentHash(variation)).rejects.toThrow('the pose "tree-low" is a variation, and a hash needs a whole pose');
  });
});

it('no field of a variation has a default in the JSON Schema: it would override the base', () => {
  const { anyOf: [, variation] } = jsonSchema('pose') as { anyOf: [object, { properties: Record<string, object>; required: string[] }] };
  const { figure, muscles, ...others } = variation.properties as Record<string, { anyOf?: { properties?: Record<string, object> }[] }>;
  const maps = [others, figure?.anyOf?.[0]?.properties ?? {}, muscles?.anyOf?.[0]?.properties ?? {}];
  expect(maps.flatMap((fields) => Object.entries(fields)).filter(([, field]) => 'default' in field)).toEqual([]);
  expect(variation.required).toEqual(['asanakit', 'kind', 'id', 'name', 'extends']);
});
