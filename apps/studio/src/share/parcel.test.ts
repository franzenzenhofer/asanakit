import { describe, expect, it } from 'vitest';
import { bundledAsanas, bundledSheets, ownVariation, sheetOfOwn } from '../../tests/shared-documents.js';
import { bundledText, libraryHash, mixedSheetText, poseText } from '../../tests/store-documents.js';
import { checkedDocument, type KeptDocument } from '../engine/documents.js';
import { drawableSheet } from '../engine/drawable-sheet.js';
import { identify } from '../engine/identity.js';
import type { Source } from '../engine/work.js';
import { readLink } from './codec.js';
import { prepare, type Parcel } from './parcel.js';

const HOME = 'https://asanakit.franzai.com/';

const linkOf = ({ link }: Parcel): string => {
  if ('fault' in link) throw new Error(link.fault.code);
  return link.link;
};

const fileOf = ({ file }: Parcel): { readonly name: string; readonly text: string } => {
  if ('fault' in file) throw new Error(file.fault.code);
  return file;
};

const textIn = async (link: string): Promise<string> => {
  const reading = await readLink(link);
  if ('fault' in reading) throw new Error(reading.fault.code);
  return reading.text;
};

const hashOf = async (document: KeptDocument): Promise<string> => {
  const identity = await identify(document, []);
  if ('fault' in identity) throw new Error(identity.fault.code);
  return identity.hash;
};

/** What the sheet says with every asana in it, as the paper gets it. */
const drawn = async ({ text, bases = [] }: Source): Promise<string> => {
  const document = checkedDocument(text);
  if (document.kind !== 'sheet') throw new Error('only a sheet is drawn here');
  const drawable = await drawableSheet(document, bases);
  if ('fault' in drawable) throw new Error(drawable.fault.code);
  return hashOf(drawable.sheet);
};

describe('a parcel', () => {
  it('has a link and a file for every bundled sheet and asana, and the file carries all asanas', async () => {
    const all = [...await bundledSheets(), ...bundledAsanas(), ['low-mountain', await ownVariation()] as const];
    for (const [id, source] of all) {
      const { whole } = await prepare(source, HOME);
      const { name, text } = fileOf(whole);
      const document = checkedDocument(text);
      expect(name).toBe(`${id}.${document.kind}.yaml`);
      expect(document.id).toBe(id);
      expect(await textIn(linkOf(whole))).toContain(`id: ${id}\n`);
      if (document.kind === 'sheet') {
        expect((document.poses ?? []).every((entry) => 'figure' in entry && !('extends' in entry))).toBe(true);
        expect(await drawn({ text })).toBe(await drawn(source));
      }
    }
  });

  it('comes without notes too when there are any, and then nobody finds one in it', async () => {
    const hatha = new Map(await bundledSheets()).get('hatha-beginner') as Source;
    expect((await prepare(hatha, HOME)).withoutNotes).toBeUndefined();
    const { whole, withoutNotes } = await prepare({ text: hatha.text.replace('{ pose: ', '{ note: Anna has a bad knee, pose: ') }, HOME);
    if (withoutNotes === undefined) throw new Error('no parcel without notes');
    expect([await textIn(linkOf(whole)), fileOf(whole).text].map((text) => text.includes('Anna'))).toEqual([true, true]);
    expect([await textIn(linkOf(withoutNotes)), fileOf(withoutNotes).text].map((text) => text.includes('Anna'))).toEqual([false, false]);
    expect([whole.included.notes, withoutNotes.included.notes]).toEqual([1, 0]);
  });

  it('has only the file when it is too long for a link', async () => {
    const { whole } = await prepare(sheetOfOwn(40), HOME);
    expect(whole.link).toEqual({ fault: { code: 'too-long' } });
    expect(fileOf(whole).name).toBe('large.sheet.yaml');
    expect(whole.included).toMatchObject({ asanas: 40, notes: 40 });
  });

  it('says whose name is in the file, also when the link has only a hash for that asana', async () => {
    const history = `by: Private credit\nderivedFrom: [{ id: first, name: Private parent, hash: "sha256:${'0'.repeat(64)}" }]\n`;
    const mountain = `${history}${bundledText('tadasana').replace(/^asanakit.*\nkind.*\n/m, '')}`.trimEnd().split('\n').join('\n    ');
    const text = `asanakit: 3\nkind: sheet\nid: s\nname: S\nby: Mira\nsections: [{ name: A, steps: [{ pose: tadasana }] }]\nposes:\n  - ${mountain}\n`;
    const { whole } = await prepare({ text }, HOME);
    expect(await textIn(linkOf(whole))).not.toContain('Private');
    expect(fileOf(whole).text).toContain('by: Private credit');
    expect(whole.included).toMatchObject({ asanas: 1, own: [], people: ['Mira', 'Private credit'], parents: ['Private parent'], texts: [] });
  });

  it('has only the link when nobody can get a drawing, which the file would have to carry', async () => {
    const tree = poseText('tree', 'Tree');
    const sheet = { text: mixedSheetText({ pin: `sha256:${'0'.repeat(64)}`, base: await hashOf(checkedDocument(tree)) }), bases: [tree] };
    const { whole } = await prepare(sheet, HOME);
    expect(whole.file).toEqual({ fault: { code: 'drawing-missing', count: 1 } });
    expect(linkOf(whole)).toContain(`${HOME}#/i/1.`);
  });

  it('says in the file nothing that stays on the device', async () => {
    const pin = await libraryHash('tadasana');
    const text = `asanakit: 3\nkind: sheet\nid: s\nname: S\nx-client: Anna\nupdated: 2026-12-26\nsections: [{ name: A, steps: [{ pose: tadasana, x-client: Anna }] }]\nposes: [{ id: tadasana, hash: ${pin} }]\n`;
    expect(fileOf((await prepare({ text }, HOME)).whole).text).not.toMatch(/Anna|updated/);
  });
});
