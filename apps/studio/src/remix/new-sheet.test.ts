import { expect, it } from 'vitest';
import { readDocument } from '../engine/documents.js';
import { newSheet } from './new-sheet.js';

it('a new sheet has no steps, and an id of its own', () => {
  const [one, other] = [newSheet(), newSheet()];
  expect(readDocument(one.text)).toMatchObject({ document: { kind: 'sheet', name: 'New sheet', sections: [{ steps: [] }], poses: [] } });
  expect(one.document.id).toMatch(/^new-sheet-[a-z2-9]{5}$/);
  expect(other.document.id).not.toBe(one.document.id);
});
