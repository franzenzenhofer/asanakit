import { describe, expect, it } from 'vitest';
import { parseSheet, usedPoseIds } from './index.js';

const MINIMAL = `
asanakit: 3
kind: sheet
id: test-sheet
name: Test Sheet
sections:
  - name: Warmup
    steps:
      - pose: adho-mukha-svanasana
      - pose: utthita-trikonasana
        side: both
        breath: exhale
        count: 5
`;

describe('sheetSchema', () => {
  it('applies presentation defaults', () => {
    const sheet = parseSheet(MINIMAL);
    expect(sheet.paper).toBe('a4');
    expect(sheet.orientation).toBe('portrait');
    expect(sheet.columns).toBe(4);
    expect(sheet.style).toBe('stick');
    expect(sheet.show).toEqual({ sanskrit: true, breath: true, numbers: true, cues: false });
  });

  it('rejects unknown styles and papers', () => {
    expect(() => parseSheet(MINIMAL.replace('name: Test Sheet', 'name: X\nstyle: neon'))).toThrow(/style/);
    expect(() => parseSheet(MINIMAL.replace('name: Test Sheet', 'name: X\npaper: a3'))).toThrow(/paper/);
  });

  it('shares the sequence step shape', () => {
    const sheet = parseSheet(MINIMAL);
    const step = sheet.sections[0]?.steps[1];
    expect(step?.side).toBe('both');
    expect(step?.count).toBe(5);
  });
});

describe('usedPoseIds', () => {
  it('names every pose of the steps once', () => {
    const stepsOf = (...ids: string[]) => ({ name: 'A', steps: ids.map((pose) => ({ pose })) });
    expect(usedPoseIds({ sections: [stepsOf('tree', 'mountain'), stepsOf('tree')] })).toEqual(['tree', 'mountain']);
    expect(usedPoseIds({})).toEqual([]);
  });
});
