import { describe, expect, it } from 'vitest';
import { poseText, sheetText } from '../../../tests/store-documents.js';
import { itemKey, type CollectionItem } from '../../engine/collection-edits.js';
import { libraryPose } from '../../engine/library.js';
import { prepare, recordAfter } from '../../store/change.js';
import { unreadable, type StoredObject, type UnreadableObject } from '../../store/record.js';
import type { DeletedObject } from '../../store/trash.js';
import { candidatesOf, findCandidates } from './candidates.js';
import { membersOf, readShelves, type Member, type Shelves } from './members.js';

const stored = async (text: string, day = 1, origin: StoredObject['origin'] = 'made-here'): Promise<StoredObject> => {
  const [step] = await prepare([{ do: 'add', text, origin }], []);
  if (step?.do !== 'write') throw new Error('nothing is written');
  return recordAfter(step, undefined, new Date(Date.UTC(2027, 0, day)).toISOString());
};

interface Kept {
  readonly objects?: readonly StoredObject[];
  readonly unreadable?: readonly UnreadableObject[];
  readonly deleted?: readonly DeletedObject[];
}

const shelvesOf = ({ objects = [], unreadable = [], deleted = [] }: Kept): Promise<Shelves> =>
  readShelves({ list: () => Promise.resolve({ objects, unreadable }), deleted: () => Promise.resolve(deleted) });

const pose = (id: string, hash?: CollectionItem['hash']): CollectionItem => ({ kind: 'pose', id, ...(hash === undefined ? {} : { hash }) });

const facts = (member: Member | undefined): readonly unknown[] => [member?.is, member?.name, member?.is === 'here' ? member.origin : undefined];

describe('an item of a collection', () => {
  it("is the teacher's own one first, and else the one of the Library", async () => {
    const shelves = await shelvesOf({ objects: [await stored(poseText('tadasana', 'My mountain')), await stored(poseText('palm', 'Palm'), 1, 'received')] });
    const members = membersOf([pose('palm'), pose('tadasana'), pose('utkatasana'), { kind: 'sheet', id: 'hatha-beginner' }], shelves);
    expect(members.map(facts)).toEqual([
      ['here', 'Palm', 'received'],
      ['here', 'My mountain', 'made-here'],
      ['here', libraryPose('utkatasana')?.pose.name, 'library'],
      ['here', 'Hatha Beginner Flow', 'library'],
    ]);
    // The same object for as long as the page is loaded.
    const [again] = membersOf([pose('utkatasana')], shelves);
    expect(again?.is === 'here' && again.work).toBe(members[2]?.is === 'here' && members[2].work);
  });

  it('with a hash is that version and no other', async () => {
    const mine = await stored(poseText('tadasana', 'My mountain'));
    const shelves = await shelvesOf({ objects: [mine] });
    const other = `sha256:${'0'.repeat(64)}` as const;
    const members = membersOf([pose('tadasana', mine.hash), pose('tadasana', libraryPose('tadasana')?.hash), pose('tadasana', other)], shelves);
    expect(members.map(facts)).toEqual([['here', 'My mountain', 'made-here'], ['here', libraryPose('tadasana')?.pose.name, 'library'], ['missing', 'tadasana', undefined]]);
  });

  it('says that it was deleted, cannot be read, or is not here', async () => {
    const [older, newer] = [await stored(poseText('palm', 'Palm')), await stored(poseText('palm', 'Palm, later'))];
    const deletedAt = '2027-01-02T00:00:00.000Z';
    const shelves = await shelvesOf({
      unreadable: [unreadable({ kind: 'pose', id: 'bad', name: 'Bad' }, { code: 'damaged-record' })],
      deleted: [{ number: 3, deletedAt, object: unreadable({ kind: 'pose', id: 'torn', name: 'Torn' }, { code: 'damaged-record' }) }, { number: 2, deletedAt, object: newer }, { number: 1, deletedAt, object: older }],
    });
    const members = membersOf([pose('palm'), pose('bad'), pose('crow'), pose('palm', older.hash), pose('torn')], shelves);
    expect(members.map(facts)).toEqual([
      ['deleted', 'Palm, later', undefined], ['unreadable', 'Bad', undefined], ['missing', 'crow', undefined], ['missing', 'palm', undefined], ['deleted', 'Torn', undefined],
    ]);
    expect(members[0]).toMatchObject({ deleted: { number: 2 } });
  });
});

describe('what can go into a collection', () => {
  const shelves = async (): Promise<Shelves> => shelvesOf({
    objects: [await stored(poseText('palm', 'Palm'), 1), await stored(poseText('tadasana', 'My mountain'), 2), await stored(sheetText('monday', 'Monday', ['tree', 'warrior']), 3)],
  });

  it('is everything of its kind, the own ones first, and each id once', async () => {
    const asanas = candidatesOf('pose', await shelves());
    expect(asanas.own.map(({ name }) => name)).toEqual(['My mountain', 'Palm']);
    expect(asanas.library.some(({ item }) => item.id === 'tadasana')).toBe(false);
    const { found } = findCandidates('', asanas);
    expect(found.slice(0, 2).map(({ name }) => name)).toEqual(['My mountain', 'Palm']);
    expect(new Set(found.map(({ item }) => itemKey(item))).size).toBe(found.length);
    const sheets = candidatesOf('sheet', await shelves());
    expect(sheets.own.map(({ name }) => name)).toEqual(['Monday']);
    expect(sheets.library.map(({ item }) => item.id)).toContain('hatha-beginner');
  });

  it('is found by its name, and a near name is offered', async () => {
    const asanas = candidatesOf('pose', await shelves());
    expect(findCandidates('palm', asanas).found[0]?.name).toBe('Palm');
    const { found, closest } = findCandidates('utkatasanna', asanas);
    expect([found.length > 0, closest.length > 0]).toContain(true);
    expect(findCandidates('xqzxqzxqz', asanas).found).toEqual([]);
  });
});
