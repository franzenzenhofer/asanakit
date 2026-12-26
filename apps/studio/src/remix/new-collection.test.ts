import { expect, it } from 'vitest';
import { checkedCollection } from '../engine/documents.js';
import { newCollection } from './new-collection.js';

it('a new collection is empty and valid, and has an id of its own', () => {
  const [one, other] = [newCollection(), newCollection()];
  expect(checkedCollection(one.text)).toMatchObject({ name: 'New collection', items: [] });
  expect(one.document.id).not.toBe(other.document.id);
});
