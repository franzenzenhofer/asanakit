import { describe, expect, it } from 'vitest';
import type { SaveRow } from '../../remix/save-list.js';
import { replacedWords, rowWords, savedWords } from './words.js';

const sheets = (names: readonly string[]): readonly { readonly id: string; readonly name: string }[] => names.map((name) => ({ id: name, name }));

describe('what a Save has done', () => {
  it.each([
    [['General'], [], 'Saved to General.'],
    [['Tuesday beginners', 'General'], [], 'Saved to Tuesday beginners and 1 more.'],
    [[], ['A', 'B', 'C'], 'Taken out of A and 2 more.'],
    [['A'], ['B'], 'Saved to A. Taken out of B.'],
    [[], [], 'Saved under Asanas, Your variations.'],
  ])('into %j and out of %j', (into, outOf, words) => {
    expect(savedWords({ into: sheets(into), outOf: sheets(outOf) })).toBe(words);
  });
});

it('one tap names each asana that had to go once, and says nothing when there is none', () => {
  expect(replacedWords([])).toBe('');
  expect(replacedWords(['Warrior II', 'Warrior II', 'Easy warrior'])).toBe(' It takes the place of Warrior II and Easy warrior there.');
});

describe('a row of the list', () => {
  const row: SaveRow = { key: 'a', does: 'shows', name: 'Tree Pose', places: [], numbers: [8], hasNote: false };

  it.each<[Partial<SaveRow>, string | undefined]>([
    [{}, 'Step 8'],
    [{ numbers: [3, 4], hasNote: true }, 'Steps 3 and 4, with your note'],
    [{ does: 'replaces' }, 'Replaces Tree Pose, step 8'],
    [{ does: 'replaces', hasNote: true }, 'Replaces Tree Pose, step 8, with your note'],
    [{ does: 'adds', numbers: [] }, undefined],
  ])('with %j', (change, words) => {
    expect(rowWords({ ...row, ...change })).toBe(words);
  });
});
