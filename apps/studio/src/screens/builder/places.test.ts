import { describe, expect, it } from 'vitest';
import { firstNewSection, isAt, placesOf, poseAt, stepsWithout } from './places.js';
import type { Sheet } from './workbench.js';

const [ONE, TWO] = [{ pose: 'a' }, { pose: 'b' }];
const SHEET: Sheet = { asanakit: 3, kind: 'sheet', id: 'x', name: 'X', sections: [{ name: 'A', steps: [ONE, TWO] }, { name: 'B', steps: [{ pose: 'a' }] }] };
const BARE: Sheet = { asanakit: 3, kind: 'sheet', id: 'x', name: 'X' };

describe('a place in a sheet', () => {
  it('has an asana, or none', () => {
    expect(poseAt(SHEET, { section: 0, step: 1 })).toBe('b');
    expect([poseAt(SHEET, { section: 0, step: 2 }), poseAt(SHEET, { section: 2, step: 0 }), poseAt(BARE, { section: 0, step: 0 })]).toEqual([undefined, undefined, undefined]);
  });

  it('is the same when both numbers are', () => {
    const is = isAt({ section: 1, step: 2 });
    expect([is({ section: 1, step: 2 }), is({ section: 1, step: 1 }), is({ section: 0, step: 2 })]).toEqual([true, false, false]);
  });

  it('is found by the step itself, and not by one that says the same', () => {
    expect(placesOf(SHEET, new Set([TWO, ONE]))).toEqual([{ section: 0, step: 0 }, { section: 0, step: 1 }]);
    expect(placesOf(BARE, new Set([ONE]))).toEqual([]);
  });
});

it('a section keeps the steps that do not leave', () => {
  const leaving = [{ section: 0, step: 0 }, { section: 1, step: 1 }];
  expect([stepsWithout(SHEET, 0, leaving), stepsWithout(SHEET, 1, leaving), stepsWithout(BARE, 0, leaving)]).toEqual([1, 1, 0]);
});

describe('a section that was inserted', () => {
  it('is found by the section itself, and not by its name', () => {
    const [one, two] = SHEET.sections ?? [];
    if (one === undefined || two === undefined) throw new Error('two sections');
    expect(firstNewSection(SHEET, { ...SHEET, sections: [one, { ...one }, two] })).toBe(1);
    expect(firstNewSection(BARE, SHEET)).toBe(0);
    expect(firstNewSection(SHEET, BARE)).toBe(-1);
  });
});
