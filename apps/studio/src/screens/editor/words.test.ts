import { expect, it } from 'vitest';
import { draftFaultWords, inSheetWords, sideWords, takeFromWords } from './words.js';

it('says which side is shown, and why an asana without sides cannot be mirrored', () => {
  expect(sideWords({ isSided: true, shows: 'left' })).toBe('This is the left side.');
  expect(sideWords({ isSided: true, shows: undefined })).toBe('');
  expect(sideWords({ isSided: false, shows: undefined })).toBe('Left and right are alike in this asana.');
});

it('says what is taken from the asana that is tapped', () => {
  expect(takeFromWords('arms')).toBe('Take the arms from');
  expect(takeFromWords('upper-body')).toBe('Take the upper body from');
});

it('says where the asana of a step is', () => {
  expect(inSheetWords('Flow', [2, 3])).toBe("In 'Flow', steps 2 and 3");
});

it('says why a draft is only on the page', () => {
  expect(draftFaultWords({ code: 'gone', object: { kind: 'draft', id: 'tree', name: 'Tree' } })).toBe('Another tab has saved or discarded this draft. What you see here is only on this page.');
  expect(draftFaultWords({ code: 'storage-full' })).toBe('Your last changes are only on this page. This device has no room left for Studio. Make room, then try again.');
});
