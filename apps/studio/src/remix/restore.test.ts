import { describe, expect, it } from 'vitest';
import { hashOf, recordOf } from '../../tests/records.js';
import { mine, poseText, sheetText } from '../../tests/store-documents.js';
import { backupText } from '../engine/backup-file.js';
import { checkedCollection, checkedDocument } from '../engine/documents.js';
import { earlierOf, readSeveral } from '../engine/received-file.js';
import { receive } from '../engine/received.js';
import type { StoredObject } from '../store/record.js';
import { decide, type Item } from './import.js';
import { planAll, type Planned } from './import-all.js';

const COURSE = 'asanakit: 3\nkind: collection\nid: course\nname: Course\nitems: [{ kind: sheet, id: monday }, { kind: pose, id: tree }, { kind: sheet, id: friday }]\n';
const MONDAY = sheetText('monday', 'Monday', ['tree', 'warrior']);
const FORMER = COURSE.replace('name: Course', 'name: Spring');

const course = { ...await recordOf(mine(COURSE)), earlierHashes: [await hashOf(FORMER)] };
const DEVICE = [
  course, await recordOf(mine(MONDAY)), await recordOf(mine(sheetText('friday', 'Friday', ['tree', 'warrior']))), await recordOf(mine(poseText('tree', 'Tree'))),
];

/** What Import makes of a backup of that device, on one that has `here`. */
const itemsFor = async (here: readonly StoredObject[]): Promise<readonly Item[]> => {
  const file = await readSeveral(await backupText({ date: '2026-12-26', objects: DEVICE, unreadable: [] }));
  if (file === 'one-document' || 'fault' in file) throw new Error(JSON.stringify(file));
  expect(file.problems).toEqual([]);
  return Promise.all(file.documents.map(async (document): Promise<Item> => {
    const { kind, id, name, text, origin } = document;
    const received = await receive(text, undefined, file.places);
    if ('fault' in received) throw new Error(received.fault.code);
    const incoming = { kind, ...received, earlierHashes: earlierOf(document, received.hash), origin, from: 'backup' } as const;
    const own = here.find((object) => object.kind === kind && object.id === id);
    return { kind, id, name, incoming, decision: decide(incoming, { own, library: undefined }) };
  }));
};

const textOf = (plan: Planned | undefined): string => {
  if (plan?.change === undefined || !('text' in plan.change)) throw new Error('nothing is stored');
  return plan.change.text;
};

describe('a backup with a collection in it', () => {
  it('brings all of it to an empty device, the collection as the teacher\'s own with its earlier hashes', async () => {
    const items = await itemsFor([]);
    expect(items.map(({ kind, id, incoming }) => [kind, id, incoming.hash])).toEqual(DEVICE.map(({ kind, id, hash }) => [kind, id, hash]));
    const plans = await planAll(items, () => undefined);
    expect(plans.map(({ outcome }) => outcome)).toEqual(['added', 'added', 'added', 'added']);
    expect(plans[0]?.change).toMatchObject({ do: 'add', origin: 'made-here', earlierHashes: course.earlierHashes });
    expect(checkedCollection(textOf(plans[0])).items).toEqual(checkedCollection(COURSE).items);
  });

  it('names the sheet of the backup where both are kept', async () => {
    const items = await itemsFor([await recordOf(mine(MONDAY.replace('name: Monday', 'name: Monday, slower')))]);
    const plans = await planAll(items, () => 'keep-both');
    expect(plans.map(({ outcome }) => outcome)).toEqual(['added', 'beside', 'added', 'added']);
    const kept = checkedDocument(textOf(plans[1]));
    expect(kept).toMatchObject({ kind: 'sheet', name: 'Monday (received)' });
    expect(kept.id).not.toBe('monday');
    expect(checkedCollection(textOf(plans[0])).items?.map(({ id }) => id)).toEqual([kept.id, 'tree', 'friday']);
  });

  it('changes nothing on the device it was made on', async () => {
    const plans = await planAll(await itemsFor(DEVICE), () => undefined);
    expect(plans).toEqual(DEVICE.map(() => ({ outcome: 'left' })));
  });
});
