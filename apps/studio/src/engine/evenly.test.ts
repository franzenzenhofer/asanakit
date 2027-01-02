import { expect, it } from 'vitest';
import { evenly } from './evenly.js';

it('takes from all over a list, and a short one whole', () => {
  expect(evenly([1, 2, 3, 4, 5, 6, 7, 8], 4)).toEqual([2, 4, 6, 8]);
  expect(evenly([1, 2, 3, 4, 5], 4)).toEqual([1, 2, 4, 5]);
  expect(evenly([1, 2], 4)).toEqual([1, 2]);
  expect(evenly([], 4)).toEqual([]);
});
