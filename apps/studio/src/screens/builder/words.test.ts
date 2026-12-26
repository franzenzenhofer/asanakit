import { describe, expect, it } from 'vitest';
import { addedWords, duplicatedWords, holdUnit, movedWords, removedWords, roundsUnit, sectionName, unsavedWords } from './words.js';

const tuesday = { kind: 'sheet', id: 'tuesday-x2x2x', name: 'Tuesday' };

describe('a section', () => {
  it('without a name is called by its place', () => {
    expect([sectionName('Floor', 2), sectionName(' ', 2)]).toEqual(['Floor', 'Section 3']);
  });

  it('that was removed is named, with its steps when it had some', () => {
    expect([removedWords('Floor', 0), removedWords('Floor', 1)]).toEqual(["'Floor' is removed.", "'Floor' is removed with 1 step."]);
  });

  it('is practised in one round or in several', () => {
    expect([roundsUnit(1), roundsUnit(2)]).toEqual(['round', 'rounds']);
  });

  it('is named with the asana that it got', () => {
    expect(addedWords('Tree Pose', 'Floor')).toBe("Tree Pose is in 'Floor'.");
  });
});

describe('a step', () => {
  it('is held for breaths or seconds, for one or for several', () => {
    expect([1, 5].map(holdUnit('breaths'))).toEqual(['breath', 'breaths']);
    expect([1, 5].map(holdUnit('seconds'))).toEqual(['second', 'seconds']);
  });

  it('that was duplicated is named', () => {
    expect(duplicatedWords('Tree Pose')).toBe("There is a second 'Tree Pose' right after the first.");
  });
});

describe('work that is not stored', () => {
  it('is said to be on this page only, with the reason and never that nothing was changed', () => {
    const words = [
      unsavedWords({ code: 'storage-full' }), unsavedWords({ code: 'storage-failed', reason: 'UnknownError: no' }), unsavedWords({ code: 'insecure-page' }),
    ];
    expect(words[0]).toContain('no room left for Studio. Make room, then try again.');
    expect(words[1]).toContain('It says: UnknownError: no');
    expect(words[2]).toContain('begins with https');
    for (const text of words) {
      expect(text).toMatch(/^Your last changes are only on this page, not in My work[.] /);
      expect(text).not.toContain('nothing was changed');
    }
  });

  it('goes on in a sheet of its own, and the message says what became of the other', () => {
    expect(movedWords({ from: tuesday, why: 'changed-elsewhere' }, 'Tuesday (copy)'))
      .toBe("'Tuesday' was changed in another tab. Your work goes on here in a sheet of its own, 'Tuesday (copy)'.");
    expect(movedWords({ from: tuesday, why: 'gone' }, 'Tuesday')).toContain("'Tuesday' was deleted in another tab.");
    expect(movedWords({ from: { kind: 'sheet', id: 'bad' }, why: 'unreadable' }, 'New')).toContain("'bad' cannot be changed any more.");
  });
});
