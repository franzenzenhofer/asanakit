import { describe, expect, it } from 'vitest';
import type { SaveRow, SaveSheet } from '../../remix/save-list.js';
import { notSavedWords, rowWords, savedWords, sheetWords } from './words.js';

const sheets = (names: readonly string[]): readonly { readonly id: string; readonly name: string }[] => names.map((name) => ({ id: name, name }));

describe('what a Save has done', () => {
  it.each([
    [['General'], [], 'Saved to General.'],
    [['Tuesday beginners', 'General'], [], 'Saved to Tuesday beginners and 1 more.'],
    [[], ['A', 'B', 'C'], 'Taken out of A and 2 more.'],
    [['A'], ['B'], 'Saved to A. Taken out of B.'],
    [['Your copy of Hatha Beginner Flow'], [], 'Saved to your copy of Hatha Beginner Flow.'],
    [['Yoga on Tuesday'], ['Your copy of Sun Salutation A'], 'Saved to Yoga on Tuesday. Taken out of your copy of Sun Salutation A.'],
    [[], [], 'Saved under Asanas, Your variations.'],
  ])('into %j and out of %j', (into, outOf, words) => {
    expect(savedWords({ into: sheets(into), outOf: sheets(outOf) })).toBe(words);
  });
});

describe('a row of the list', () => {
  const row: SaveRow = { key: 'a', does: 'shows', name: 'Tree Pose', places: [], numbers: [8], hasNote: false };

  it.each<[Partial<SaveRow>, string | undefined]>([
    [{}, 'Step 8'],
    [{ numbers: [3, 4], hasNote: true }, 'Steps 3 and 4, with your note'],
    [{ does: 'replaces' }, 'Replaces Tree Pose, step 8'],
    [{ does: 'replaces', hasNote: true }, 'Replaces Tree Pose, step 8, with your note'],
    [{ does: 'adds', numbers: [] }, undefined],
    [{ does: 'brings' }, undefined],
  ])('with %j', (change, words) => {
    expect(rowWords({ ...row, ...change })).toBe(words);
  });
});

describe('below the name of a sheet', () => {
  const row: SaveRow = { key: 'a', does: 'replaces', name: 'Tree Pose', places: [], numbers: [8], hasNote: false };
  const sheet: SaveSheet = { id: 'copy', name: 'Your copy of Sun Salutation A', source: { text: '' }, rows: [row] };

  it('a copy of a series says that it is made, and what it replaces', () => {
    expect(sheetWords(sheet)).toBe('Makes your copy of the series. Replaces Tree Pose, step 8');
    expect(sheetWords({ ...sheet, rows: [{ ...row, does: 'brings' }] })).toBe('Makes your copy of the series');
  });

  it('General says nothing where the asana is in it, unless a note of the teacher would go too', () => {
    const general: SaveSheet = { ...sheet, id: 'general', was: {} as never };
    expect(sheetWords({ ...general, rows: [{ ...row, does: 'shows' }] })).toBeUndefined();
    expect(sheetWords({ ...general, rows: [{ ...row, does: 'shows', hasNote: true }] })).toBe('With your note');
    expect(sheetWords(general)).toBe('Replaces Tree Pose, step 8');
  });

  it('General and a sheet that is there say only what happens in them', () => {
    expect(sheetWords({ ...sheet, id: 'general', rows: [{ ...row, does: 'adds' }] })).toBeUndefined();
    expect(sheetWords({ ...sheet, was: {} as never })).toBe('Replaces Tree Pose, step 8');
  });
});

it('a fault says that the ticks are still there only where the list was read again', () => {
  const object = { kind: 'sheet', id: 'tuesday', name: 'Tuesday' };
  expect(notSavedWords({ code: 'changed-elsewhere', object })).toBe("'Tuesday' was changed in another tab meanwhile, so nothing was changed here. The list shows it as it is now, and your ticks are still there.");
  expect(notSavedWords({ code: 'gone', object })).toContain('your ticks are still there');
  expect(notSavedWords({ code: 'storage-full' })).toBe('This device has no room left for Studio, so nothing was changed.');
});
