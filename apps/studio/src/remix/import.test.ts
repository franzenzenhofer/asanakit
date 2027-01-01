import { describe, expect, it } from 'vitest';
import { mine, poseText } from '../../tests/store-documents.js';
import { checkedDocument } from '../engine/documents.js';
import { receive } from '../engine/received.js';
import { prepare, recordAfter, type Change, type Draft } from '../store/change.js';
import { unreadable, type StoredObject } from '../store/record.js';
import { INITIAL_SETTINGS } from '../engine/settings.js';
import { generalSheet } from './general.js';
import { changeFor, chosenFor, decide, outcomeOf, type Choice, type Decision, type Incoming } from './import.js';

const NOW = '2026-12-25T18:30:00.000Z';

/** What the store would hold after this change, by its own rules. */
const after = async (change: Change, before?: StoredObject): Promise<StoredObject> => {
  const [step] = await prepare([change], []);
  if (step?.do !== 'write') throw new Error('nothing is written');
  return recordAfter(step, before, NOW);
};
const kept = (draft: Draft): Promise<StoredObject> => after({ do: 'add', ...draft });

const arriving = async (text: string, rest: Partial<Incoming> = {}): Promise<Incoming> => {
  const received = await receive(text);
  if ('fault' in received) throw new Error(received.fault.code);
  return { kind: checkedDocument(text).kind, ...received, earlierHashes: [], from: 'somebody', origin: 'received', ...rest };
};

const [FIRST, SECOND] = [poseText('tree', 'Tree', 10), poseText('tree', 'Tree', 20)];
const first = await arriving(FIRST);
const second = await arriving(SECOND);
const own = await kept(mine(FIRST));
const received = await kept({ text: FIRST, origin: 'received' });
const NOTHING = { own: undefined, library: undefined };

const makeOf = (incoming: Incoming, decision: Decision, choice?: Choice): Promise<Change | undefined> => changeFor(incoming, decision, choice);

describe('something that came', () => {
  it('is added when nothing has its id', async () => {
    const decision = decide(first, NOTHING);
    expect(decision).toEqual({ way: 'add' });
    expect(outcomeOf(decision)).toBe('added');
    expect(await makeOf(first, decision)).toEqual({ do: 'add', text: FIRST, origin: 'received', earlierHashes: [] });
  });

  it('is left out when the same is here', async () => {
    const decision = decide(first, { own, library: second.hash });
    expect(decision).toEqual({ way: 'skip', why: 'same', place: 'my-work' });
    expect(outcomeOf(decision)).toBe('left');
    expect(await makeOf(first, decision)).toBeUndefined();
    expect(decide(first, { ...NOTHING, library: first.hash })).toEqual({ way: 'skip', why: 'same', place: 'library' });
  });

  it('is left out when mine was like this before', async () => {
    const changed = await after({ do: 'replace', was: own, ...mine(SECOND) }, own);
    expect(decide(first, { own: changed, library: undefined })).toEqual({ way: 'skip', why: 'older', place: 'my-work' });
  });

  it('replaces one that was received and never changed, or stands beside it', async () => {
    const decision = decide(second, { own: received, library: undefined });
    expect(decision).toEqual({ way: 'ask', question: 'newer', was: received });
    expect(outcomeOf(decision)).toBe('replaced');
    expect(await makeOf(second, decision)).toEqual({ do: 'replace', was: received, text: SECOND, origin: 'received', earlierHashes: [] });
    expect(outcomeOf(decision, 'keep-both')).toBe('beside');
  });

  it('from a backup replaces what the backup knows as earlier, without a question', async () => {
    const backup = await arriving(SECOND, { from: 'backup', origin: 'made-here', earlierHashes: [first.hash] });
    const decision = decide(backup, { own, library: undefined });
    expect(decision).toEqual({ way: 'replace', was: own });
    expect(await makeOf(backup, decision)).toMatchObject({ do: 'replace', origin: 'made-here', earlierHashes: [first.hash] });
    expect(await makeOf(backup, decide(backup, NOTHING))).toMatchObject({ do: 'add', origin: 'made-here', earlierHashes: [first.hash] });
  });

  it('from a backup is again what it was there, made or received', async () => {
    const gift = await arriving(SECOND, { from: 'backup', origin: 'received', earlierHashes: [first.hash] });
    expect(await makeOf(gift, decide(gift, NOTHING))).toMatchObject({ do: 'add', origin: 'received' });
    expect(await makeOf(gift, decide(gift, { own: received, library: undefined }))).toMatchObject({ do: 'replace', origin: 'received' });
  });

  it('and mine have both changed: both are kept until somebody chooses', async () => {
    const decision = decide(second, { own, library: undefined });
    expect(decision).toEqual({ way: 'ask', question: 'both-changed', was: own });
    expect([undefined, 'keep-both', 'keep-mine', 'replace'].map((choice) => outcomeOf(decision, choice as Choice))).toEqual(['beside', 'beside', 'left', 'replaced']);
    expect(await makeOf(second, decision, 'keep-mine')).toBeUndefined();
    // A backup that does not know mine says nothing about which one is newer.
    expect(decide({ ...second, from: 'backup' }, { own: received, library: undefined })).toMatchObject({ question: 'both-changed' });
  });

  it('gets an id, a name and a trail of its own when both are kept', async () => {
    const change = await makeOf(second, decide(second, { own, library: undefined }));
    if (change?.do !== 'add') throw new Error('nothing is added');
    const copy = await kept(change);
    expect(copy).toMatchObject({ name: 'Tree (received)', origin: 'received' });
    expect(copy.id).toMatch(/^tree-received-[a-z2-9]{5}$/);
    expect(checkedDocument(copy.text)).toMatchObject({ figure: { joints: { shinL: 20 } }, derivedFrom: [{ id: 'tree', name: 'Tree', hash: second.hash }] });
  });

  it('leaves mine in the history when theirs is taken', async () => {
    const change = await makeOf(second, decide(second, { own, library: undefined }), 'replace');
    if (change === undefined) throw new Error('nothing is changed');
    const taken = await after(change, own);
    expect(taken).toMatchObject({ id: 'tree', hash: second.hash, earlierHashes: [own.hash], origin: 'received' });
    // So the same file again brings nothing, and neither does the one before.
    expect(decide(second, { own: taken, library: undefined })).toMatchObject({ why: 'same' });
    expect(decide(first, { own: taken, library: undefined })).toMatchObject({ why: 'older' });
  });

  it('stands beside another one of the Library, because that must stay in reach', async () => {
    const decision = decide(first, { ...NOTHING, library: second.hash });
    expect(decision).toEqual({ way: 'add-beside' });
    expect(outcomeOf(decision)).toBe('beside');
    expect(await makeOf(first, decision)).toMatchObject({ do: 'add', origin: 'received' });
  });

  it('touches nothing that cannot be read', () => {
    const object = unreadable({ ...own, name: undefined }, { code: 'damaged-record' });
    expect(decide(second, { own: object, library: undefined })).toEqual({ way: 'skip', why: 'unreadable', object });
  });
});

it('a choice that is no answer to the question any more does not count', () => {
  expect(chosenFor('newer', 'keep-mine')).toBe('replace');
  expect(chosenFor('both-changed', 'keep-mine')).toBe('keep-mine');
});

describe('the General of somebody else', () => {
  const { text } = generalSheet(INITIAL_SETTINGS);
  const renamed = text.replace('name: General', 'name: Hers');

  it('gets an id of its own, whether this teacher has one or not', async () => {
    const hers = await arriving(renamed);
    for (const mineHere of [undefined, await kept(mine(text))]) {
      const decision = decide(hers, { own: mineHere, library: undefined });
      expect(decision).toEqual({ way: 'add-beside' });
      const change = await makeOf(hers, decision);
      expect(change).toMatchObject({ do: 'add', origin: 'received' });
      expect(change !== undefined && 'text' in change && checkedDocument(change.text).id).toMatch(/^hers-received-/);
    }
  });

  it('is left out when it says the same as the one here', async () => {
    expect(decide(await arriving(text), { own: await kept(mine(text)), library: undefined })).toEqual({ way: 'skip', why: 'same', place: 'my-work' });
  });

  it('comes back as the own one from a backup', async () => {
    expect(decide(await arriving(text, { from: 'backup', origin: 'made-here' }), NOTHING)).toEqual({ way: 'add' });
  });
});
