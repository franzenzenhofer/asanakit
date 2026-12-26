import { expect, it } from 'vitest';
import { inPortions } from './portions.js';

const busy = (milliseconds: number): void => {
  const end = performance.now() + milliseconds;
  while (performance.now() < end);
};

it('makes everything, in its order', async () => {
  expect(await inPortions([1, 2, 3], (n) => n * 2)).toEqual([2, 4, 6]);
  expect(await inPortions([], () => 1)).toEqual([]);
});

it('lets others go on after a while', async () => {
  const seen: string[] = [];
  setTimeout(() => seen.push('a finger'));
  await inPortions(['one', 'two', 'three', 'four'], (name) => {
    busy(12);
    seen.push(name);
  });
  expect(seen).toHaveLength(5);
  expect(seen.at(-1)).not.toBe('a finger');
});

it('an error of one ends it', async () => {
  await expect(inPortions([1], () => { throw new Error('broken'); })).rejects.toThrow('broken');
});
