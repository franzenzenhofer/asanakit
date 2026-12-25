import { describe, expect, it } from 'vitest';
import { readAmount, stepAmount } from './amount.js';

const breaths = { min: 1, max: 60, step: 1 };
const seconds = { min: 5, max: 600, step: 5 };

describe('one tap on minus or plus', () => {
  it.each([
    [5, 'more', breaths, 6],
    [5, 'less', breaths, 4],
    [60, 'more', breaths, 60],
    [1, 'less', breaths, 1],
    [90, 'more', seconds, 95],
    [598, 'more', seconds, 600],
    [7, 'less', seconds, 5],
  ] as const)('%i, %s', (amount, direction, limits, after) => {
    expect(stepAmount(amount, direction, limits)).toBe(after);
  });
});

describe('a typed amount', () => {
  it('counts as it was typed, also between two steps', () => {
    expect(readAmount('12', breaths)).toBe(12);
    expect(readAmount(' 92 ', seconds)).toBe(92);
  });

  it('outside the limits becomes the nearest one', () => {
    expect(readAmount('0', breaths)).toBe(1);
    expect(readAmount('1000', seconds)).toBe(600);
  });

  it.each(['', ' ', 'five', '5 breaths', '1.5', '-3'])('"%s" is no amount', (text) => {
    expect(readAmount(text, breaths)).toBeUndefined();
  });
});
