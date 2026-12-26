import { describe, expect, it } from 'vitest';
import { addedWords, duplicatedWords, holdUnit, removedWords, roundsUnit, sectionName } from './words.js';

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
