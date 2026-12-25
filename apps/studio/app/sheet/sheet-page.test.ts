import { describe, expect, it } from 'vitest';
import type { SheetStep } from '@franzenzenhofer/asanakit-engine';
import { nextBreath, nextCount, nextSide } from './step-options.js';
import { memoryKV } from '../state/kv.js';
import { openPage } from '../../tests/open-page.js';
import { libraryPose } from '../../tests/stored.js';

const at = (section: number, step: number) => ({ section, step });

describe('editing the working sheet', () => {
  it('changes the sheet on screen step by step, and a reload shows the result', async () => {
    const kv = memoryKV();
    const page = await openPage(kv);
    page.addPose(0, libraryPose('tadasana'));
    page.addPose(0, libraryPose('balasana'));
    page.duplicateStep(at(0, 0));
    page.addSection('Section 2');
    page.moveStep(at(0, 2), at(1, 0));
    page.renameSection(1, 'Rest');
    page.addSection('Not needed');
    page.removeSection(2);
    const expected = [
      { name: 'Practice', steps: [{ pose: 'tadasana' }, { pose: 'tadasana' }] },
      { name: 'Rest', steps: [{ pose: 'balasana' }] },
    ];
    expect(page.sheet.value.sections).toEqual(expected);
    expect(page.stepCount.value).toBe(3);

    page.flush();
    expect((await openPage(kv)).sheet.value.sections).toEqual(expected);
  });
});

/** What the step says after each of so many taps. */
const taps = (change: (step: SheetStep) => Partial<SheetStep>, times: number): SheetStep[] => {
  const seen: SheetStep[] = [];
  for (let step: SheetStep = { pose: 'tadasana' }; seen.length < times; seen.push(step)) step = { ...step, ...change(step) };
  return seen;
};

describe('tapping the options of a step', () => {
  it('goes through the sides and the breaths, and starts again', () => {
    expect(taps((step) => nextSide(step, 'left'), 5).map((step) => step.side)).toEqual(['left', 'right', 'both', 'none', 'left']);
    expect(taps(nextBreath, 5).map((step) => step.breath)).toEqual(['inhale', 'exhale', 'hold', 'free', 'inhale']);
  });

  it('offers no side of a pose that shows none, and takes away one that is set', () => {
    expect(taps((step) => nextSide(step, undefined), 2).map((step) => step.side)).toEqual(['none', 'none']);
    expect(nextSide({ pose: 'tadasana', side: 'both' }, undefined)).toEqual({ side: 'none' });
  });

  it('counts up to ten breaths, then starts at one', () => {
    expect(taps(nextCount, 10).map((step) => step.count)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 1]);
    expect({ pose: 'tadasana', seconds: 30, ...nextCount({ pose: 'tadasana', seconds: 30 }) }).toEqual({ pose: 'tadasana', count: 2 });
  });
});
