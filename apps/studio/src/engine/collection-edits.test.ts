import { describe, expect, it } from 'vitest';
import { poseText } from '../../tests/store-documents.js';
import { addItem, itemCounts, itemKey, placeItem, removeItems, shiftItems, type Collection } from './collection-edits.js';
import { checkedCollection } from './documents.js';

const collectionOf = (...ids: readonly string[]): Collection =>
  ({ asanakit: 3, kind: 'collection', id: 'course', name: 'Course', items: ids.map((id) => ({ kind: 'pose' as const, id })) });
const idsOf = ({ items = [] }: Collection): string => items.map(({ id }) => id).join('');
const keys = (...ids: readonly string[]): ReadonlySet<string> => new Set(ids.map((id) => itemKey({ kind: 'pose', id })));

const ABCD = collectionOf('a', 'b', 'c', 'd');

describe('an edit of a collection', () => {
  it('puts an item at the end, and none twice', () => {
    expect(idsOf(addItem(ABCD, { kind: 'pose', id: 'e' }))).toBe('abcde');
    expect(addItem(ABCD, { kind: 'pose', id: 'b' })).toBe(ABCD);
    expect(addItem(ABCD, { kind: 'sheet', id: 'b' }).items).toHaveLength(5);
    expect(addItem({ asanakit: 3, kind: 'collection', id: 'new', name: 'New' }, { kind: 'pose', id: 'a' }).items).toEqual([{ kind: 'pose', id: 'a' }]);
  });

  it('takes out only what is meant', () => {
    expect(idsOf(removeItems(ABCD, keys('a', 'c')))).toBe('bd');
    expect(removeItems(ABCD, keys('x'))).toBe(ABCD);
  });

  it.each([
    [0, 0, 'abcd'], [0, 1, 'bacd'], [0, 3, 'bcda'], [3, 0, 'dabc'], [2, 1, 'acbd'], [9, 0, 'abcd'],
  ])('puts the item %i into the place %i', (from, to, order) => {
    expect(idsOf(placeItem(ABCD, from, to))).toBe(order);
  });

  it('is the same collection when it is dropped where it was', () => {
    expect(placeItem(ABCD, 1, 1)).toBe(ABCD);
  });

  it.each([
    [['b'], 'up', 'bacd'], [['b'], 'down', 'acbd'], [['a'], 'up', 'abcd'], [['d'], 'down', 'abcd'],
    // Several keep their order, and those that stand at the edge already wait there for the others.
    [['b', 'c'], 'up', 'bcad'], [['a', 'c'], 'up', 'acbd'], [['b', 'd'], 'down', 'acbd'], [['a', 'b'], 'up', 'abcd'], [['b', 'c'], 'down', 'adbc'],
  ] as const)('moves %j one place %s', (ids, way, order) => {
    expect(idsOf(shiftItems(ABCD, keys(...ids), way))).toBe(order);
  });

  it('is the same collection when nothing can move', () => {
    expect(shiftItems(ABCD, keys('a', 'b'), 'up')).toBe(ABCD);
  });

  it('counts its sheets and its asanas', () => {
    expect(itemCounts(addItem(ABCD, { kind: 'sheet', id: 's' }))).toEqual({ sheets: 1, asanas: 4 });
    expect(itemCounts({})).toEqual({ sheets: 0, asanas: 0 });
  });
});

it('a text of something else is no collection', () => {
  expect(() => checkedCollection(poseText('tree', 'Tree'))).toThrow('"tree" is no collection');
});
