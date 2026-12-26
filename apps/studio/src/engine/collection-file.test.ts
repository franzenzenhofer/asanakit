import { readBundle } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { asanaHash, bundledText, libraryHash, mixedSheetText, poseText, sheetText, variationText } from '../../tests/store-documents.js';
import type { Collection } from './collection-edits.js';
import { packCollection, type CollectionPack, type FindSource } from './collection-file.js';
import { identify } from './identity.js';
import { checkedCollection, checkedDocument } from './documents.js';
import type { Source } from './work.js';

const collectionOf = (items: string, more = ''): Collection =>
  checkedCollection(`asanakit: 3\nkind: collection\nid: course\nname: Course\n${more}items: [${items}]\n`);

const BASE = poseText('tree', 'Tree');
const TREE = await asanaHash(BASE);
const LOW: Source = { text: variationText('low', 'Low tree', { base: 'tree', hash: TREE }), base: BASE };
const MIXED: Source = { text: mixedSheetText({ pin: await libraryHash('tadasana'), base: TREE }), bases: [BASE] };

const shelf = (sources: Readonly<Record<string, Source>>): FindSource => ({ kind, id }) => Promise.resolve(sources[`${kind} ${id}`]);

const packed = async (collection: Collection, find: FindSource): Promise<Extract<CollectionPack, { readonly text: string }>> => {
  const pack = await packCollection(collection, find);
  if ('fault' in pack) throw new Error(JSON.stringify(pack.fault));
  return pack;
};

describe('the file of a collection', () => {
  it('has the list first and then every item whole, in the order of the list, so that nothing else is needed', async () => {
    const all = collectionOf('{ kind: sheet, id: mixed }, { kind: pose, id: low }, { kind: pose, id: tadasana }');
    const { text } = await packed(all, shelf({ 'sheet mixed': MIXED, 'pose low': LOW, 'pose tadasana': { text: bundledText('tadasana') } }));
    const { header, documents, problems } = await readBundle(text);
    expect(problems).toEqual([]);
    expect(header).toMatchObject({ kind: 'collection', id: 'course', items: [{ id: 'mixed' }, { id: 'low' }, { id: 'tadasana' }] });
    expect(documents.map(({ kind, id }) => [kind, id])).toEqual([['sheet', 'mixed'], ['pose', 'low'], ['pose', 'tadasana']]);
    expect(text).not.toContain('extends');
  });

  it('has the content that the device has: each item keeps its hash', async () => {
    const { text } = await packed(collectionOf('{ kind: sheet, id: mixed }, { kind: pose, id: low }'), shelf({ 'sheet mixed': MIXED, 'pose low': LOW }));
    const { documents } = await readBundle(text);
    const hashes = await Promise.all(documents.map((document) => identify(document, [])));
    const here = await Promise.all([MIXED, LOW].map(({ text: own }) => identify(checkedDocument(own), [() => Promise.resolve(BASE)])));
    expect(hashes.map((one) => 'hash' in one && one.hash)).toEqual(here.map((one) => 'hash' in one && one.hash));
  });

  it('leaves out what is not on this device, and names it', async () => {
    const { text, missing } = await packed(collectionOf('{ kind: pose, id: gone }, { kind: pose, id: palm }'), shelf({ 'pose palm': { text: poseText('palm', 'Palm') } }));
    expect(missing).toEqual([{ kind: 'pose', id: 'gone' }]);
    const { header, problems } = await readBundle(text);
    expect([header?.kind === 'collection' && header.items, problems]).toEqual([[{ kind: 'pose', id: 'palm' }], []]);
  });

  it('names no version of an item, because it carries the one that counts', async () => {
    const palm = poseText('palm', 'Palm');
    const { text } = await packed(collectionOf(`{ kind: pose, id: palm, hash: "${await asanaHash(palm)}" }`), shelf({ 'pose palm': { text: palm } }));
    expect((await readBundle(text)).header).toMatchObject({ items: [{ kind: 'pose', id: 'palm' }] });
    expect(text).not.toContain('sha256');
  });

  it('says nothing that nobody can see in the Studio', async () => {
    const { text } = await packed(collectionOf('{ kind: pose, id: palm }', 'updated: 2026-12-01\nx-plan: secret\n'), shelf({ 'pose palm': { text: `${poseText('palm', 'Palm')}x-mine: secret\n` } }));
    expect(text).not.toMatch(/secret|updated|my own words/);
  });

  it('is not made when a sheet means a drawing that nobody has, and says which sheet', async () => {
    const lost: Source = { text: sheetText('monday', 'Monday', []).replace('poses: []', `poses: [{ id: tree, hash: "sha256:${'0'.repeat(64)}" }, { id: warrior, name: Warrior }]`) };
    const both = shelf({ 'sheet monday': lost, 'pose palm': { text: poseText('palm', 'Palm') } });
    expect(await packCollection(collectionOf('{ kind: pose, id: palm }, { kind: sheet, id: monday }'), both))
      .toEqual({ fault: { code: 'drawing-missing', names: ['Monday'] } });
  });
});

describe('what goes along with a collection', () => {
  const NOTED: Source = { text: sheetText('monday', 'Monday', ['tree', 'warrior']).replace('- pose: tree', '- { pose: tree, note: Slowly }').concat(`by: Mira\nderivedFrom: [{ id: flow, name: Flow, hash: "sha256:${'0'.repeat(64)}" }]\n`) };
  const find = shelf({ 'sheet monday': NOTED, 'pose low': LOW, 'pose tadasana': { text: bundledText('tadasana') } });
  const all = collectionOf('{ kind: sheet, id: monday }, { kind: pose, id: low }, { kind: pose, id: tadasana }', 'description: For Tuesdays\nby: Ada\n');

  it('is counted and named over all its items', async () => {
    expect((await packed(all, find)).included).toEqual({
      sheets: 1, asanas: 2, own: ['tree', 'warrior', 'Low tree'], notes: 1, people: ['Ada', 'Mira'], parents: ['Flow', 'Tree'], texts: ['description'],
    });
  });

  it('can be without the notes', async () => {
    const { withoutNotes } = await packed(all, find);
    expect(withoutNotes?.included.notes).toBe(0);
    expect(withoutNotes?.text).not.toContain('Slowly');
    expect((await packed(collectionOf('{ kind: pose, id: low }'), find)).withoutNotes).toBeUndefined();
  });
});

it('a collection that was just made has a file without items', async () => {
  const { text, missing } = await packed({ asanakit: 3, kind: 'collection', id: 'new', name: 'New' }, shelf({}));
  expect([(await readBundle(text)).documents, missing]).toEqual([[], []]);
});
