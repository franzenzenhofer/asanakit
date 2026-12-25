import { expect, test } from 'vitest';

let answered = false;

test('a test that only calculates leaves something waiting', () => {
  setImmediate(() => { answered = true; });
  expect(answered).toBe(false);
});

test('and before the next one begins, the worker has seen to it', () => {
  expect(answered).toBe(true);
});
