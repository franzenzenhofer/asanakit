import { describe, expect, it } from 'vitest';
import { readText } from '../../share/codec.js';
import { sheetText } from '../../../tests/store-documents.js';
import { knownWords, refusalWords, type Refusal } from './words.js';

const base = { name: 'Low tree', base: 'tree' };
const hash = `sha256:${'0'.repeat(64)}` as const;

const EVERY = {
  'other-form': { code: 'other-form' },
  earlier: { code: 'earlier' },
  newer: { code: 'newer' },
  damaged: { code: 'damaged' },
  'too-large': { code: 'too-large' },
  'file-too-large': { code: 'file-too-large' },
  'file-unreadable': { code: 'file-unreadable' },
  'no-document': { code: 'no-document' },
  format: { code: 'format', problems: [] },
  'pose-not-pinned': { code: 'pose-not-pinned', name: 'Mixed', pose: 'tree' },
  'base-not-pinned': { code: 'base-not-pinned', ...base },
  'base-missing': { code: 'base-missing', ...base },
  'base-changed': { code: 'base-changed', ...base, hash, found: hash },
  'base-is-variation': { code: 'base-is-variation', ...base, itsBase: 'palm' },
  'not-loaded': { code: 'not-loaded', names: ['Tree'] },
} as const satisfies Readonly<Record<Refusal['code'], Refusal>>;

const faultIn = (text: string): Refusal => {
  const reading = readText(text);
  if ('fault' in reading) return reading.fault;
  throw new Error('it was read');
};

describe('why something is not opened', () => {
  it.each(Object.values(EVERY))('$code has a sentence and says what helps', (fault) => {
    expect(refusalWords(fault)).toMatch(/(Ask for|Copy the whole link|Choose|Load the page again|try again)/);
    expect(refusalWords(fault)).not.toMatch(/undefined|sha256|format|YAML/);
  });

  it('names the asana that a sheet uses and does not bring', () => {
    expect(refusalWords(faultIn(sheetText('a', 'A', ['tree'])))).toBe(
      "This sheet uses the asana 'warrior' and does not bring its drawing, so it is not opened. Ask for it to be sent again.",
    );
  });

  it('gives the first reason for a text that is something else', () => {
    expect(refusalWords(faultIn('asanakit: 3\nkind: pose\nid: tree\nname: Tree\nlegs: 2\narms: 2\n'))).toMatch(/The reason: [^;]*legs.*$/);
  });
});

it('what is here already is named with its place, and that it stays', () => {
  expect(knownWords({ place: 'my-work', as: 'same' }, 'sheet')).toBe('This sheet is in My work.');
  expect(knownWords({ place: 'my-work', as: 'older' }, 'asana')).toBe('You have a newer version of this asana in My work.');
  expect(knownWords({ place: 'library', as: 'other' }, 'sheet')).toBe(
    'There is another version of this sheet in the Library. It stays as it is. To have this one too, make it your own.',
  );
});
