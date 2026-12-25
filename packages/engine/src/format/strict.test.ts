import { describe, expect, it, test } from 'vitest';
import { z } from 'zod';
import {
  completePose, FormatError, jsonSchema, parseAuthoredPose, parseAuthoredSheet, parsePose, parseSequence, parseSheet, poseSchema,
  sequenceSchema, serializePose, serializeSequence, serializeSheet, sheetSchema, type PoseSpecInput,
} from './index.js';
import { isExtension } from './extensions.js';

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const problemsOf = (read: () => unknown): readonly string[] => {
  try {
    read();
    return [];
  } catch (error) {
    if (error instanceof FormatError) return error.problems.map(({ message }) => message);
    throw error;
  }
};

const LEAVES: ReadonlySet<string> = new Set(['string', 'number', 'boolean', 'enum', 'literal']);

interface MapSchema {
  readonly path: string;
  readonly schema: z.ZodType;
}

/** Every schema of a map inside a schema. A type this walk does not know stops it, so that nothing is skipped. */
const mapsIn = (schema: z.core.$ZodType, path: string): MapSchema[] => {
  const { def } = (schema as z.core.$ZodTypes)._zod;
  switch (def.type) {
    case 'object': return [
      { path, schema: schema as z.ZodType },
      ...Object.entries(def.shape).flatMap(([key, field]) => mapsIn(field, `${path}.${key}`)),
    ];
    case 'array': return mapsIn(def.element, `${path}.*`);
    case 'tuple': return def.items.flatMap((item, index) => mapsIn(item, `${path}.${index}`));
    case 'union': return def.options.flatMap((option, index) => mapsIn(option, `${path}|${index}`));
    case 'optional':
    case 'default':
    case 'prefault': return mapsIn(def.innerType, path);
    default:
      if (LEAVES.has(def.type)) return [];
      throw new Error(`${path}: this test does not know a schema of type "${def.type}"`);
  }
};

const refuses = (schema: z.ZodType, key: string): boolean =>
  schema.safeParse({ [key]: 1 }).error?.issues.some((issue) => issue.path[0] === key) ?? false;

const laxMaps = (schema: z.ZodType, name: string): string[] => mapsIn(schema, name)
  .filter((map) => !refuses(map.schema, 'typo') || refuses(map.schema, 'x-typo')).map(({ path }) => path);

describe('every map of the format', () => {
  test.each([['pose', poseSchema], ['sequence', sequenceSchema], ['sheet', sheetSchema]] as const)(
    'of a %s refuses an unknown key and lets an x- key pass', (name, schema) => {
      expect(mapsIn(schema, name).length).toBeGreaterThan(2);
      expect(laxMaps(schema, name)).toEqual([]);
    });

  it('is found by this test, also when somebody forgets to make it strict', () => {
    const forgotten = z.object({ list: z.array(z.object({ a: z.string().optional() })).default([]) });
    expect(laxMaps(forgotten, 'new')).toEqual(['new', 'new.list.*']);
    expect(() => laxMaps(z.record(z.string(), z.number()), 'new')).toThrow('new: this test does not know');
  });
});

const BARE = 'asanakit: 3\nkind: pose\nid: p\nname: P\n';

describe('a misspelled key', () => {
  it.each([
    ['figure: { joints: { upperArmL: { abducton: 90 } } }', 'figure.joints.upperArmL.abducton', 'abduct'],
    ['conact: [toeL]', 'conact', 'contact'],
    ['drishit: nasagra', 'drishit', 'drishti'],
    ['figure: { joint: { shinL: 90 } }', 'figure.joint', 'joints'],
    ['figure: { root: { pich: 90 } }', 'figure.root.pich', 'pitch'],
  ])('%s is an error with its path', (line, path, meant) => {
    const [problem, ...others] = problemsOf(() => parsePose(`${BARE}${line}\n`));
    expect(problem).toContain(`${path} (line 5): the format has no such key; did you mean "${meant}"?`);
    expect(others).toEqual([]);
  });

  it('is reported beside everything else that is wrong, each on its own line', () => {
    const text = `${BARE}breath: knitting\nconact: []\ndrishit: x\nfigure: { joints: { kneecapL: null }, aim: { tail: null } }\n`;
    const problems = problemsOf(() => parsePose(text));
    expect(problems).toHaveLength(5);
    for (const path of ['breath', 'conact', 'drishit', 'figure.joints.kneecapL', 'figure.aim.tail']) {
      expect(problems.filter((problem) => problem.startsWith(`${path} (line `)), path).toHaveLength(1);
    }
  });
});

it('a misspelled key is an error of the compiler, too', () => {
  const pose: PoseSpecInput = { asanakit: 3, kind: 'pose', id: 'p', name: 'P' };
  // @ts-expect-error the pose has no such key
  const misspelled: PoseSpecInput = { ...pose, drishit: 'nasagra' };
  // @ts-expect-error the joint has no such key
  const deeper: PoseSpecInput = { ...pose, figure: { joints: { shinL: { flexx: 90 } } } };
  for (const wrong of [misspelled, deeper]) expect(() => serializePose(wrong)).toThrow('the format has no such key');
});

/** Every kind of map a pose can hold, with the keys in the order they are written in. */
const POSE = {
  asanakit: 3,
  kind: 'pose',
  id: 'p',
  name: 'P',
  figure: {
    root: { pitch: 10 },
    joints: { spine: { flex: 10 } },
    aim: { shinL: { azimuth: 90 } },
  },
  props: [
    { type: 'ground', width: 2 }, { type: 'mat', yaw: 90 }, { type: 'block', at: 'toeL' },
    { type: 'strap', from: 'toeL', to: 'toeR' }, { type: 'wall', x: 1 },
    { type: 'bolster', yaw: 90 }, { type: 'chair', yaw: 90 }, { type: 'blanket', yaw: 90 },
  ],
  annotations: [
    { type: 'angle', at: 'kneeL', from: 'hipJointL', to: 'ankleL' }, { type: 'line', from: 'toeL', to: 'toeR' },
    { type: 'plumb', at: 'headTop' }, { type: 'arrow', from: 'chest', to: 'headTop' },
    { type: 'label', at: 'waist', text: 'Waist' }, { type: 'point', at: 'chest' },
  ],
  muscles: { engaged: ['quadriceps'] },
  camera: { azimuth: 30 },
};
const SECTIONS = [{ name: 'A', steps: [{ pose: 'p', count: 5 }] }];
const SEQUENCE = { asanakit: 3, kind: 'sequence', id: 's', name: 'S', sections: SECTIONS };
const SHEET = { asanakit: 3, kind: 'sheet', id: 's', name: 'S', show: { cues: true }, sections: SECTIONS, poses: [POSE] };

/** What other programs may keep in a file. */
const FOREIGN = {
  exact: 0.123456789, tiny: 1e-9, huge: 1e300, none: null, 'any key: at all': [1, [null, { flex: -0.00000001 }], []],
  steps: [{ joints: { '<<': 'yes', 'two\nlines': '' } }], typo: {}, on: true,
};

const addedTo = (map: Fields, added: Fields): Fields => ({ ...map, ...added });

/** The document once for every map in it, with one more entry in that map. */
const withEntry = (value: unknown, added: Fields, path = ''): { readonly path: string; readonly document: unknown }[] => {
  if (typeof value !== 'object' || value === null) return [];
  const inner = Object.entries(value).flatMap(([key, item]) =>
    withEntry(item, added, `${path}${key}.`).map(({ path: at, document }) => ({
      path: at,
      document: Array.isArray(value) ? value.with(Number(key), document) : { ...value, [key]: document },
    })));
  return isFields(value) ? [{ path, document: addedTo(value, added) }, ...inner] : inner;
};

/** The document with the entry in every map of it at once. */
const withEntryEverywhere = (value: unknown, added: Fields): unknown => {
  if (Array.isArray(value)) return value.map((item) => withEntryEverywhere(item, added));
  if (!isFields(value)) return value;
  return addedTo(Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withEntryEverywhere(item, added)])), added);
};

const KINDS = [
  { kind: 'pose', document: POSE, maps: 23, parse: parsePose, write: (text: string) => serializePose(parsePose(text)) },
  { kind: 'sequence', document: SEQUENCE, maps: 3, parse: parseSequence, write: (text: string) => serializeSequence(parseSequence(text)) },
  { kind: 'sheet', document: SHEET, maps: 27, parse: parseSheet, write: (text: string) => serializeSheet(parseSheet(text)) },
];

describe.each(KINDS)('a $kind', ({ document, maps, parse, write }) => {
  it('refuses an unknown key in every map and says where', () => {
    const wrong = withEntry(document, { typo: 1 });
    expect(wrong).toHaveLength(maps);
    for (const { path, document: broken } of wrong) {
      const [problem, ...others] = problemsOf(() => parse(JSON.stringify(broken)));
      expect(problem).toContain(`${path}typo (line 1): the format has no such key; allowed: `);
      expect(others).toEqual([]);
    }
  });

  it('keeps an x- key in every map, in its place and with its value', () => {
    const extended = withEntryEverywhere(document, { 'x-app': FOREIGN, 'x-none': null });
    const text = write(JSON.stringify(extended));
    expect(write(text)).toBe(text);
    // Compared as text, because that also compares the order of the keys.
    expect(JSON.stringify(parse(text))).toBe(JSON.stringify(parse(JSON.stringify(extended))));
    expect(text.match(/x-none: null/g)).toHaveLength(maps);
    expect(text.match(/exact: 0\.123456789/g)).toHaveLength(maps);
  });
});

describe('x- keys', () => {
  it('stand after the keys of the format, sorted, whatever order they were given in', () => {
    const text = serializePose({ 'x-b': 1, ...parsePose(BARE), 'x-a': { z: 1, a: 2 } } as ReturnType<typeof parsePose>);
    expect(text).toBe(`${BARE}x-a:\n  z: 1\n  a: 2\nx-b: 1\n`);
  });

  it('are in the authored document, too', () => {
    expect(parseAuthoredPose(`${BARE}figure: { root: { yaw: 0, x-a: 1 } }\n`).figure).toEqual({ root: { 'x-a': 1 } });
    expect(parseAuthoredSheet(`${BARE.replace('pose', 'sheet')}show: { cues: false, x-a: 1 }\n`).show).toEqual({ 'x-a': 1 });
  });

  it('may stand among the bones without being one', () => {
    const pose = parsePose(`${BARE}figure: { joints: { x-spineL: null }, aim: { x-spineL: null } }\n`);
    expect(pose.figure.joints).toEqual({ 'x-spineL': null });
  });

  it('hold finite numbers only, like every value of a document', () => {
    const problem = 'every number must be finite';
    expect(problemsOf(() => parsePose(`${BARE}figure: { x-a: { deep: [.nan] } }\n`))).toEqual([`figure.x-a.deep.0 (line 5): ${problem}`]);
    const made = { ...parsePose(BARE), 'x-a': { deep: [-Infinity] } };
    expect(problemsOf(() => completePose(made))).toEqual([`x-a: ${problem}`]);
    expect(() => serializePose({ ...parsePose(BARE), 'x-a': [undefined] } as ReturnType<typeof parsePose>)).toThrow('x-a: cannot write');
  });

  it('are the only names that start with x-', () => {
    expect(['x-', 'x-a', 'x', 'X-a', 'ax-'].map(isExtension)).toEqual([true, true, false, false, false]);
  });
});

/** Every map of a JSON Schema. */
const objectNodes = (node: unknown): Fields[] => {
  if (Array.isArray(node)) return node.flatMap(objectNodes);
  if (!isFields(node)) return [];
  return [...(node['type'] === 'object' ? [node] : []), ...Object.values(node).flatMap(objectNodes)];
};

it.each(['pose', 'sequence'] as const)('the JSON Schema of a %s says the same about unknown keys', (kind) => {
  const objects = objectNodes(jsonSchema(kind));
  expect(objects.length).toBeGreaterThan(2);
  for (const object of objects) {
    expect(object).toMatchObject({ additionalProperties: false, patternProperties: { '^x-': {} } });
  }
});
