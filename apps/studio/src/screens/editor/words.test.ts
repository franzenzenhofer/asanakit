import { expect, it } from 'vitest';
import { sideWords } from './words.js';

it('says which side is shown, and why an asana without sides cannot be mirrored', () => {
  expect(sideWords({ isSided: true, shows: 'left' })).toBe('This is the left side.');
  expect(sideWords({ isSided: true, shows: undefined })).toBe('');
  expect(sideWords({ isSided: false, shows: undefined })).toBe('Left and right are alike in this asana.');
});
