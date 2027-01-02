import { expect, it } from 'vitest';
import { draftOf } from '../../../tests/drafts.js';
import { stance } from '../../../tests/save-documents.js';
import { draftsPlanWords, draftsResultWords, endWords, onlyNewWords } from './draft-words.js';

const draft = await draftOf({ text: stance(10) }, 40, { isMine: true });
const other = { ...draft, name: 'Tree' };

it('says which drafts come, which stay as they are here, and that the file has the rest', () => {
  expect(draftsPlanWords({ comes: [], kept: [], unreadable: 0 })).toEqual([]);
  expect(draftsPlanWords({ comes: [draft], kept: [other], unreadable: 1 })).toEqual([
    "1 draft comes with it: 'Short stance'.", "This device keeps its own draft of 'Tree'. The backup has another one.",
    '1 draft in this backup cannot be read and is left out. The file has it as stored, so keep the file.',
  ]);
  expect(draftsPlanWords({ comes: [draft, other], kept: [draft, other], unreadable: 2 })).toEqual([
    "2 drafts come with it: 'Short stance', 'Tree'.", "This device keeps its own drafts of 'Short stance', 'Tree'. The backup has others.",
    '2 drafts in this backup cannot be read and are left out. The file has them as stored, so keep the file.',
  ]);
});

it('says what came, and what alone is new', () => {
  expect([0, 1, 2].map(draftsResultWords)).toEqual([[], ['1 draft is here too.'], ['2 drafts are here too.']]);
  expect(onlyNewWords({ settings: true, drafts: false })).toBe('Only the settings are new here.');
  expect(onlyNewWords({ settings: false, drafts: true })).toBe('Only the drafts are new here.');
  expect(onlyNewWords({ settings: true, drafts: true })).toBe('Only the settings and the drafts are new here.');
});

it('ends with what was stored, and never says that nothing was when drafts came', () => {
  expect(endWords(['left'], [])).toBe('Nothing was changed.');
  expect(endWords(['left'], ['1 draft is here too.'])).toBe('1 draft is here too.');
  expect(endWords(['added', 'left'], ['1 draft is here too.'])).toBe('1 added, 1 left as it was. 1 draft is here too.');
});
