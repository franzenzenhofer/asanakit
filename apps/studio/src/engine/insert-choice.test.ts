import { describe, expect, it } from 'vitest';
import { chosenParts, everything, NOTHING, tickedSteps, tickOf, tickOfAll, toggleAll, toggleSection, toggleStep, type Ticked } from './insert-choice.js';

/** How many steps the sections have. The second has none yet. */
const COUNTS = [2, 0, 3];

const ticks = (ticked: Ticked): unknown[] => COUNTS.map((count, section) => tickOf(ticked, section, count));

describe('ticking the parts of a sheet', () => {
  it('begins with nothing', () => {
    expect(ticks(NOTHING)).toEqual([false, false, false]);
    expect(tickOfAll(NOTHING, COUNTS)).toBe(false);
    expect(chosenParts(NOTHING, COUNTS)).toEqual([]);
  });

  it('takes a section with all its steps, and leaves it again', () => {
    const hips = toggleSection(NOTHING, 0, 2);
    expect(ticks(hips)).toEqual([true, false, false]);
    expect(chosenParts(hips, COUNTS)).toEqual([{ section: 0 }]);
    expect(toggleSection(hips, 0, 2)).toEqual(NOTHING);
  });

  it('takes single steps, and the section is mixed until it has them all', () => {
    const last = toggleStep(NOTHING, { section: 2, step: 2 });
    expect(ticks(last)).toEqual([false, false, 'mixed']);
    const two = toggleStep(last, { section: 2, step: 0 });
    // In the order of the sheet, and not of the taps.
    expect(chosenParts(two, COUNTS)).toEqual([{ section: 2, steps: [0, 2] }]);
    const all = toggleStep(two, { section: 2, step: 1 });
    expect(ticks(all)).toEqual([false, false, true]);
    expect(chosenParts(all, COUNTS)).toEqual([{ section: 2 }]);
  });

  it('a mixed section becomes whole, and one without a tick is out', () => {
    const one = toggleStep(NOTHING, { section: 0, step: 1 });
    expect(ticks(toggleSection(one, 0, 2))).toEqual([true, false, false]);
    expect(toggleStep(one, { section: 0, step: 1 })).toEqual(NOTHING);
  });

  it('a section without a step can be taken too', () => {
    const empty = toggleSection(NOTHING, 1, 0);
    expect(ticks(empty)).toEqual([false, true, false]);
    expect(chosenParts(empty, COUNTS)).toEqual([{ section: 1 }]);
    expect(toggleSection(empty, 1, 0)).toEqual(NOTHING);
  });

  it('everything is one tap, which merges two sheets', () => {
    const some = toggleSection(NOTHING, 0, 2);
    expect(tickOfAll(some, COUNTS)).toBe('mixed');
    expect(tickOfAll(toggleStep(NOTHING, { section: 2, step: 0 }), COUNTS)).toBe('mixed');
    const all = toggleAll(some, COUNTS);
    expect(all).toEqual(everything(COUNTS));
    expect(tickOfAll(all, COUNTS)).toBe(true);
    expect(chosenParts(all, COUNTS)).toEqual([{ section: 0 }, { section: 1 }, { section: 2 }]);
    expect(tickedSteps(all)).toBe(5);
    expect(toggleAll(all, COUNTS)).toEqual(NOTHING);
  });

  it('of a sheet without sections there is nothing to take', () => {
    expect(tickOfAll(NOTHING, [])).toBe(false);
  });
});
