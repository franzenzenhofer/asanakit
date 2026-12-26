import { expect, it } from 'vitest';
import { readDocument } from '../engine/documents.js';
import { INITIAL_SETTINGS } from '../engine/settings.js';
import { newSheet } from './new-sheet.js';

it('a new sheet has no steps, and an id of its own', () => {
  const [one, other] = [newSheet(INITIAL_SETTINGS), newSheet(INITIAL_SETTINGS)];
  expect(readDocument(one.text)).toMatchObject({ document: { kind: 'sheet', name: 'New sheet', sections: [{ steps: [] }], poses: [] } });
  expect(one.document.id).toMatch(/^new-sheet-[a-z2-9]{5}$/);
  expect(other.document.id).not.toBe(one.document.id);
});

it('a new sheet names the style, the paper and the side of the settings, so it prints the same everywhere', () => {
  const { text } = newSheet({ style: 'blueprint', paper: 'letter', startSide: 'left' });
  expect(readDocument(text)).toMatchObject({ document: { startSide: 'left', print: { paper: 'letter', style: 'blueprint' } } });
  expect(newSheet(INITIAL_SETTINGS).text).not.toMatch(/print|startSide/);
});
