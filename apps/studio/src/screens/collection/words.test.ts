import { describe, expect, it } from 'vitest';
import { awayWords, holdsWords, itemWords, noFileWords, placeWords, takenOutWords, withoutWords } from './words.js';

describe('a collection says', () => {
  it('what it holds', () => {
    expect([holdsWords({ sheets: 2, asanas: 1 }), holdsWords({ sheets: 0, asanas: 3 }), holdsWords({ sheets: 0, asanas: 0 })])
      .toEqual(['2 sheets, 1 asana', '3 asanas', 'Nothing in it yet']);
  });

  it('what an item is, and why one cannot be opened', () => {
    expect([itemWords('sheet', 'made-here'), itemWords('pose', 'library'), itemWords('pose', 'received')]).toEqual(['Sheet', 'Asana, Library', 'Asana, Shared with you']);
    const item = { kind: 'pose', id: 'tree' } as const;
    expect(awayWords('deleted', item)).toBe('Asana. In Recently deleted');
    expect(awayWords('unreadable', item)).toBe('Studio cannot read this asana');
    expect(awayWords('missing', item)).toBe('Asana. Not on this device');
    expect(awayWords('missing', { ...item, hash: `sha256:${'0'.repeat(64)}` })).toBe('Asana. Not on this device in the version that is meant');
  });

  it('where something is after a move', () => {
    const [tree, palm] = [{ name: 'Tree', place: 2 }, { name: 'Palm', place: 3 }];
    expect(placeWords([tree], 5, 'up')).toBe('Tree is now 2 of 5');
    expect(placeWords([tree, palm], 5, 'down')).toBe('2 things moved down');
  });

  it('what was taken out, and what a file goes without', () => {
    expect(takenOutWords(['Tree'])).toBe("'Tree' is taken out of this collection, and not deleted.");
    expect(takenOutWords(['Tree', 'Palm'])).toBe("'Tree' and 'Palm' are taken out of this collection, and not deleted.");
    expect(withoutWords(['Tree'])).toBe("'Tree' is deleted or not on this device, so the file goes without it.");
    expect(withoutWords(['Tree', 'Palm'])).toBe("'Tree' and 'Palm' are deleted or not on this device, so the file goes without them.");
  });

  it('why there is no file', () => {
    expect(noFileWords({ code: 'file-too-large' })).toContain('larger than any file of Studio');
    expect(noFileWords({ code: 'drawing-missing', names: ['Monday'] })).toBe("'Monday' uses drawings that could not be loaded, so there is no file. Check the connection and try again.");
    expect(noFileWords({ code: 'drawing-missing', names: ['Monday', 'Friday'] })).toContain("'Monday' and 'Friday' use drawings");
  });
});
