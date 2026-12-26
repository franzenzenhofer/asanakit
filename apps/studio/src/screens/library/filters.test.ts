import { describe, expect, it } from 'vitest';
import { familyWords, LEVELS, passes } from './filters.js';
import { damagedWords, nothingWords } from './words.js';

describe('the filters', () => {
  const seated = { family: 'seated', difficulty: 2 };

  it('let everything through until something is chosen', () => {
    expect(passes({}, seated)).toBe(true);
    expect(passes({}, {})).toBe(true);
  });

  it('count together', () => {
    expect(passes({ family: 'seated', level: '2' }, seated)).toBe(true);
    expect(passes({ family: 'seated', level: '3' }, seated)).toBe(false);
    expect(passes({ family: 'twist', level: '2' }, seated)).toBe(false);
  });

  it('leave out what has no family or level', () => {
    expect(passes({ family: 'seated' }, {})).toBe(false);
    expect(passes({ level: '1' }, {})).toBe(false);
  });

  it('are named as a teacher reads them', () => {
    expect(familyWords('arm-balance')).toBe('Arm balance');
    expect(LEVELS.map(({ label }) => label)).toEqual(['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5']);
  });
});

describe('an empty index says', () => {
  it('what was searched, as it was typed', () => {
    expect(nothingWords(' xyz ', {})).toBe("Nothing called 'xyz'.");
  });

  it('which filters are the reason', () => {
    expect(nothingWords('boat', { family: 'forward-fold' })).toBe("Nothing called 'boat' in Forward fold.");
    expect(nothingWords('', { family: 'supine', level: '5' })).toBe('No asana in Supine, Level 5.');
  });
});

it('damaged own asanas are counted', () => {
  expect(damagedWords(1)).toBe('One of your own asanas is damaged and cannot be searched. My work says more.');
  expect(damagedWords(3)).toBe('3 of your own asanas are damaged and cannot be searched. My work says more.');
});
