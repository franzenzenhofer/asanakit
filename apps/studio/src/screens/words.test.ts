import { describe, expect, it } from 'vitest';
import { readDocument } from '../engine/documents.js';
import type { StoreFault } from '../store/faults.js';
import {
  cannotFitWords, countWords, dayWords, deletedWords, faultWords, movedPrintWords, noFigureWords, noPagesWords, notLoadedWords, onlyThisPrintWords, tooManyPagesWords, unreadableWords,
} from './words.js';

const NOW = new Date(2026, 11, 26, 0, 30);
const at = (...time: [year: number, month: number, day: number, hour: number]): string => new Date(...time).toISOString();

describe('a day', () => {
  it.each([
    ['today', at(2026, 11, 26, 0)],
    ['today', at(2026, 11, 27, 9)],
    ['yesterday', at(2026, 11, 25, 23)],
    ['on 24 December', at(2026, 11, 24, 23)],
    ['on 3 January', at(2026, 0, 3, 12)],
    ['on 31 December 2025', at(2025, 11, 31, 12)],
  ])('is "%s" for %s', (words, time) => {
    expect(dayWords(time, NOW)).toBe(words);
  });

  it('of the clock change counts as one', () => {
    expect(dayWords(new Date(2026, 9, 24, 23).toISOString(), new Date(2026, 9, 26, 0))).toBe('on 24 October');
    expect(dayWords(new Date(2026, 9, 25, 0).toISOString(), new Date(2026, 9, 26, 0))).toBe('yesterday');
    expect(dayWords(new Date(2026, 2, 29, 0).toISOString(), new Date(2026, 2, 30, 0))).toBe('yesterday');
  });

  it('something was deleted says how long it stays', () => {
    expect(deletedWords(at(2026, 11, 25, 23), NOW)).toBe('Deleted yesterday, 30 days left');
    expect(deletedWords(at(2026, 10, 26, 12), NOW)).toBe('Deleted on 26 November, 1 day left');
  });
});

it('a count has the right form of its word', () => {
  expect([countWords(0, 'sheet'), countWords(1, 'sheet'), countWords(2, 'asana')]).toEqual(['0 sheets', '1 sheet', '2 asanas']);
});

const tree = { kind: 'pose', id: 'tree', name: 'Tree' };

const EVERY_FAULT: { readonly [Code in StoreFault['code']]: Extract<StoreFault, { readonly code: Code }> } = {
  'insecure-page': { code: 'insecure-page' },
  'storage-full': { code: 'storage-full' },
  'storage-failed': { code: 'storage-failed', reason: 'UnknownError: no' },
  'library-failed': { code: 'library-failed', reason: 'TypeError: no' },
  'not-a-document': { code: 'not-a-document', why: { code: 'format', problems: [] } },
  taken: { code: 'taken', object: tree },
  'changed-elsewhere': { code: 'changed-elsewhere', object: tree },
  gone: { code: 'gone', object: { kind: 'pose', id: 'tree' } },
  'not-deleted': { code: 'not-deleted' },
  'settings-refused': { code: 'settings-refused', refused: { field: 'style', received: 'ink' } },
  'other-identity': { code: 'other-identity', object: tree, received: { kind: 'sheet', id: 'other' } },
  unreadable: { code: 'unreadable', object: { ...tree, why: { code: 'damaged-record' }, stored: {} } },
};

describe('what went wrong', () => {
  it.each(Object.values(EVERY_FAULT))('$code has a sentence', (fault) => {
    expect(faultWords(fault)).toMatch(/^[A-Z'].+[.]$|It says: /);
    expect(faultWords(fault)).not.toContain('undefined');
  });

  it('names the object, by its id when nobody knows the name', () => {
    expect(faultWords(EVERY_FAULT['changed-elsewhere'])).toBe("'Tree' was changed in another tab meanwhile, so nothing was changed here.");
    expect(faultWords(EVERY_FAULT.gone)).toContain("'tree'");
  });
});

it('an unreadable object is named with its reason', () => {
  const words = (why: Parameters<typeof unreadableWords>[0]['why'], kind = 'pose'): string => unreadableWords({ ...tree, kind, why, stored: {} });
  expect(words({ code: 'damaged-record' })).toBe(
    "Studio cannot read the asana 'Tree'. It stays on this device as it is. The reason: a part of it is missing or damaged.",
  );
  expect(words({ code: 'contradicts-text' }, 'nonsense')).toContain("the entry 'Tree'");
  const reading = readDocument('asanakit: 2\nkind: pose\nid: tree\nname: Tree\nnonsense: 1\n');
  if (!('fault' in reading)) throw new Error('format 2 was read');
  expect(words(reading.fault)).toMatch(/The reason: [^;]*this file is format 2, this asanakit reads format 3\.$/);
});

describe('a sheet that cannot be shown as it is meant', () => {
  it('says of a step why it has no figure', () => {
    expect(noFigureWords('other-version')).toBe('The Library has another drawing of this asana than the one this sheet means, so none is shown.');
    expect(noFigureWords('not-loaded')).toContain('could not be loaded');
    expect(noFigureWords('not-here')).toContain('not on this device');
    expect(noFigureWords('no-side')).toContain('which side');
  });

  it('names the drawings that did not come, and not all of many', () => {
    expect(notLoadedWords(['Tree'])).toBe("The drawing of 'Tree' could not be loaded. Check the connection and try again.");
    expect(notLoadedWords(['Tree', 'Crow'])).toContain("The drawings of 'Tree' and 'Crow' could");
    expect(notLoadedWords(['Tree', 'Crow', 'Boat', 'Plank'])).toContain("'Tree', 'Crow' and 2 more could");
  });

  it('says why it has no pages, and when it has too many', () => {
    expect(noPagesWords(1)).toBe('1 step of this sheet has no figure on this device, so its pages cannot be shown.');
    expect(noPagesWords(3)).toBe('3 steps of this sheet have no figure on this device, so its pages cannot be shown.');
    expect(tooManyPagesWords({ wanted: 1, needed: 2 })).toBe('This sheet should have 1 page at most, and it needs 2.');
  });
});

describe('the words of the print preview', () => {
  it('name both ways out when a sheet does not fit', () => {
    expect(cannotFitWords({ wanted: 1, needed: 3 }))
      .toBe('This sheet should have 1 page at most, and it needs 3. Choose Free, or take something off the pages below.');
  });

  it('say what becomes of the choices', () => {
    expect(onlyThisPrintWords('library')).toBe('This sheet belongs to the Library, so your choices count for this print only. In a sheet of your own they stay.');
    expect(onlyThisPrintWords('received')).toMatch(/^This sheet was shared with you, so /);
    expect(movedPrintWords('Monday 2')).toBe("This sheet was changed or deleted elsewhere meanwhile. Your choices are in a copy, 'Monday 2'.");
  });
});
