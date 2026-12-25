import { describe, expect, it } from 'vitest';
import { parseSequence, sheetSchema } from '../format/index.js';
import { blankSheet, sheetFromSequence } from './index.js';

/** An operation that wrote into any part of its input would throw. */
const frozen = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
};

describe('blankSheet', () => {
  it('is a valid sheet with one empty section, and a new one every time', () => {
    expect(sheetSchema.parse(blankSheet()).sections).toEqual([{ name: 'Practice', steps: [], derivedFrom: [] }]);
    expect(blankSheet()).not.toBe(blankSheet());
  });
});

describe('sheetFromSequence', () => {
  it('has the name, the sections and the steps of the sequence', () => {
    const sequence = frozen(parseSequence(`
asanakit: 3
kind: sequence
id: morning
name: Morning
tradition: Hatha Yoga
description: Before breakfast
sections:
  - name: Standing
    steps:
      - { pose: tree, side: both, count: 5, breath: exhale, note: slowly, label: The tree }
  - name: Rest
    steps: [{ pose: corpse }]
`));
    const sheet = sheetFromSequence(sequence);
    expect(sheet).toEqual({ asanakit: 3, kind: 'sheet', id: 'morning-sheet', name: 'Morning', sections: sequence.sections });
    expect(sheetSchema.safeParse(sheet).error).toBeUndefined();
  });
});
