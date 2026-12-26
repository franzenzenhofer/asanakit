import { describe, expect, it } from 'vitest';
import { poseText } from '../../tests/store-documents.js';
import type { Collection } from '../engine/collection-edits.js';
import { checkedCollection, checkedDocument } from '../engine/documents.js';
import { receive } from '../engine/received.js';
import { decide, type Decision, type Incoming, type Item } from './import.js';
import { planAll, type Planned } from './import-all.js';

const COURSE = 'asanakit: 3\nkind: collection\nid: course\nname: Course\nitems: [{ kind: pose, id: tree }, { kind: pose, id: palm }]\n';

const itemOf = async (text: string, decision?: Decision): Promise<Item> => {
  const received = await receive(text);
  if ('fault' in received) throw new Error(received.fault.code);
  const { kind, id, name } = checkedDocument(text);
  const incoming: Incoming = { kind, ...received, earlierHashes: [], from: 'somebody', origin: 'received' };
  return { kind, id, name, incoming, decision: decision ?? decide(incoming, { own: undefined, library: undefined }) };
};

const storedIn = ({ change }: Planned): Collection => {
  if (change === undefined || !('text' in change)) throw new Error('nothing is stored');
  return checkedCollection(change.text);
};

const planned = async (items: readonly Item[]): Promise<readonly Planned[]> => planAll(items, () => undefined);

describe('a collection that comes with what is in it', () => {
  it('is stored letter by letter when everything keeps its id', async () => {
    const [course] = await planned([await itemOf(COURSE), await itemOf(poseText('tree', 'Tree')), await itemOf(poseText('palm', 'Palm'))]);
    expect(course).toEqual({ outcome: 'added', change: { do: 'add', text: COURSE, origin: 'received', earlierHashes: [] } });
  });

  it('names the one that is kept beside another, wherever the two stand in the file, and knows its own first content', async () => {
    const course = await itemOf(COURSE);
    const [tree, stored] = await planned([await itemOf(poseText('tree', 'Tree'), { way: 'add-beside' }), course, await itemOf(poseText('palm', 'Palm'))]);
    const kept = tree?.change;
    if (stored === undefined || kept === undefined || !('text' in kept)) throw new Error('nothing is planned');
    const { id } = checkedDocument(kept.text);
    expect(id).not.toBe('tree');
    expect(storedIn(stored).items).toEqual([{ kind: 'pose', id }, { kind: 'pose', id: 'palm' }]);
    // So the same file is known as an old one when it comes again.
    expect(stored.change).toMatchObject({ earlierHashes: [course.incoming.hash] });
  });

  it('goes on meaning another version than the one that is kept beside, and says so in its first letters', async () => {
    const pinned = COURSE.replace('id: tree', `id: tree, hash: "sha256:${'0'.repeat(64)}"`);
    const [, stored] = await planned([await itemOf(poseText('tree', 'Tree'), { way: 'add-beside' }), await itemOf(pinned)]);
    expect(stored?.change).toMatchObject({ text: pinned });
  });

  it('means the one that is kept beside when it said that version', async () => {
    const tree = await itemOf(poseText('tree', 'Tree'), { way: 'add-beside' });
    const [kept, stored] = await planned([tree, await itemOf(COURSE.replace('id: tree', `id: tree, hash: "${tree.incoming.hash}"`))]);
    if (stored === undefined || kept?.change === undefined || !('text' in kept.change)) throw new Error('nothing is planned');
    const { id } = checkedDocument(kept.change.text);
    expect(storedIn(stored).items).toEqual([{ kind: 'pose', id }, { kind: 'pose', id: 'palm' }]);
  });

  it('that is kept beside another one itself names the right ones too', async () => {
    const [tree, stored] = await planned([await itemOf(poseText('tree', 'Tree'), { way: 'add-beside' }), await itemOf(COURSE, { way: 'add-beside' })]);
    if (stored === undefined || tree?.change === undefined || !('text' in tree.change)) throw new Error('nothing is planned');
    expect(storedIn(stored)).toMatchObject({ name: 'Course (received)', items: [{ id: checkedDocument(tree.change.text).id }, { id: 'palm' }] });
  });

  it('names mine where mine is kept, and stays as it is when it is left out', async () => {
    const same: Decision = { way: 'skip', why: 'same', place: 'my-work' };
    const [tree, course] = await planned([await itemOf(poseText('tree', 'Tree'), same), await itemOf(COURSE)]);
    expect(tree).toEqual({ outcome: 'left' });
    expect(course?.change).toMatchObject({ text: COURSE });
    expect(await planned([await itemOf(poseText('tree', 'Tree'), { way: 'add-beside' }), await itemOf(COURSE, same)])).toMatchObject([{ outcome: 'beside' }, { outcome: 'left' }]);
  });
});
