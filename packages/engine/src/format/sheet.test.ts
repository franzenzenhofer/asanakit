import { describe, expect, it } from 'vitest';
import { FormatError, parseSheet, serializeSheet, usedPoseIds, type Problem } from './index.js';

const HASH = `sha256:${'0'.repeat(64)}`;

const MINIMAL = `asanakit: 3
kind: sheet
id: test-sheet
name: Test Sheet
sections:
  - name: Warmup
    steps:
      - pose: dog
      - pose: triangle
        side: both
        breath: exhale
        count: 5
poses:
  - { id: dog, hash: "${HASH}" }
  - id: triangle
    name: Triangle
`;

const problemsOf = (text: string): readonly Problem[] => {
  try {
    parseSheet(text, 'week.sheet.yaml');
  } catch (error) {
    if (error instanceof FormatError) return error.problems;
    throw error;
  }
  return [];
};

describe('the print settings of a sheet', () => {
  it('have their defaults', () => {
    expect(parseSheet(MINIMAL).print).toEqual({
      paper: 'a4', orientation: 'portrait', columns: 4, style: 'stick',
      show: { sanskrit: true, breath: true, numbers: true, cues: false, notes: true, count: true, side: true },
    });
  });

  it.each([['style', 'neon'], ['paper', 'a3'], ['orientation', 'upside-down']])('know no %s "%s"', (field, word) => {
    expect(problemsOf(`${MINIMAL}print: { ${field}: ${word} }\n`)).toMatchObject([{ code: 'unknown-word', path: ['print', field], line: 17, received: word }]);
  });
});

describe('the steps of a sheet', () => {
  it('can say how often a section is practised, how long a step is held and where it is seen from', () => {
    const text = MINIMAL.replace('  - name: Warmup\n', '  - name: Warmup\n    repeat: 3\n').replace('count: 5', 'seconds: 90\n        camera: { azimuth: 30 }');
    const [section] = parseSheet(text).sections;
    expect(section).toMatchObject({ repeat: 3, steps: [{ pose: 'dog' }, { seconds: 90, camera: { azimuth: 30, elevation: 0, roll: 0 } }] });
    expect(parseSheet(MINIMAL).sections[0]?.repeat).toBe(1);
  });

  it.each([1, 5])('cannot give "count: %i" together with "seconds"', (count) => {
    expect(problemsOf(MINIMAL.replace('count: 5', `count: ${count}\n        seconds: 90`))).toMatchObject([
      { code: 'count-and-seconds', path: ['sections', 0, 'steps', 1, 'seconds'], line: 13 },
    ]);
  });

  it('are written without a count of 1, which is what no count means', () => {
    const one = MINIMAL.replace('count: 5', 'count: 1');
    expect(serializeSheet(parseSheet(one))).toBe(serializeSheet(parseSheet(MINIMAL.replace('        count: 5\n', ''))));
  });

  it('name only poses that are in the list of the sheet', () => {
    const problems = problemsOf(MINIMAL.replace('- pose: dog', '- pose: dig'));
    expect(problems).toMatchObject([
      { code: 'pose-not-in-sheet', path: ['sections', 0, 'steps', 0, 'pose'], line: 8, received: 'dig', nearest: ['dog'] },
    ]);
    expect(problems[0]?.message).toBe('sections.0.steps.0.pose (line 8): the list "poses" of this sheet has no "dig"; did you mean "dog"?');
  });
});

describe('the poses of a sheet', () => {
  it('are pins, whole poses and variations', () => {
    const more = `  - id: low\n    name: Low\n    extends: { id: dog, hash: "${HASH}" }\n    camera: front\n    figure: { joints: { shinL: null } }\n`;
    const { poses } = parseSheet(MINIMAL + more);
    expect(poses[0]).toEqual({ id: 'dog', hash: HASH });
    expect(poses[1]).toMatchObject({ asanakit: 3, kind: 'pose', id: 'triangle', figure: { grounded: true } });
    expect(poses[2]).toEqual({
      asanakit: 3, kind: 'pose', id: 'low', name: 'Low', extends: { id: 'dog', hash: HASH }, camera: 'front', figure: { joints: { shinL: null } },
    });
    const text = serializeSheet(parseSheet(MINIMAL + more));
    expect(serializeSheet(parseSheet(text))).toBe(text);
    expect(text).toContain('camera: front');
  });

  it('cannot have one id twice', () => {
    expect(problemsOf(`${MINIMAL}  - { id: dog, name: Dog }\n`)).toMatchObject([
      { code: 'pose-twice', path: ['poses', 2, 'id'], line: 17, pose: 'dog' },
    ]);
  });

  it.each([
    ['{ id: dog, hsh: x }', 'unknown-key', ['poses', 0, 'hsh']],
    ['{ id: dog, hash: none }', 'not-a-hash', ['poses', 0, 'hash']],
    ['{ id: dog, name: Dog, figur: {} }', 'unknown-key', ['poses', 0, 'figur']],
    ['{ id: dog, name: Dog, extends: { id: Cat } }', 'not-an-id', ['poses', 0, 'extends', 'id']],
    ['{ id: dog, name: 5 }', 'wrong-type', ['poses', 0, 'name']],
    ['{ id: Dog Down, name: Dog, extends: { id: cat } }', 'not-an-id', ['poses', 0, 'id']],
  ])('are told what is wrong with the form their author had in mind: %s', (entry, code, path) => {
    expect(problemsOf(MINIMAL.replace(`{ id: dog, hash: "${HASH}" }`, entry))).toMatchObject([{ code, path }]);
  });
});

it('a field that is gone is a key like any other the format does not have', () => {
  expect(problemsOf(`${MINIMAL}header: Top\ntradition: Hatha\n`).map(({ code }) => code)).toEqual(['unknown-key', 'unknown-key']);
});

describe('usedPoseIds', () => {
  it('names every pose of the steps once', () => {
    const stepsOf = (...ids: string[]) => ({ name: 'A', steps: ids.map((pose) => ({ pose })) });
    expect(usedPoseIds({ sections: [stepsOf('tree', 'mountain'), stepsOf('tree')] })).toEqual(['tree', 'mountain']);
    expect(usedPoseIds({})).toEqual([]);
  });
});
