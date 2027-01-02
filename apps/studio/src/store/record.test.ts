import { expect, it } from 'vitest';
import { mixedSheetText, poseText, sheetText, variationText } from '../../tests/store-documents.js';
import { StoreError } from './faults.js';
import { isReadable, isSameState, isUnreadable, readRecord, versionOf, type StoredObject } from './record.js';

const HASH = `sha256:${'0'.repeat(64)}`;

const WHOLE = {
  kind: 'pose', id: 'tree', name: 'Tree', text: poseText('tree', 'Tree'), hash: HASH, earlierHashes: [HASH],
  createdAt: '2026-01-01T08:00:00.000Z', changedAt: '2026-12-25T18:30:00.000Z', origin: 'received',
};

it('a whole record is the object', () => {
  const object = readRecord(WHOLE);
  expect(object).toBe(WHOLE);
  expect(isReadable(readRecord({ ...WHOLE, declined: ['one'] }))).toBe(true);
  expect([isReadable(object), isUnreadable(object)]).toEqual([true, false]);
});

it.each([
  ['a hash is none', { hash: 'none' }, 'damaged-record'],
  ['the hash is a number', { hash: 7 }, 'damaged-record'],
  ['a date is a number', { changedAt: 7 }, 'damaged-record'],
  ['the origin is unknown', { origin: 'found' }, 'damaged-record'],
  ['the answers to newer drawings are one text', { declined: 'one' }, 'damaged-record'],
  ['an answer to a newer drawing is a number', { declined: [7] }, 'damaged-record'],
  ['the kind is unknown', { kind: 'recipe' }, 'damaged-record'],
  ['the text is another document', { text: poseText('palm', 'Palm') }, 'contradicts-text'],
  ['the text is another format', { text: WHOLE.text.replace('asanakit: 4', 'asanakit: 3') }, 'format'],
])('a record in which %s keeps its text and says why it cannot be read', (_, changes, code) => {
  const stored = { ...WHOLE, ...changes };
  const object = readRecord(stored);
  expect(object).toMatchObject({ id: 'tree', name: 'Tree', text: stored.text, stored, why: { code } });
  expect([isReadable(object), isUnreadable(object)]).toEqual([false, true]);
});

it('a variation is read without looking for its base, which the record holds', () => {
  const text = variationText('tree', 'Tree', { base: 'palm', hash: HASH });
  const stored = { ...WHOLE, text, base: poseText('palm', 'Palm') };
  expect(readRecord(stored)).toBe(stored);
  expect(readRecord({ ...WHOLE, text })).toMatchObject({ text, why: { code: 'damaged-record' } });
  expect(readRecord({ ...WHOLE, base: 7 })).toMatchObject({ why: { code: 'damaged-record' } });
});

it('a sheet with a variation in it is read only with its bases, and another one only without', () => {
  const bases = [poseText('tree', 'Tree')];
  const mixed = { ...WHOLE, kind: 'sheet', id: 'mixed', name: 'Mixed', text: mixedSheetText({ pin: HASH, base: HASH }) };
  const damaged = { why: { code: 'damaged-record' } };
  expect(readRecord({ ...mixed, bases })).toMatchObject({ bases });
  expect([mixed, { ...mixed, bases: bases[0] }, { ...mixed, bases: [7] }, { ...mixed, bases, base: bases[0] }].map(readRecord)).toMatchObject([damaged, damaged, damaged, damaged]);
  const plain = { ...mixed, id: 'plain', name: 'Plain', text: sheetText('plain', 'Plain', ['tree', 'warrior']) };
  expect(readRecord(plain)).toBe(plain);
  expect(readRecord({ ...plain, bases })).toMatchObject(damaged);
});

it('a record without a name and without a text is still reported', () => {
  const stored = { ...WHOLE, name: null, text: 7 };
  expect(readRecord(stored)).toEqual({ kind: 'pose', id: 'tree', stored, why: { code: 'damaged-record' } });
});

it('an error of the store tells a developer what it is about', () => {
  expect(new StoreError({ code: 'gone', object: { kind: 'pose', id: 'tree' } }).message).toBe('object store: gone (pose tree)');
  expect(new StoreError({ code: 'storage-full' }).message).toBe('object store: storage-full');
});

it('a version has everything of the record but what belongs to the object as a whole', () => {
  const { kind, id, name, text, hash, changedAt, origin } = WHOLE;
  const stored = { ...WHOLE, base: 'one', bases: ['two'], declined: ['three'] } as StoredObject;
  expect(versionOf(stored)).toEqual({ kind, id, name, text, hash, changedAt, origin, base: 'one', bases: ['two'] });
});

it('two states are the same when they say the same and belong to the same person, whenever they were', () => {
  const one = versionOf(readRecord(WHOLE) as StoredObject);
  expect(isSameState(one, { ...one, changedAt: '2027-01-01T08:00:00.000Z' })).toBe(true);
  expect(isSameState(one, { ...one, text: poseText('tree', 'Oak') })).toBe(false);
  expect(isSameState(one, { ...one, origin: 'made-here' })).toBe(false);
});
