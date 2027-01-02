import { expect, it } from 'vitest';
import { draftOf } from '../../tests/drafts.js';
import { stance } from '../../tests/save-documents.js';
import type { AsanaDraft } from '../store/draft-record.js';
import { planDrafts } from './drafts-import.js';

const draft = await draftOf({ text: stance(10) }, 40, { isMine: true });

const here = (...drafts: readonly AsanaDraft[]): Parameters<typeof planDrafts>[1] => ({ drafts, unreadable: [] });

it('a draft comes to a device that has none of the same asana', () => {
  expect(planDrafts([draft], here())).toEqual({ comes: [draft], kept: [], unreadable: 0 });
});

it('the one on this device stays, and the other is told of only when it says something else', async () => {
  const own = await draftOf({ text: stance(10) }, 60, { isMine: true });
  expect(planDrafts([draft], here(own))).toEqual({ comes: [], kept: [draft], unreadable: 0 });
  expect(planDrafts([draft], here(draft))).toEqual({ comes: [], kept: [], unreadable: 0 });
  const typing = { ...draft, typed: { text: 'half', beside: draft.now.text } };
  expect(planDrafts([typing], here(draft))).toEqual({ comes: [], kept: [typing], unreadable: 0 });
  expect(planDrafts([typing], here(typing))).toEqual({ comes: [], kept: [], unreadable: 0 });
});

it.each([
  ['nothing', undefined], ['another id than its source says', { ...draft, id: 'other' }], ['a text that is no asana', { ...draft, now: { text: 'half' } }],
  ['a place without a step', { ...draft, source: { ...draft.source, at: { sheet: 'tuesday', place: { section: 0 } } } }], ['no time', { ...draft, changedAt: 'soon' }],
  ['a base that is no text', { ...draft, now: { ...draft.now, base: 7 } }], ['no text at all', { ...draft, now: {} }],
  ['typed words without what they were typed beside', { ...draft, typed: { text: 'half' } }], ['a base that the asana does not need', { ...draft, now: { ...draft.now, base: stance(10) } }],
])('a record with %s is counted and left out', (_what, record) => {
  expect(planDrafts([record], here())).toEqual({ comes: [], kept: [], unreadable: 1 });
});

it('the place of a draft that nobody can read here is not free', () => {
  expect(planDrafts([draft], { drafts: [], unreadable: [{ id: draft.id, now: 'damaged' }, null] })).toEqual({ comes: [], kept: [draft], unreadable: 0 });
});

it('of one draft that is there twice the last counts', async () => {
  const later = await draftOf({ text: stance(10) }, 60, { isMine: true });
  expect(planDrafts([draft, later], here())).toEqual({ comes: [later], kept: [], unreadable: 0 });
});
