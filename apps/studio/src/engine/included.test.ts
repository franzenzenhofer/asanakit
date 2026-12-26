import { jsonSchema, parseAuthoredPose, parseAuthoredSheet, serializePose, serializeSheet } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { bundledAsanas, bundledSheets, ownVariation } from '../../tests/shared-documents.js';
import { libraryHash, mixedSheetText, poseText } from '../../tests/store-documents.js';
import { includedIn, TEXT_FIELDS, withoutNotes, type Included } from './included.js';
import { fileText, linkText } from './link-text.js';
import type { Source } from './work.js';

const NOBODY = `sha256:${'0'.repeat(64)}` as const;
const parent = (name: string, by?: string) => ({ id: 'first', name, hash: NOBODY, ...(by === undefined ? {} : { by }) });

/** A sheet of Mira's with an own asana, which says something in every field that somebody can write in. */
const full = async (): Promise<Source> => {
  const tree = {
    ...parseAuthoredPose(poseText('tree', 'Tree')), by: 'Ada', derivedFrom: [parent('Old tree', 'Ben')], description: 'Mine', cues: ['Breathe'],
    cautions: ['Knee'], modifications: [{ text: 'At the wall' }], references: [{ book: 'Light' }], source: 'My teacher',
  };
  return { text: serializeSheet({
    asanakit: 3, kind: 'sheet', id: 'monday', name: 'Monday', description: 'For all', footer: 'Studio', by: 'Mira', derivedFrom: [parent('Sunday')],
    sections: [{ name: 'A', derivedFrom: [parent('Hatha', 'Cleo')], steps: [{ pose: 'tree', note: 'Slowly' }, { pose: 'tree', note: 'Again', label: 'My tree' }, { pose: 'tadasana' }] }],
    poses: [tree, { id: 'tadasana', hash: await libraryHash('tadasana') as typeof NOBODY }],
  }) };
};

const included = async (source: Source): Promise<Included> => includedIn(await linkText(source));

describe('what goes along', () => {
  it('of a sheet are its asanas, those the Library does not have, its notes, all people and all parents, the nearest first', async () => {
    expect(await included(await full())).toEqual({
      kind: 'sheet', asanas: 2, own: ['Tree'], notes: 2, people: ['Mira', 'Cleo', 'Ben', 'Ada'], parents: ['Sunday', 'Hatha', 'Old tree'],
      texts: ['description', 'footer', 'label', 'cues', 'cautions', 'modifications', 'references', 'source'],
    });
  });

  it('of an asana is the same, and a variation names its base', async () => {
    expect(await included(await ownVariation())).toMatchObject({ kind: 'pose', asanas: 1, own: [], notes: 0, people: [], parents: ['Mountain Pose'] });
  });

  it('of a sheet names the base of a variation in it, which the link says by its id', async () => {
    const { text, base = '' } = await ownVariation();
    const variation = text.replace(/^asanakit.*\nkind.*\n/, '').trimEnd().split('\n').join('\n    ');
    const sheet = `asanakit: 3\nkind: sheet\nid: s\nname: S\nsections: [{ name: A, steps: [{ pose: low-mountain }] }]\nposes:\n  - ${variation}\n`;
    expect(await included({ text: sheet, bases: [base] })).toMatchObject({ own: ['Low mountain'], parents: ['Mountain Pose'] });
  });

  it('of a variation of something that the Library does not know names it as the text does', () => {
    const text = `asanakit: 3\nkind: pose\nid: low\nname: Low\nextends: { id: my-tree, hash: ${NOBODY} }\n`;
    expect(includedIn(text).parents).toEqual(['my-tree']);
  });

  it('does not list what is empty', async () => {
    const pose = serializePose({ ...parseAuthoredPose(poseText('tree', 'Tree')), description: '', cues: [] });
    expect((await included({ text: pose })).texts).toEqual([]);
  });
});

type Node = Readonly<Record<string, unknown>>;

/** The pattern that every free text has: it only keeps out the characters that no picture can hold. */
const FREE = ((jsonSchema('sheet') as { readonly properties: Readonly<Record<string, Node>> }).properties['name'] ?? {})['pattern'];

/** A text that is neither an id, a hash, a date nor one of a few words. */
const isFree = (node: Node): boolean => node['type'] === 'string' && node['pattern'] === FREE && ['enum', 'const', 'format'].every((key) => !(key in node));

/** The way to every free text of the format, by the names of the fields. */
const freeTexts = (kind: 'pose' | 'sheet'): string[][] => {
  const schema = jsonSchema(kind) as Node;
  const definitions = (schema['$defs'] ?? {}) as Readonly<Record<string, Node>>;
  const walk = (node: unknown, path: readonly string[]): string[][] => {
    if (typeof node !== 'object' || node === null) return [];
    if (Array.isArray(node)) return node.flatMap((one) => walk(one, path));
    const { properties = {}, $ref = '', ...others } = node as Node;
    return [
      ...(isFree(others) ? [[...path]] : []),
      ...walk(definitions[String($ref).replace('#/$defs/', '')], path),
      ...Object.entries(properties as Node).flatMap(([key, field]) => walk(field, [...path, key])),
      ...['items', 'anyOf', 'oneOf', 'allOf', 'additionalProperties'].flatMap((key) => walk(others[key], path)),
    ];
  };
  return walk(schema, []);
};

describe('the dialog tells of every text', () => {
  /** What a thing is called, needs no telling. The review stays on the device. */
  const NOT_TOLD = ['name', 'sanskrit', 'translation', 'aliases', 'family', 'tags', 'review'];
  const TOLD: readonly string[] = [...TEXT_FIELDS, 'by', 'derivedFrom', 'note', 'extends'];

  it.each(['pose', 'sheet'] as const)('that the format of a %s has room for: a new field fails here until it is told', (kind) => {
    const paths = freeTexts(kind);
    expect(paths.map((path) => path.join('.'))).toEqual(expect.arrayContaining(['name', 'by', 'derivedFrom.name']));
    expect(paths.filter((path) => !path.some((key) => TOLD.includes(key) || NOT_TOLD.includes(key))).map((path) => path.join('.'))).toEqual([]);
  });

  it('and of every person, parent and note that is in the file', async () => {
    const mixed = { text: mixedSheetText({ pin: await libraryHash('tadasana'), base: await libraryHash('vrksasana') }).replaceAll('id: tree,', 'id: vrksasana,').replace(': tree\n', ': tree-low\n') };
    const sources = [await full(), mixed, await ownVariation(), ...(await bundledSheets()).map(([, source]) => source), ...bundledAsanas().map(([, source]) => source)];
    for (const source of sources) {
      const [link, file] = [await linkText(source), await fileText(source)];
      if ('fault' in file) throw new Error(file.fault.code);
      const [inLink, inFile] = [includedIn(link), includedIn(file.text)];
      expect(inLink).toMatchObject({ people: inFile.people, parents: inFile.parents, notes: inFile.notes, asanas: inFile.asanas });
      const said = JSON.stringify(inLink);
      for (const [, name = ''] of file.text.matchAll(/^\s*(?:- )?by: (.*)$/gm)) expect(said).toContain(name);
    }
  });
});

describe('without notes', () => {
  it('a sheet without sections stays as it is', () => {
    const text = 'asanakit: 3\nkind: sheet\nid: new\nname: New\n';
    expect(withoutNotes({ text })).toEqual({ text });
  });

  it('a sheet has none, and everything else stays', async () => {
    const source = await full();
    const bare = withoutNotes({ ...source, bases: ['a'] });
    expect(bare.bases).toEqual(['a']);
    expect(bare.text).not.toMatch(/note:|Slowly|Again/);
    const { sections, ...sheet } = parseAuthoredSheet(source.text);
    const { sections: bareSections, ...bareSheet } = parseAuthoredSheet(bare.text);
    expect(bareSheet).toEqual(sheet);
    expect(bareSections?.flatMap(({ steps }) => steps)).toEqual([{ pose: 'tree' }, { pose: 'tree', label: 'My tree' }, { pose: 'tadasana' }]);
    expect(sections).toHaveLength(1);
    expect(includedIn(await linkText({ text: bare.text })).notes).toBe(0);
  });
});
