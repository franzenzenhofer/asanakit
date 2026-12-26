import { describe, expect, it } from 'vitest';
import { askTitle, askWords, goWords, spreadChoices, spreadWords, takenBackWords, usedWords } from './everywhere-words.js';

describe('the sheets that show an asana', () => {
  it('are named while it is being changed', () => {
    expect(usedWords(4, 'update')).toBe('Used in 4 sheets. They keep the drawing they have until you update them.');
    expect(usedWords(1, 'update')).toBe('Used in 1 sheet. It keeps the drawing it has until you update it.');
    expect(usedWords(4, 'swap')).toBe('The original stays as it is, also in the 4 sheets that use it.');
    expect(usedWords(1, 'swap')).toBe('The original stays as it is, also in the sheet that uses it.');
  });

  it('are asked about once', () => {
    expect(askTitle(4)).toBe('Used in 4 sheets');
    expect(askWords('Tree', 4, 'update')).toBe("'Tree' has changed. Update the sheets too?");
    expect(askWords('Tree', 1, 'update')).toBe("'Tree' has changed. Update the sheet too?");
    expect(askWords('Tree, variation', 4, 'swap')).toBe("The original stays as it is. Swap 'Tree, variation' into the 4 sheets that use the original?");
    expect(askWords('Tree, variation', 1, 'swap')).toBe("The original stays as it is. Swap 'Tree, variation' into the sheet that uses the original?");
  });

  it('can all be updated, or some, or none, and one alone is a yes or a no', () => {
    const labels = (...given: Parameters<typeof spreadChoices>): string[] => spreadChoices(...given).map(({ label }) => label);
    expect(labels(4, 'update')).toEqual(['Update all', 'Choose', 'Leave them']);
    expect(labels(4, 'swap')).toEqual(['Swap it into all', 'Choose', 'Leave them']);
    expect(labels(1, 'update')).toEqual(['Update the sheet', 'Leave it']);
  });

  it('are counted on the button and afterwards', () => {
    expect([goWords('leave', 4, 'update'), goWords('all', 4, 'update'), goWords('choose', 1, 'swap')]).toEqual(['Leave as is', 'Update 4 sheets', 'Swap it into 1 sheet']);
    expect([spreadWords('Tree', 3), takenBackWords(3), takenBackWords(1)]).toEqual(["'Tree' is in 3 sheets now.", 'The 3 sheets are as they were before.', 'The sheet is as it was before.']);
  });
});
