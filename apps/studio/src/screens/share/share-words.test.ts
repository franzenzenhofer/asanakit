import { describe, expect, it } from 'vitest';
import type { Included } from '../../engine/included.js';
import type { Parcel } from '../../share/parcel.js';
import { countsWords, includedRows, readersWords, whyNotWords } from './share-words.js';

const NOTHING: Included = { kind: 'sheet', asanas: 12, own: [], notes: 0, people: [], parents: [], texts: [] };
const FILE = { name: 'monday.sheet.yaml', text: '' };
const LINK = { link: 'https://asanakit.franzai.com/#/i/1.x' };
const TOO_LONG = { fault: { code: 'too-long' } } as const;
const MISSING = { fault: { code: 'drawing-missing', count: 1 } } as const;

const parcel = (more: Partial<Parcel>): Parcel => ({ included: NOTHING, link: LINK, file: FILE, ...more });

describe('what is included, in words', () => {
  it('counts asanas and notes', () => {
    expect(countsWords(NOTHING)).toBe('12 asanas, no notes');
    expect(countsWords({ ...NOTHING, asanas: 1, own: ['Tree'], notes: 1 })).toBe('1 asana, 1 of them not in the Library, 1 note');
    expect(countsWords({ ...NOTHING, own: ['Tree', 'Palm'], notes: 9 })).toBe('12 asanas, 2 of them not in the Library, 9 notes');
  });

  it('counts nothing in a single asana', () => {
    expect(countsWords({ ...NOTHING, kind: 'pose', asanas: 1 })).toBeUndefined();
  });

  it('has a row for everything else, and none for what is not there', () => {
    expect(includedRows(parcel({}))).toEqual([['Name of the file', 'monday.sheet.yaml']]);
    const included: Included = { ...NOTHING, own: ['Tree', 'Palm'], people: ['Mira', 'Ada'], parents: ['Sunday'], texts: ['description', 'label', 'modifications'] };
    expect(includedRows(parcel({ included, file: MISSING }))).toEqual([
      ['Not in the Library', 'Tree, Palm'], ['Made from', 'Sunday'], ['People named', 'Mira, Ada'],
      ['Also written in it', 'description, own names for steps, other ways to do it'],
    ]);
  });
});

describe('a long list', () => {
  it('names the first asanas and counts the others, and names every person and parent', () => {
    const many = Array.from({ length: 9 }, (_, index) => `N${index}`);
    const rows = includedRows(parcel({ included: { ...NOTHING, own: many, people: many, parents: many } }));
    expect(rows[0]).toEqual(['Not in the Library', 'N0, N1, N2, N3, N4, N5, and 3 more']);
    expect(rows.slice(1, 3).map(([, names]) => names)).toEqual([many.join(', '), many.join(', ')]);
  });
});

describe('who can read it', () => {
  it('is said of the link, and of the file when there is no link', () => {
    expect(readersWords(parcel({}))).toBe('The whole sheet is inside the link. Anyone who has the link can read it.');
    expect(readersWords(parcel({ link: TOO_LONG, included: { ...NOTHING, kind: 'pose' } }))).toBe('The whole asana is inside the file. Anyone who has the file can read it.');
    expect(readersWords(parcel({ link: TOO_LONG, file: MISSING }))).toBeUndefined();
  });
});

describe('why something cannot be sent', () => {
  it('is said with what helps', () => {
    expect(whyNotWords(parcel({}))).toBeUndefined();
    expect(whyNotWords(parcel({ link: TOO_LONG }))).toBe('This sheet is too large for a link. Use the file instead.');
    expect(whyNotWords(parcel({ file: MISSING }))).toBe('The drawing of 1 asana is not on this device, so there is no file. Use the link instead.');
    expect(whyNotWords(parcel({ file: { fault: { ...MISSING.fault, count: 2 } } }))).toBe('The drawings of 2 asanas are not on this device, so there is no file. Use the link instead.');
    expect(whyNotWords(parcel({ link: TOO_LONG, file: MISSING })))
      .toBe('This sheet is too large for a link. The drawing of 1 asana is not on this device, so there is no file either.');
  });
});
