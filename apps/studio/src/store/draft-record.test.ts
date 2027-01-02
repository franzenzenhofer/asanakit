import { expect, it } from 'vitest';
import { isDraftChange } from './draft-record.js';

it.each([['keep-draft', true], ['end-draft', true], ['replace', false]])('whether "%s" is about a draft: %s', (what, isIt) => {
  expect(isDraftChange({ do: what })).toBe(isIt);
});
