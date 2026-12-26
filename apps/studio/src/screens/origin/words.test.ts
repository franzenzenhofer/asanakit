import { describe, expect, it } from 'vitest';
import { madeWords, placeWords, sameWords, sideWords } from './words.js';

const NOW = new Date(2026, 11, 26, 12);
const at = (month: number, day: number): string => new Date(2026, month, day, 9).toISOString();

describe('the line of an object in its own trail', () => {
  it.each([
    [{ owner: 'made-here', since: at(11, 26) }, 'Made here today'],
    [{ owner: 'made-here', since: at(10, 3), by: 'Ada' }, 'Made here on 3 November. By Ada'],
    [{ owner: 'received', since: at(11, 25), by: 'Ada' }, 'Received yesterday. By Ada'],
    [{ owner: 'library' }, 'asanakit library'],
  ] as const)('%j', (made, words) => {
    expect(madeWords(made, NOW)).toBe(words);
  });
});

it('a parent says who made it and where it is', () => {
  expect(placeWords({ place: 'library' })).toBe('asanakit library');
  expect(placeWords({ place: 'my-work', by: 'Ada' })).toBe('In My work. By Ada');
  expect(placeWords({ place: 'away', by: 'Ada' })).toBe('Not on this device. By Ada');
});

it('the second figure says whose it is', () => {
  expect([sideWords('made-here'), sideWords('received'), sideWords('library')]).toEqual(['Mine', 'Shared with you', 'In the Library']);
});

it('without a difference it says so, and does not forget another name', () => {
  expect(sameWords({ name: 'Tree', original: 'Tree' })).toBe("Nothing is different from 'Tree'.");
  expect(sameWords({ name: 'Mine', original: 'Tree' })).toBe("Only the name is different from 'Tree'.");
});
