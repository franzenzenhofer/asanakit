import { expect, it } from 'vitest';
import { editorOf, viewOf } from './object-route.js';

it.each([
  ['pose', 'asana', 'asana-editor'],
  ['sheet', 'sheet', 'sheet-builder'],
  ['collection', 'collection', 'collection-edit'],
])('a %s is shown on the page %s and changed on the page %s', (kind, shown, changed) => {
  expect(viewOf({ kind, id: 'one' })).toEqual({ page: shown, id: 'one' });
  expect(editorOf({ kind, id: 'one' })).toEqual({ page: changed, id: 'one' });
});
