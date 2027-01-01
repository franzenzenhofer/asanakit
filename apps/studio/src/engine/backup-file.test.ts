import { readBundle } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { hashOf, recordOf } from '../../tests/records.js';
import { bundledText, libraryHash, mine, mixedSheetText, poseText, variationText } from '../../tests/store-documents.js';
import type { StoredObject } from '../store/record.js';
import { backupText } from './backup-file.js';
import { readSeveral, type SeveralDocuments } from './received-file.js';

const DATE = '2026-12-26';
const FIRST = poseText('tree', 'Tree', 10);
const NOW = poseText('tree', 'Tree', 48);
const former = await hashOf(FIRST);
const tree = { ...await recordOf(mine(NOW)), earlierHashes: [former] };
const low = await recordOf({ ...mine(variationText('low', 'Low tree', { base: 'tree', hash: former })), base: FIRST });
const sheet = await recordOf({ ...mine(mixedSheetText({ pin: await libraryHash('tadasana'), base: former })), bases: [FIRST] });

const write = (objects: readonly StoredObject[], unreadable: readonly unknown[] = []): Promise<string> => backupText({ objects, unreadable, date: DATE });

const read = async (text: string): Promise<SeveralDocuments> => {
  const reading = await readSeveral(text);
  if (reading === 'one-document' || 'fault' in reading) throw new Error(JSON.stringify(reading));
  return reading;
};

describe('the file of a backup', () => {
  it('has every object with its hash and its earlier ones, and nothing is wrong in it', async () => {
    const { header, problems } = await readBundle(await write([tree, low, sheet]));
    expect(problems).toEqual([]);
    expect(header).toMatchObject({
      kind: 'backup', date: DATE,
      items: [
        { kind: 'pose', id: 'tree', hash: tree.hash, earlier: [former] },
        { kind: 'pose', id: 'low', hash: low.hash, earlier: [] },
        { kind: 'sheet', id: 'mixed', hash: sheet.hash, earlier: [] },
      ],
    });
  });

  it('carries the base of a variation once, in the version it was made from, as nobody\'s own', async () => {
    const { documents, carried, problems } = await readBundle(await write([tree, low, sheet]));
    expect(documents.map(({ id }) => id)).toEqual(['tree', 'low', 'mixed']);
    expect([...carried.keys()]).toEqual([former]);
    expect(problems).toEqual([]);
  });

  it('does not repeat a base that is an object of its own', async () => {
    const { documents, carried } = await readBundle(await write([await recordOf(mine(FIRST)), low]));
    expect([documents.length, carried.size]).toEqual([2, 0]);
  });

  it('holds the base of a variation of the Library too, so that no other version of the Library matters', async () => {
    const hash = await libraryHash('tadasana');
    const mountain = await recordOf({ ...mine(variationText('mountain', 'My mountain', { base: 'tadasana', hash })), base: bundledText('tadasana') });
    const { carried, problems } = await readBundle(await write([mountain]));
    expect([[...carried.keys()], problems]).toEqual([[hash], []]);
  });

  it('says what was received', async () => {
    const gift = await recordOf({ text: poseText('gift', 'Gift'), origin: 'received' });
    const { documents, backupFrom } = await read(await write([tree, gift]));
    expect(backupFrom).toBe(DATE);
    expect(documents.map(({ id, origin }) => [id, origin])).toEqual([['tree', 'made-here'], ['gift', 'received']]);
  });

  it('carries the whole record of what nobody can read, and names it', async () => {
    const old = { ...tree, id: 'old', name: 'Old one', text: 'asanakit: 3\nid: old\n---\n...\n' };
    const text = await write([tree], [old, { kind: 'pose', id: 'lost' }]);
    const { header, problems } = await readBundle(text);
    expect(problems).toEqual([]);
    expect((header as unknown as Record<string, unknown>)['x-unreadable']).toEqual([old, { kind: 'pose', id: 'lost' }]);
    expect(await read(text)).toMatchObject({ unreadable: ['Old one', 'lost'], documents: [{ id: 'tree' }] });
  });

  it('has the drafts as they are stored, with half a word in them that looks like the end of a document', async () => {
    const drafts = [{ id: 'tree', typed: { text: 'half\n---\nname: "Tr', beside: undefined } }, 'damaged'];
    const text = await backupText({ objects: [tree], unreadable: [], drafts, date: DATE });
    expect((await readBundle(text)).problems).toEqual([]);
    expect((await read(text)).drafts).toEqual([{ id: 'tree', typed: { text: 'half\n---\nname: "Tr' } }, 'damaged']);
    expect((await read(await write([tree]))).drafts).toEqual([]);
  });

  it('is the same text again for the same work', async () => {
    expect(await write([tree, low, sheet])).toBe(await write([tree, low, sheet]));
  });
});

it('nonsense that another program left under the key of the Studio names nothing', async () => {
  const text = (await write([tree])).replace('items:', 'x-unreadable: [1, { id: 5 }, { id: old }]\nitems:');
  expect(await read(text)).toMatchObject({ unreadable: ['old'] });
});
