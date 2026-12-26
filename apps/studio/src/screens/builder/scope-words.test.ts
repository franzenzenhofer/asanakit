import { describe, expect, it } from 'vitest';
import { alsoWords, inSheetWords, keptWords, onlyHereWords, scopeWords } from './scope-words.js';

describe('what a change inside a sheet touches', () => {
  it.each([
    [{ numbers: [2], isKept: false }, 'Only in this sheet, at step 2.'],
    [{ numbers: [14, 2, 8], isKept: false }, 'Only in this sheet, at steps 2, 8 and 14.'],
    [{ numbers: [2], isKept: true }, 'Only in this sheet, at step 2. The asana in My work stays as it is.'],
  ])('%j', (touched, words) => {
    expect(scopeWords(touched)).toBe(words);
  });

  it('is offered for the other steps by their numbers', () => {
    expect([alsoWords([8]), alsoWords([8, 14])]).toEqual(['Also at step 8', 'Also at steps 8 and 14']);
  });

  it('is said beside the name, and at the step', () => {
    expect(inSheetWords('Tuesday beginners', [2, 3])).toBe("In 'Tuesday beginners', steps 2 and 3");
    expect(onlyHereWords('Low tree', [2])).toBe("'Low tree' is only in this sheet, at step 2. You do not find it in My work, and no other sheet has it.");
    expect(keptWords('Low tree')).toBe("'Low tree' is in My work now. This sheet has not changed.");
  });
});
