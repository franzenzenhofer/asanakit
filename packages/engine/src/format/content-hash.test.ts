import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { canonicalPose, canonicalSheet } from './canonical.js';
import { contentHash } from './content-hash.js';
import { completePose, completeSheet, parseAuthoredPose, parseAuthoredSheet } from './parse.js';
import { poseSchema, type EmbeddedPoseInput, type PoseSpecInput } from './schema.js';
import { bare, defOf } from './schema-walk.js';
import { sheetSchema, type SheetSpecInput } from './sheet.js';

const START = 'asanakit: 3, kind: pose, id: tree, name: Tree';
const poseOf = (more = ''): PoseSpecInput => parseAuthoredPose(`{ ${START}, ${more} }`);
const kneeAt = (value: string): PoseSpecInput => poseOf(`figure: { joints: { shinL: ${value} } }`);
const hashes = async (poses: readonly PoseSpecInput[]): Promise<number> => new Set(await Promise.all(poses.map(contentHash))).size;

/** The document with the keys of every map turned around. */
const reversed = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(reversed);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).reverse().map(([key, inner]) => [key, reversed(inner)]));
};

const RICH = poseOf(`sanskrit: Vṛkṣāsana, tags: [a, b], camera: side, muscles: { engaged: [quadriceps] },
  figure: { root: { yaw: 10, pitch: 5 }, joints: { shinL: { flex: 60, twist: 5 }, spine: 3 }, aim: { head: { elevation: 80 } } },
  props: [{ type: mat, yaw: 90 }, { type: ground }], annotations: [{ type: point, at: chest }]`);

describe('contentHash of a pose', () => {
  it('is sha256: and 64 hexadecimal digits', async () => {
    expect(await contentHash(RICH)).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('stays when keys change places and when defaults are written out', async () => {
    expect(await hashes([RICH, reversed(RICH) as PoseSpecInput, completePose(RICH)])).toBe(1);
  });

  it('is one for every spelling of a joint, and another one for one angle', async () => {
    expect(await hashes([kneeAt('60'), kneeAt('{ flex: 60 }'), kneeAt('{ extend: -60 }')])).toBe(1);
    expect(await hashes([kneeAt('60'), kneeAt('61'), kneeAt('60.00001'), kneeAt('-60')])).toBe(4);
    expect(await hashes([kneeAt('{ adduct: 5, internalRotation: 7 }'), kneeAt('{ flex: 0, abduct: -5, twist: -7 }')])).toBe(1);
  });

  it('knows no difference between a joint at rest and none', async () => {
    expect(await hashes([poseOf(), kneeAt('0.000000001'), kneeAt('{ extend: 0 }'), kneeAt('{}'), poseOf('figure: { joints: {} }')])).toBe(1);
  });

  it('knows a level bone from one that is not aimed', async () => {
    const aimed = (direction: string): PoseSpecInput => poseOf(`figure: { aim: { handL: ${direction} } }`);
    expect(await hashes([aimed('{ elevation: 0 }'), aimed('{ azimuth: 0, elevation: -0.0000001, twist: 0 }')])).toBe(1);
    expect(await hashes([aimed('{ elevation: 0 }'), poseOf()])).toBe(2);
  });

  it('does not see how an accent was typed', async () => {
    const named = (sanskrit: string): PoseSpecInput => poseOf(`sanskrit: ${sanskrit}`);
    expect(await hashes([named('Vṛkṣāsana'.normalize('NFC')), named('Vṛkṣāsana'.normalize('NFD'))])).toBe(1);
    expect(await hashes([named('Vṛkṣāsana'), named('Vrksasana')])).toBe(2);
  });

  it('is about content: no x- key and no history count, but the id, the name and the order of a list do', async () => {
    const extended = poseOf('x-a: 1.23456789, tags: [a, b], figure: { x-b: null, joints: { x-c: 2 }, aim: { x-d: 3 } }');
    const history = { updated: '2026-12-25', by: 'Ada', review: { status: 'draft' as const }, derivedFrom: [{ id: 'oak', name: 'Oak', hash: await contentHash(poseOf()) }] };
    const plain = poseOf('tags: [a, b]');
    expect(await hashes([plain, extended, { ...plain, ...history }])).toBe(1);
    expect(await hashes([plain, poseOf('tags: [b, a]'), { ...plain, id: 'oak' }, { ...plain, name: 'Oak' }])).toBe(4);
  });

  it('exists only for what the format can say', async () => {
    await expect(contentHash({ ...poseOf(), figure: { root: { yaw: NaN } } })).rejects.toThrow('figure.root.yaw: cannot write NaN');
    const unknown = { ...poseOf(), typo: 1 };
    await expect(contentHash(unknown)).rejects.toThrow('typo');
  });
});

const TREE = poseOf('shows: right, figure: { joints: { shinL: 60 } }');
const OAK: PoseSpecInput = { ...TREE, id: 'oak', name: 'Oak' };
const embedded = ({ asanakit: _version, kind: _kind, ...rest }: PoseSpecInput): EmbeddedPoseInput => rest;
const sheetWith = (poses: SheetSpecInput['poses'], more = ''): SheetSpecInput => ({
  ...parseAuthoredSheet(`{ asanakit: 3, kind: sheet, id: s, name: S, ${more}
    sections: [{ name: A, steps: [{ pose: tree, side: both }, { pose: oak }] }], poses: [{ id: tree }, { id: oak }] }`),
  poses,
});

describe('contentHash of a sheet', () => {
  it('is one however its poses are packed', async () => {
    const pinOf = async (pose: PoseSpecInput) => ({ id: pose.id, hash: await contentHash(pose) });
    const packings = await Promise.all([
      sheetWith([TREE, OAK]), sheetWith([embedded(OAK), embedded(TREE)]), sheetWith([await pinOf(TREE), await pinOf(OAK)]),
      sheetWith([await pinOf(OAK), completePose(TREE)]), sheetWith([TREE, OAK, { id: 'nobody', name: 'Not used' }]),
    ].map(contentHash));
    expect(new Set(packings).size).toBe(1);
  });

  it('changes with a pose it carries, and not with a default that is written out', async () => {
    const sheet = sheetWith([TREE, OAK]);
    const other = sheetWith([TREE, { ...OAK, figure: { joints: { shinL: 61 } } }]);
    expect(await contentHash(other)).not.toBe(await contentHash(sheet));
    expect(await contentHash(completeSheet(sheet))).toBe(await contentHash(sheet));
    expect(await contentHash(sheetWith([TREE, OAK], 'startSide: right, x-a: 1,'))).toBe(await contentHash(sheet));
    expect(await contentHash(sheetWith([TREE, OAK], 'startSide: left,'))).not.toBe(await contentHash(sheet));
  });

  it('does not exist while a pose is missing, because nobody can say what the sheet shows', async () => {
    await expect(contentHash(sheetWith([TREE]))).rejects.toThrow('the sheet "s" has no pose "oak" in its list');
  });

  it('does not exist while an entry hangs on another document', async () => {
    const which = 'the sheet "s" does not say which exact "oak" it means';
    await expect(contentHash(sheetWith([TREE, { id: 'oak' }]))).rejects.toThrow(which);
    const variation = { id: 'oak', name: 'Oak', extends: { id: 'tree', hash: await contentHash(TREE) } };
    await expect(contentHash(sheetWith([TREE, variation]))).rejects.toThrow(which);
    // An entry that no step names says nothing about the sheet.
    await expect(contentHash(sheetWith([TREE, OAK, { id: 'nobody' }]))).resolves.toBe(await contentHash(sheetWith([TREE, OAK])));
  });
});

/*
 * A document made from the schema alone, so a field that comes later is in it without a change here: every map there
 * is, every kind of entry in every list, and in the full one every default written out.
 */
type Fill = 'defaults' | 'nothing';

const EXAMPLES: Readonly<Record<string, unknown>> = { string: 'a', number: 1, boolean: true };

const examplesOf = (schema: z.core.$ZodType, fill: Fill): unknown[] => {
  const def = defOf(schema);
  switch (def.type) {
    case 'object': return [Object.fromEntries(Object.entries(def.shape).flatMap(([key, field]) => fieldOf(key, field, fill)))];
    case 'union': return def.options.flatMap((option) => examplesOf(option, fill));
    case 'array': return [examplesOf(def.element, fill)];
    case 'tuple': return [def.items.map((item) => examplesOf(item, fill)[0])];
    case 'enum': return [Object.values(def.entries)[0]];
    case 'literal': return [def.values[0]];
    default: return [EXAMPLES[def.type]];
  }
};

const holdsMaps = (schema: z.core.$ZodType): boolean => {
  const def = defOf(bare(schema));
  if (def.type === 'array') return holdsMaps(def.element);
  return def.type === 'object' || (def.type === 'union' && def.options.some(holdsMaps));
};

/** The last example of a choice is its map. */
const fieldOf = (key: string, field: z.core.$ZodType, fill: Fill): [string, unknown][] => {
  const def = defOf(field);
  if (holdsMaps(field) || field._zod.optin === undefined) return [[key, examplesOf(bare(field), fill).at(-1)]];
  return def.type === 'default' && fill === 'defaults' ? [[key, def.defaultValue]] : [];
};

const documentOf = (schema: z.core.$ZodType, fill: Fill): unknown => examplesOf(schema, fill)[0];
const countLeaves = (value: unknown): number =>
  typeof value !== 'object' || value === null ? 1 : Object.values(value).reduce<number>((sum, item) => sum + countLeaves(item), 0);

describe('defaults come from the schemas', () => {
  it.each([
    ['pose', poseSchema, (document: unknown) => canonicalPose(document as PoseSpecInput)],
    ['sheet', sheetSchema, (document: unknown) => canonicalSheet(document as SheetSpecInput, [])],
  ])('no default a %s has or will have shows in its canonical form', (_kind, schema, canonical) => {
    const [full, short] = [documentOf(schema, 'defaults'), documentOf(schema, 'nothing')];
    expect(countLeaves(full)).toBeGreaterThan(countLeaves(short) + 5);
    expect(canonical(full)).toBe(canonical(short));
  });
});
