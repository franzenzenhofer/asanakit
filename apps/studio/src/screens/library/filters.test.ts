import { describe, expect, it } from 'vitest';
import { LIBRARY_FAMILIES, libraryPoses } from '../../engine/library.js';
import { LEVELS, NO_FILTERS, passes, passesOwn, SHELVES, YOURS } from './filters.js';
import { damagedWords, filterWords } from './words.js';

describe('the filters', () => {
  const seated = { family: 'seated', difficulty: 2 };

  it('let everything of the Library through until something is chosen', () => {
    expect(passes(NO_FILTERS, seated)).toBe(true);
    expect(passes(NO_FILTERS, {})).toBe(true);
  });

  it('count together', () => {
    expect(passes({ shelf: 'seated', level: '2' }, seated)).toBe(true);
    expect(passes({ shelf: 'seated', level: '3' }, seated)).toBe(false);
    expect(passes({ shelf: 'twist', level: '2' }, seated)).toBe(false);
  });

  it('leave out what has no family or level', () => {
    expect(passes({ shelf: 'seated', level: 'all' }, {})).toBe(false);
    expect(passes({ shelf: 'all', level: '1' }, {})).toBe(false);
  });

  it('have a shelf for own asanas, whatever their level, and nothing of the Library on it', () => {
    expect(passes({ shelf: YOURS, level: 'all' }, seated)).toBe(false);
    expect(passesOwn({ shelf: YOURS, level: '5' }, seated)).toBe(true);
    expect(passesOwn({ shelf: 'seated', level: '5' }, seated)).toBe(false);
  });
});

describe('the chips', () => {
  it('are everything, the own ones, and every family that has an asana', () => {
    expect(SHELVES.map(({ value }) => value)).toEqual(['all', 'yours', ...LIBRARY_FAMILIES]);
    expect(new Set(libraryPoses().map(({ pose }) => pose.family))).toEqual(new Set(LIBRARY_FAMILIES));
  });

  it('are named as a teacher says it', () => {
    const words = SHELVES.map(({ label }) => label);
    expect(words).toEqual(expect.arrayContaining(['All', 'Yours', 'Standing', 'Twists', 'Backbends', 'Arm balances', 'Core']));
    expect(LEVELS.map(({ label }) => label)).toEqual(['All levels', 'Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5']);
  });

  it('are said in one line once they are away', () => {
    expect(filterWords(NO_FILTERS)).toBeUndefined();
    expect(filterWords({ shelf: 'forward-fold', level: 'all' })).toBe('Forward folds');
    expect(filterWords({ shelf: 'supine', level: '5' })).toBe('Supine, Level 5');
    expect(filterWords({ shelf: YOURS, level: '5' })).toBe('Yours');
  });
});

it('damaged own asanas are counted', () => {
  expect(damagedWords(1)).toBe('One of your own asanas is damaged and cannot be searched. Home says more.');
  expect(damagedWords(3)).toBe('3 of your own asanas are damaged and cannot be searched. Home says more.');
});
