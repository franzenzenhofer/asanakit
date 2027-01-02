import { expect, it } from 'vitest';
import { keptWords, onlyHereWords } from './scope-words.js';

it('says what it means that an asana is in one sheet only, and that it is kept now', () => {
  expect(onlyHereWords('Low tree', [2])).toBe("'Low tree' is only in this sheet, at step 2. You do not find it in My work, and no other sheet has it.");
  expect(keptWords('Low tree')).toBe("'Low tree' is in My work now. This sheet has not changed.");
});
