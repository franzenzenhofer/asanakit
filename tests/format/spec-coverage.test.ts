import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  BONE_IDS, blankPose, completePose, DRISHTIS, jsonSchema, PAPERS, RECOMMENDED_FAMILIES, solvePose,
} from '@franzenzenhofer/asanakit-engine';

/*
 * docs/spec/format-v3.md and the schemas describe one format, and there is no list of exceptions: whoever changes a field
 * changes both in the same commit.
 */

interface Node {
  readonly type?: string;
  readonly const?: unknown;
  readonly enum?: readonly unknown[];
  readonly default?: unknown;
  readonly properties?: Readonly<Record<string, Node>>;
  readonly $ref?: string;
  readonly $defs?: Readonly<Record<string, Node>>;
  readonly items?: Node;
  readonly anyOf?: readonly Node[];
  readonly oneOf?: readonly Node[];
}

const ROOT = new URL('../../', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, ROOT), 'utf8');
const SPEC = read('docs/spec/format-v3.md');

/** The schema with every reference replaced by what it points at. */
const withoutRefs = ({ $defs = {}, ...schema }: Node): Node => JSON.parse(JSON.stringify(schema), (_key, value: Node | null) => {
  if (value?.$ref === undefined) return value;
  const target = $defs[value.$ref.replace('#/$defs/', '')];
  if (target === undefined) throw new Error(`The schema points at ${value.$ref}, which it does not have.`);
  return target;
}) as Node;

/** In a map from bone to value the bones are no fields: section 3 of the spec lists them, once for all such maps. */
const isMapOfBones = (properties: Node['properties'] = {}): boolean => Object.keys(properties).join() === BONE_IDS.join();

/**
 * Every field below a node with its path. A list and a bone add nothing to the path, the kind of a prop or annotation
 * its name.
 */
const fieldsOf = (node: Node, path: string): [string, Node][] => {
  const [bones, fields] = isMapOfBones(node.properties) ? [Object.values(node.properties ?? {}), {}] : [[], node.properties ?? {}];
  const own = Object.entries(fields).flatMap(([key, field]): [string, Node][] => {
    const at = `${path}.${key}`;
    return [[at, field], ...fieldsOf(field, at)];
  });
  const members = [...bones, ...(node.items === undefined ? [] : [node.items])];
  const choices = [...(node.anyOf ?? []), ...(node.oneOf ?? [])];
  return [
    ...own,
    ...members.flatMap((member) => fieldsOf(member, path)),
    ...choices.flatMap((choice) => {
      const kind = choice.properties?.['type']?.const;
      return fieldsOf(choice, typeof kind === 'string' ? `${path}.${kind}` : path);
    }),
  ];
};

/**
 * A pose is whole or a variation, which has the same fields without their defaults: turned around, because of two entries
 * with one path the last counts, and that has to be the one of the whole pose.
 */
const poseFields = new Map(fieldsOf(withoutRefs(jsonSchema('pose')), 'pose').reverse());

/** A pose inside a sheet is a pose, so only what it has beyond that is a field of the sheet. */
const sheetFields = fieldsOf(withoutRefs(jsonSchema('sheet')), 'sheet').filter(([path]) => !poseFields.has(path.replace(/^sheet\.poses\./, 'pose.')));

const listFields = (['collection', 'backup'] as const).flatMap((kind) => fieldsOf(withoutRefs(jsonSchema(kind)), kind));

const schemaFields = new Map<string, Node>([...poseFields, ...sheetFields, ...listFields]);

/** The fields the spec describes, with the text of the column Default: a heading gives the path, a row the name. */
const readSpecFields = (): Map<string, string> => {
  const fields = new Map<string, string>();
  let path: string | undefined;
  for (const line of SPEC.split('\n')) {
    if (line.startsWith('#')) path = /^#### `([\w.]+)`$/.exec(line)?.[1];
    const row = /^\| `(\w+)` \|[^|]*\|([^|]*)\|/.exec(line);
    if (path !== undefined && row !== null) fields.set(`${path}.${row[1]}`, (row[2] ?? '').trim());
  }
  return fields;
};

const specFields = readSpecFields();

/** The origin trail is one list in four places and the camera one map in two, and the spec has each table once. */
const inSpec = (path: string): string | undefined =>
  specFields.get(path.replace(/^(collection|sheet(\.sections)?)\.derivedFrom\./, 'pose.derivedFrom.').replace(/^sheet\.sections\.steps\.camera\./, 'pose.camera.'));

const inWords = (value: unknown): string => (typeof value === 'string' ? value : JSON.stringify(value).replaceAll(',', ', '));

describe('docs/spec/format-v3.md', () => {
  test('describes every field of the schemas', () => {
    expect([...schemaFields.keys()].filter((path) => inSpec(path) === undefined)).toEqual([]);
  });

  test('describes no field that the schemas do not have', () => {
    const isInPose = (path: string): boolean => schemaFields.has(path.replace(/^sheet\.poses\./, 'pose.'));
    expect([...specFields.keys()].filter((path) => !schemaFields.has(path) && !isInPose(path))).toEqual([]);
  });

  test('gives the defaults of the schemas', () => {
    const wrong = [...schemaFields].filter(([path, node]) => {
      const isMap = typeof node.default === 'object' && !Array.isArray(node.default);
      return node.default !== undefined && !isMap && inSpec(path) !== `\`${inWords(node.default)}\``;
    });
    expect(wrong.map(([path, node]) => `${path}: ${inWords(node.default)}, spec: ${inSpec(path)}`)).toEqual([]);
  });

  // A default that only the spec knows would be left out of a hash by another program and kept by this one.
  test('gives no default that the schemas do not have', () => {
    const lacks = [...schemaFields].filter(([path, node]) =>
      node.default === undefined && inSpec(path)?.startsWith('`') === true);
    expect(lacks.map(([path]) => `${path}: ${inSpec(path)}`)).toEqual([]);
  });

  test('names every value a field can have', () => {
    const valuesOf = (node: Node): unknown[] => [
      ...(node.enum ?? []),
      ...(isMapOfBones(node.properties) ? BONE_IDS : []),
      ...[node.items, ...(node.anyOf ?? [])].flatMap((part) => (part === undefined ? [] : valuesOf(part))),
    ];
    const words = new Set(SPEC.match(/[\w-]+/g));
    const missing = [...schemaFields]
      .flatMap(([path, node]) => valuesOf(node).filter((value) => !words.has(String(value))).map((value) => `${path}: ${String(value)}`));
    expect(missing).toEqual([]);
  });
});

describe('the words of the spec are the words of the vocabulary', () => {
  test('drishti, with what each one means', () => {
    const [, list = ''] = /^The values of `drishti`: ([^.]*)\./m.exec(SPEC) ?? [];
    const pairs = [...list.matchAll(/`([\w-]+)`\s\(([^)]+)\)/g)].map(([, id, words]) => [id, words]);
    expect(pairs).toEqual(Object.entries(DRISHTIS));
  });

  test('the recommended families', () => {
    expect(SPEC).toContain(`recommended: ${RECOMMENDED_FAMILIES.join(', ')} |`);
  });

  test('the paper sizes', () => {
    const sizes = Object.values(PAPERS).map(({ widthMm, heightMm }) => `${widthMm} x ${heightMm} mm`);
    expect(SPEC).toContain(`| ${sizes.join(', ')} |`);
  });
});

test('the rig of the spec is the rig of the solver', () => {
  const numbers = (cell: string): number[] => {
    const f = [0, -Math.sin(Math.PI / 9), Math.cos(Math.PI / 9)];
    return cell === 'f' ? f : (JSON.parse(cell) as number[]);
  };
  const rows = SPEC.split('\n').map((line) => line.split('|').map((cell) => cell.trim()));
  const { bones } = solvePose(completePose(blankPose())).rig;
  for (const bone of bones.filter(({ side }) => side !== 'right')) {
    const [, , parent, attach, length, ...axes] = rows.find((cells) => cells[1] === bone.id && cells.length === 10) ?? [];
    expect([parent, attach, Number(length)]).toEqual(bone.parent === null ? ['the root', '-', 0.1] : [bone.parent, bone.attach, bone.length]);
    [bone.dir, bone.flexAxis, bone.abductAxis, bone.twistAxis].forEach((axis, column) => {
      numbers(axes[column] ?? '').forEach((value, i) => expect(value, `${bone.id}, column ${column}`).toBeCloseTo(axis[i] ?? NaN, 12));
    });
  }
});
