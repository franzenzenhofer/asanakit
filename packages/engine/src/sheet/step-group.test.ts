import { describe, expect, it } from 'vitest';
import type { SheetSpecInput } from '../format/index.js';
import {
  duplicateStep, duplicateSteps, moveStep, moveSteps, placeBeside, placeGroupBeside, removeStep, removeSteps, stepAt, type StepPlace,
} from './index.js';

const SHEET: SheetSpecInput = {
  asanakit: 3, kind: 'sheet', id: 'tuesday', name: 'Tuesday',
  sections: [
    { name: 'A', steps: [{ pose: 'a' }, { pose: 'b', note: 'slowly' }, { pose: 'c' }, { pose: 'd' }] },
    { name: 'B', steps: [] },
    { name: 'C', steps: [{ pose: 'e' }, { pose: 'f' }] },
  ],
};

const at = (section: number, step: number): StepPlace => ({ section, step });

/** Each section as the letters of its steps. */
const outline = ({ sections = [] }: SheetSpecInput): string => sections.map(({ steps }) => steps.map(({ pose }) => pose).join('')).join('|');

const PLACES = [at(0, 0), at(0, 1), at(0, 2), at(0, 3), at(2, 0), at(2, 1)];

describe('several steps', () => {
  it('begin as they are written here', () => expect(outline(SHEET)).toBe('abcd||ef'));

  it('move together to the place the first one has afterwards, in the order of the sheet, however they were chosen', () => {
    expect(outline(moveSteps(SHEET, [at(2, 0), at(0, 1)], at(1, 0)))).toBe('acd|be|f');
    expect(outline(moveSteps(SHEET, [at(0, 0), at(0, 1)], at(0, 2)))).toBe('cdab||ef');
    expect(outline(moveSteps(SHEET, [at(0, 0), at(0, 3)], at(2, 2)))).toBe('bc||efad');
  });

  it('are the same sheet when they are where they were', () => {
    expect(moveSteps(SHEET, [at(0, 1), at(0, 2)], at(0, 1))).toEqual(SHEET);
    expect(moveSteps(SHEET, [], at(0, 0))).toBe(SHEET);
  });

  it('are duplicated together, right after the last of them, with everything they say', () => {
    const next = duplicateSteps(SHEET, [at(0, 1), at(0, 0)]);
    expect(outline(next)).toBe('ababcd||ef');
    expect(stepAt(next, at(0, 3))).toEqual({ pose: 'b', note: 'slowly' });
    expect(stepAt(next, at(0, 3))).not.toBe(stepAt(next, at(0, 1)));
    expect(outline(duplicateSteps(SHEET, [at(0, 3), at(2, 0)]))).toBe('abcd||edef');
    expect(duplicateSteps(SHEET, [])).toBe(SHEET);
  });

  it('are removed together, each once', () => {
    expect(outline(removeSteps(SHEET, [at(0, 0), at(2, 1), at(0, 2), at(0, 0)]))).toBe('bd||e');
    expect(removeSteps(SHEET, [])).toBe(SHEET);
  });

  it('are named by places that exist', () => {
    const wrong = [at(0, 0), at(1, 0)];
    const message = 'There is no step in section 1 at index 0: there are 0.';
    expect(() => moveSteps(SHEET, wrong, at(0, 0))).toThrow(message);
    expect(() => duplicateSteps(SHEET, wrong)).toThrow(message);
    expect(() => removeSteps(SHEET, wrong)).toThrow(message);
    expect(() => placeGroupBeside(SHEET, wrong, 'up')).toThrow(message);
    expect(() => moveSteps(SHEET, [at(0, 0)], at(2, 3))).toThrow('cannot go to index 3');
  });
});

describe('several steps that move by one', () => {
  /** The sheet after the group went that way, or nothing when it cannot. */
  const gone = (places: readonly StepPlace[], direction: 'up' | 'down'): string | undefined => {
    const to = placeGroupBeside(SHEET, places, direction);
    return to && outline(moveSteps(SHEET, places, to));
  };

  it('go past the step beside them, or over the border into the next section', () => {
    expect(gone([at(0, 1), at(0, 2)], 'up')).toBe('bcad||ef');
    expect(gone([at(0, 1), at(0, 2)], 'down')).toBe('adbc||ef');
    expect(gone([at(0, 2), at(0, 3)], 'down')).toBe('ab|cd|ef');
    expect(gone([at(2, 0), at(2, 1)], 'up')).toBe('abcd|ef|');
  });

  it('come together when there were others between them', () => {
    expect(gone([at(0, 1), at(0, 3)], 'up')).toBe('bdac||ef');
    expect(gone([at(0, 0), at(0, 2)], 'down')).toBe('bdac||ef');
    expect(gone([at(0, 3), at(2, 0)], 'down')).toBe('abc||fde');
  });

  it('have nowhere to go at the two ends of the sheet, and neither has nothing', () => {
    expect(gone([at(0, 0), at(0, 2)], 'up')).toBeUndefined();
    expect(gone([at(0, 0), at(2, 1)], 'down')).toBeUndefined();
    expect(gone([], 'up')).toBeUndefined();
  });
});

describe('a group of one', () => {
  it('does what the one step does', () => {
    for (const place of PLACES) {
      expect(removeSteps(SHEET, [place])).toEqual(removeStep(SHEET, place));
      expect(duplicateSteps(SHEET, [place])).toEqual(duplicateStep(SHEET, place));
      expect(moveSteps(SHEET, [place], at(1, 0))).toEqual(moveStep(SHEET, place, at(1, 0)));
      for (const direction of ['up', 'down'] as const) expect(placeGroupBeside(SHEET, [place], direction)).toEqual(placeBeside(SHEET, place, direction));
    }
  });
});
