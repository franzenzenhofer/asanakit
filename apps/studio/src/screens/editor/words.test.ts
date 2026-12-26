import { expect, it } from 'vitest';
import { sideWords, takeFromWords } from './words.js';

it('says which side is shown, and why an asana without sides cannot be mirrored', () => {
  expect(sideWords({ isSided: true, shows: 'left' })).toBe('This is the left side.');
  expect(sideWords({ isSided: true, shows: undefined })).toBe('');
  expect(sideWords({ isSided: false, shows: undefined })).toBe('Left and right are alike in this asana.');
});

it('says what is taken from the asana that is tapped', () => {
  expect(takeFromWords('arms')).toBe('Take the arms from');
  expect(takeFromWords('upper-body')).toBe('Take the upper body from');
});
