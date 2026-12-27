import { expect, test } from 'vitest';
import { isWholePath } from './path-data.js';

test.each([
  '', ' \n', 'M0 0', 'M0,0L10,10', 'm0 0 10 10 20 20z', 'M 0 0 H 1 V 2 h-1v-2 Z M1 1', 'M.5.5-1-1', 'M1e3-2E-2', 'M0 0C1 2 3 4 5 6 1 2 3 4 5 6S1 2 3 4Q1 2 3 4T5 6',
  'M0 0A1 1 0 0 1 9 9', 'M0 0a1 1 0 01 9 9', 'M0 0a1,1,0,0,1.5.5', '  M0 0 L 1 , 1 ',
])('whole: %j', (d) => {
  expect(isWholePath(d)).toBe(true);
});

test.each([
  'M', 'M0', 'M0 0 L10 10 L5', 'M0 0 L10 10 20', 'M0 0 L', 'M0 0 C1 2 3 4 5', 'M0 0 Q1 2 3 4 5', 'L0 0', '0 0', 'M0 0,', 'M0 0 L1,1,', 'M0,,0', 'M0 0 L1,1,Z', 'M,0 0',
  'M0 0 Z5', 'M0 0A1 1 0 2 1 9 9', 'M0 0 L1. 1', 'M0 0 L1 NaN', 'M0 0 nonsense', 'M0 0 L1 1 e5', 'M0 0 L1 --1',
])('not whole: %j', (d) => {
  expect(isWholePath(d)).toBe(false);
});

test('a long path is read in one go', () => {
  expect(isWholePath(`M0 0${'L1.5 2'.repeat(200_000)}`)).toBe(true);
});
