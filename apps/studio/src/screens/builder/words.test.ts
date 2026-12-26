import { describe, expect, it } from 'vitest';
import {
  addedWords, duplicatedWords, goingWords, groupWords, holdUnit, insertedWords, notInsertedWords, placeChoices, placedWords, removedStepsWords, removedWords, roundsUnit, sectionName,
  swappedWords, tickedWords,
} from './words.js';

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
    expect(duplicatedWords({ name: 'Tree Pose', count: 1 })).toBe("There is a second 'Tree Pose' right after the first.");
  });
});

describe('steps that were moved', () => {
  it('are called by the name of the one, or counted', () => {
    expect([1, 2].map((count) => groupWords({ name: 'Tree Pose', count }))).toEqual(['Tree Pose', '2 asanas']);
  });

  it('are said to go to the end, before somebody chooses the section', () => {
    expect([1, 2].map((count) => goingWords({ name: 'Tree Pose', count }))).toEqual(['Tree Pose goes to the end of the section.', '2 asanas go to the end of the section.']);
  });

  it('are said to be where they are now', () => {
    expect(placedWords({ name: 'Tree Pose', count: 1 }, { section: 'Floor', first: 1, of: 3 })).toBe("Tree Pose is now in 'Floor', at place 2 of 3.");
    expect(placedWords({ name: 'Tree Pose', count: 3 }, { section: 'Floor', first: 0, of: 5 })).toBe("3 asanas are now in 'Floor', at places 1 to 3 of 5.");
  });

  it('or duplicated or removed together are counted', () => {
    expect(duplicatedWords({ name: 'Tree Pose', count: 2 })).toBe('The copies of the 2 asanas stand right after them.');
    expect([1, 2].map((count) => removedStepsWords({ name: 'Tree Pose', count }))).toEqual(["'Tree Pose' is removed.", '2 asanas are removed.']);
  });
});

it('another asana in the place of one is said, and why it has no side any more', () => {
  expect(swappedWords({ old: 'Tree Pose', now: 'Warrior II', losesSide: false })).toBe('Warrior II is in the place of Tree Pose.');
  expect(swappedWords({ old: 'Tree Pose', now: 'Bridge', losesSide: true })).toBe('Bridge is in the place of Tree Pose. It has no left and right, so it is done once.');
});

describe('what comes from another sheet', () => {
  it('is named with the sheet it comes from', () => {
    expect(insertedWords({ sections: ['Hips'], from: 'Thursday slow' })).toBe("'Hips' is now in this sheet, from 'Thursday slow'.");
    expect(insertedWords({ sections: ['Hips', 'Twists', 'Rest'], from: 'Thursday slow' })).toBe("'Hips', 'Twists' and 1 more are now in this sheet, from 'Thursday slow'.");
    expect(notInsertedWords('Thursday slow')).toContain("the one that 'Thursday slow' shows could not be loaded");
  });

  it('is counted while somebody ticks', () => {
    expect([tickedWords({ sections: 0, steps: 0 }), tickedWords({ sections: 1, steps: 4 })]).toEqual(['Tick what you want to insert.', '1 section with 4 asanas chosen.']);
  });

  it('goes to the beginning or after a section', () => {
    expect(placeChoices(['Standing', ''])).toEqual([
      { value: '0', label: 'At the beginning' }, { value: '1', label: 'After Standing' }, { value: '2', label: 'After Section 2' },
    ]);
  });
});
