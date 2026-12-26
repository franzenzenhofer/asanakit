import { describe, expect, it } from 'vitest';
import { madeWords, movedWords, unsavedWords } from './words.js';

const tuesday = { kind: 'sheet', id: 'tuesday-x2x2x', name: 'Tuesday' };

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

  it('goes on in an object of its own, and the message says what became of the other', () => {
    expect(movedWords({ from: tuesday, why: 'changed-elsewhere' }, { kind: 'sheet', name: 'Tuesday (copy)' }))
      .toBe("'Tuesday' was changed in another tab. Your work goes on here in a sheet of its own, 'Tuesday (copy)'.");
    expect(movedWords({ from: { kind: 'pose', id: 'tree', name: 'Tree' }, why: 'gone' }, { kind: 'pose', name: 'Tree' }))
      .toBe("'Tree' was deleted in another tab. Your work goes on here in an asana of its own, 'Tree'.");
    expect(movedWords({ from: { kind: 'collection', id: 'course', name: 'Course' }, why: 'gone' }, { kind: 'collection', name: 'Course' }))
      .toBe("'Course' was deleted in another tab. Your work goes on here in a collection of its own, 'Course'.");
    expect(movedWords({ from: { kind: 'sheet', id: 'bad' }, why: 'unreadable' }, { kind: 'sheet', name: 'New' })).toContain("'bad' cannot be changed any more.");
  });
});

describe('a copy', () => {
  it('is said to be the teacher\'s, by the word for what it is', () => {
    expect([madeWords('pose'), madeWords('sheet')]).toEqual([
      'This asana is yours now, and you find it in My work. The original stays as it is.',
      'This sheet is yours now, and you find it in My work. The original stays as it is.',
    ]);
  });
});
