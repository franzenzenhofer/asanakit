import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import {
  BONE_IDS, blankPose, completePose, DRISHTIS, jsonSchema, PAPERS, RECOMMENDED_FAMILIES, solvePose, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';

/*
 * docs/spec/format-v3.md describes the finished format; the schema gets there ticket by ticket. Until then every
 * difference is named here by the ticket that ends it. An entry that is no longer true fails, so the list only shrinks.
 */

interface Difference {
  /** Fields of the schema that the spec does not have, because this ticket removes them. */
  readonly removes?: readonly string[];
  /** Fields of the spec that the schema does not have, because this ticket brings them. */
  readonly brings?: readonly string[];
}

/** An entry stands for a field and everything below it. */
const PENDING: Readonly<Record<string, Difference>> = {
  'E3-14': {
    removes: ['sequence', 'sheet.paper', 'sheet.orientation', 'sheet.columns', 'sheet.style', 'sheet.show', 'sheet.header'],
    brings: [
      'sheet.print', 'sheet.updated', 'sheet.by', 'sheet.sections.repeat',
      'sheet.sections.steps.seconds', 'sheet.sections.steps.camera', 'sheet.poses.hash',
    ],
  },
  'E3-20': { brings: ['collection', 'backup'] },
  'E5-12': {
    removes: ['pose.props.wall.x', 'pose.props.wall.facing'],
    brings: ['pose.props.wall.at', 'pose.props.wall.yaw'],
  },
  'E7-02': { brings: ['sheet.print.show.notes', 'sheet.print.show.count', 'sheet.print.show.side'] },
};

/** `jsonSchema` has no sheet yet (E3-14 brings it). The compiler refuses a list that is not exactly the schema's. */
const SHEET_FIELDS = Object.keys({
  asanakit: 0, kind: 0, id: 0, name: 0, description: 0, paper: 0, orientation: 0, columns: 0, style: 0, show: 0, header: 0,
  footer: 0, startSide: 0, sections: 0, poses: 0, derivedFrom: 0,
} satisfies Record<keyof SheetSpecInput, 0>);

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
 * A sequence and a sheet have the same sections. A pose is whole or a variation, which has the same fields without their
 * defaults: turned around, because of two entries with one path the last counts, and that has to be the one of the whole pose.
 */
const schemaFields = new Map<string, Node>([
  ...fieldsOf(withoutRefs(jsonSchema('pose')), 'pose').reverse(),
  ...fieldsOf(withoutRefs(jsonSchema('sequence')), 'sequence')
    .map(([path, node]) => [path.replace(/^sequence\.sections/, 'sheet.sections'), node] as const),
  ...SHEET_FIELDS.map((key) => [`sheet.${key}`, {}] as const),
]);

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

const covers = (entry: string, path: string): boolean => path === entry || path.startsWith(`${entry}.`);
const differences = Object.entries(PENDING);
const removed = differences.flatMap(([, { removes = [] }]) => removes);
const brought = differences.flatMap(([, { brings = [] }]) => brings);
const staysIn = (path: string): boolean => !removed.some((entry) => covers(entry, path));

const inWords = (value: unknown): string => (typeof value === 'string' ? value : JSON.stringify(value).replaceAll(',', ', '));

/** The words of one ticket, from its heading to the next. */
const ticketText = (id: string): string => {
  const files = execFileSync('git', ['ls-files', `docs/roadmap/${id.split('-')[0]}-*.md`], { cwd: fileURLToPath(ROOT), encoding: 'utf8' });
  const [, text = ''] = read(files.trim()).split(new RegExp(`^#+ ${id} `, 'm'));
  return text.split(/^#+ /m)[0] ?? '';
};

/** One ticket is one commit, and its subject starts with the id. */
const doneTickets = (): Set<string> => {
  const subjects = execFileSync('git', ['log', '--format=%s'], { cwd: fileURLToPath(ROOT), encoding: 'utf8' });
  return new Set(subjects.split('\n').flatMap((subject) => /^E\d+-\d+/.exec(subject)?.[0] ?? []));
};

describe('docs/spec/format-v3.md', () => {
  test('describes every field of the schemas', () => {
    // The origin trail is one list in three places, and the spec has its table once.
    const inTable = (path: string): string => path.replace(/^sheet\.sections\.derivedFrom\./, 'pose.derivedFrom.');
    expect([...schemaFields.keys()].filter((path) => staysIn(path) && !specFields.has(inTable(path)))).toEqual([]);
  });

  test('describes no field that neither the schemas have nor a ticket brings', () => {
    const isKnown = (path: string): boolean => schemaFields.has(path) || brought.some((entry) => covers(entry, path));
    // A pose inside a sheet is a pose.
    const isInPose = (path: string): boolean => schemaFields.has(path.replace(/^sheet\.poses\./, 'pose.'));
    expect([...specFields.keys()].filter((path) => !isKnown(path) && !isInPose(path))).toEqual([]);
  });

  test('gives the defaults of the schemas', () => {
    const wrong = [...schemaFields].filter(([path, node]) => {
      const isMap = typeof node.default === 'object' && !Array.isArray(node.default);
      return staysIn(path) && node.default !== undefined && !isMap && specFields.get(path) !== `\`${inWords(node.default)}\``;
    });
    expect(wrong.map(([path, node]) => `${path}: ${inWords(node.default)}, spec: ${specFields.get(path)}`)).toEqual([]);
  });

  // A default that only the spec knows would be left out of a hash by another program and kept by this one.
  test('gives no default that the schemas do not have', () => {
    const lacks = [...schemaFields].filter(([path, node]) =>
      staysIn(path) && node.default === undefined && !SHEET_FIELDS.some((key) => path === `sheet.${key}`)
      && specFields.get(path)?.startsWith('`') === true);
    expect(lacks.map(([path]) => `${path}: ${specFields.get(path)}`)).toEqual([]);
  });

  test('names every value a field can have', () => {
    const valuesOf = (node: Node): unknown[] => [
      ...(node.enum ?? []),
      ...(isMapOfBones(node.properties) ? BONE_IDS : []),
      ...[node.items, ...(node.anyOf ?? [])].flatMap((part) => (part === undefined ? [] : valuesOf(part))),
    ];
    const words = new Set(SPEC.match(/[\w-]+/g));
    const missing = [...schemaFields].filter(([path]) => staysIn(path))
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

describe('the list of pending differences', () => {
  const exists = (entry: string): boolean => [...schemaFields.keys()].some((path) => covers(entry, path));

  test('has no entry whose difference is gone', () => {
    expect(removed.filter((entry) => !exists(entry))).toEqual([]);
    expect(brought.filter(exists)).toEqual([]);
  });

  test('brings only what the spec describes, and removes only what it does not', () => {
    const inSpec = (entry: string): boolean => [...specFields.keys()].some((path) => covers(entry, path));
    expect(brought.filter((entry) => !inSpec(entry))).toEqual([]);
    expect(removed.filter(inSpec)).toEqual([]);
  });

  test('has no ticket that is done', () => {
    const done = doneTickets();
    expect(Object.keys(PENDING).filter((id) => done.has(id))).toEqual([]);
  });

  test('names only fields that stand in the text of their ticket', () => {
    const unnamed = differences.flatMap(([id, { removes = [], brings = [] }]) => {
      const words = new Set(ticketText(id).match(/\w+/g));
      return [...removes, ...brings].filter((entry) => !words.has(entry.split('.').at(-1) ?? '')).map((entry) => `${id}: ${entry}`);
    });
    expect(unnamed).toEqual([]);
  });
});
