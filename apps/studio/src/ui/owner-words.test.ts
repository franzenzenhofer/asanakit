import { expect, it } from 'vitest';
import { ownerWords, type Marked } from './owner-words.js';

const sheet = { kind: 'sheet', origin: 'made-here', name: 'Tuesday' } as const;

it.each<[string, Marked, string | undefined, string | undefined]>([
  ['what nobody has saved', 'draft', 'Not finished', 'Not finished'],
  ['the Library', { kind: 'pose', origin: 'library', name: 'Tree Pose' }, undefined, undefined],
  ['what somebody sent', { ...sheet, origin: 'received', from: 'Flow' }, 'Shared with you', 'Shared with you'],
  ['an own asana', { kind: 'pose', origin: 'made-here', name: 'Tree Pose', from: 'Tree Pose' }, 'Your variation', 'Yours'],
  ['an own sheet', sheet, 'Your sheet', 'Yours'],
  ['an own collection', { ...sheet, kind: 'collection' }, 'Your collection', 'Yours'],
  ['a copy with a name of its own', { ...sheet, from: 'Sun Salutation A' }, 'Your copy of Sun Salutation A', 'Yours'],
  ['a copy of a copy', { ...sheet, from: 'Your copy of Sun Salutation A' }, 'Your copy of Sun Salutation A', 'Yours'],
  ['a copy whose title says it', { ...sheet, name: 'Your copy of Sun Salutation A 2', from: 'Sun Salutation A' }, 'Your sheet', 'Yours'],
])('%s', (_what, marked, full, short) => {
  expect([ownerWords(marked, 'full'), ownerWords(marked, 'short')]).toEqual([full, short]);
});
