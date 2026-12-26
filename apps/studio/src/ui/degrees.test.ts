import { describe, expect, it } from 'vitest';
import { readDegrees } from './degrees.js';

const LIMITS = { min: -360, max: 360 };

describe('typed degrees', () => {
  it.each([['40', 40], ['-12.5', -12.5], [' 0 ', 0], ['400', 360], ['-999', -360]])('%j is %d', (text, degrees) => {
    expect(readDegrees(text, LIMITS)).toBe(degrees);
  });

  it.each(['', '  ', 'forty', '-', 'Infinity'])('%j is no number', (text) => {
    expect(readDegrees(text, LIMITS)).toBeUndefined();
  });
});
