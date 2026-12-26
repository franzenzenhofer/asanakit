import { describe, expect, it } from 'vitest';
import type { SheetSpecInput } from '../format/index.js';
import {
  addSection, addStep, duplicateStep, moveSection, moveStep, placeBeside, removeSection, removeStep, renameSection,
  repeatSection, replaceStep, stepAt,
} from './index.js';

/** An operation that wrote into any part of its input would throw. */
const frozen = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
};

/** Every test works on this frozen sheet, so each one also proves that its operation leaves the input alone. */
const SHEET: SheetSpecInput = frozen({
  asanakit: 3,
  kind: 'sheet',
  id: 'tuesday',
  name: 'Tuesday',
  footer: 'Bring a block',
  sections: [
    { name: 'Warm up', steps: [{ pose: 'cat' }, { pose: 'cow', count: 3 }, { pose: 'dog', side: 'both', note: 'slowly' }] },
    { name: 'Rest', steps: [{ pose: 'corpse' }] },
  ],
  poses: [{ asanakit: 3, kind: 'pose', id: 'cat', name: 'My cat' }],
});
const NO_SECTIONS: SheetSpecInput = frozen({ asanakit: 3, kind: 'sheet', id: 'bare', name: 'Bare' });

/** The sheet as one word per step: "Warm up: cat cow dog". */
const outline = (sheet: SheetSpecInput): string[] =>
  (sheet.sections ?? []).map(({ name, steps }) => [`${name}:`, ...steps.map((step) => step.pose)].join(' '));

const at = (section: number, step: number) => ({ section, step });

describe('steps', () => {
  it('adds one at the end of a section, or at an index', () => {
    expect(outline(addStep(SHEET, 1, { pose: 'child' }))).toEqual(['Warm up: cat cow dog', 'Rest: corpse child']);
    expect(outline(addStep(SHEET, 0, { pose: 'child' }, 1))).toEqual(['Warm up: cat child cow dog', 'Rest: corpse']);
  });

  it('replaces one with everything that belongs to it', () => {
    const next = replaceStep(SHEET, at(0, 2), { pose: 'plank' });
    expect(outline(next)).toEqual(['Warm up: cat cow plank', 'Rest: corpse']);
    expect(stepAt(next, at(0, 2))).toEqual({ pose: 'plank' });
  });

  it('duplicates one, with its side and note, right after itself', () => {
    const next = duplicateStep(SHEET, at(0, 2));
    expect(outline(next)).toEqual(['Warm up: cat cow dog dog', 'Rest: corpse']);
    expect(stepAt(next, at(0, 3))).toEqual({ pose: 'dog', side: 'both', note: 'slowly' });
  });

  it('removes one, and keeps the pose the sheet carries for it', () => {
    const next = removeStep(SHEET, at(0, 0));
    expect(outline(next)).toEqual(['Warm up: cow dog', 'Rest: corpse']);
    expect(next.poses).toEqual(SHEET.poses);
  });

  it('moves one inside its section to the place it has afterwards', () => {
    expect(outline(moveStep(SHEET, at(0, 0), at(0, 2)))[0]).toBe('Warm up: cow dog cat');
    expect(outline(moveStep(SHEET, at(0, 2), at(0, 0)))[0]).toBe('Warm up: dog cat cow');
  });

  it('moves one into another section, also to its end', () => {
    expect(outline(moveStep(SHEET, at(0, 1), at(1, 0)))).toEqual(['Warm up: cat dog', 'Rest: cow corpse']);
    const next = moveStep(SHEET, at(0, 1), at(1, 1));
    expect(outline(next)).toEqual(['Warm up: cat dog', 'Rest: corpse cow']);
    expect(stepAt(next, at(1, 1))).toEqual({ pose: 'cow', count: 3 });
  });

  it('gives the same sheet when one is moved to its own place', () => {
    expect(moveStep(SHEET, at(0, 1), at(0, 1))).toBe(SHEET);
  });

  it('leaves everything else of the sheet as it was', () => {
    const moved = moveStep(SHEET, at(0, 0), at(1, 0));
    expect({ ...moved, sections: SHEET.sections }).toEqual(SHEET);
  });
});

describe('the place beside a step', () => {
  it('is past the neighbour, or over the border into the next section', () => {
    expect(placeBeside(SHEET, at(0, 1), 'up')).toEqual(at(0, 0));
    expect(placeBeside(SHEET, at(0, 1), 'down')).toEqual(at(0, 2));
    expect(placeBeside(SHEET, at(0, 2), 'down')).toEqual(at(1, 0));
    expect(placeBeside(SHEET, at(1, 0), 'up')).toEqual(at(0, 3));
  });

  it('is nowhere at the two ends of the sheet', () => {
    expect(placeBeside(SHEET, at(0, 0), 'up')).toBeUndefined();
    expect(placeBeside(SHEET, at(1, 0), 'down')).toBeUndefined();
  });
});

describe('sections', () => {
  it('adds one at the end, or at an index, also to a sheet that has none', () => {
    expect(outline(addSection(SHEET, 'Hips'))).toEqual([...outline(SHEET), 'Hips:']);
    expect(outline(addSection(SHEET, 'Hips', 1))).toEqual(['Warm up: cat cow dog', 'Hips:', 'Rest: corpse']);
    expect(outline(addSection(NO_SECTIONS, 'Hips'))).toEqual(['Hips:']);
  });

  it('renames one', () => {
    expect(outline(renameSection(SHEET, 1, 'Silence'))).toEqual(['Warm up: cat cow dog', 'Silence: corpse']);
  });

  it('says how often one is practised, and changes nothing else', () => {
    const twice = repeatSection(SHEET, 1, 2);
    expect(twice.sections?.[1]).toEqual({ ...SHEET.sections?.[1], repeat: 2 });
    expect(twice.sections?.[0]).toBe(SHEET.sections?.[0]);
  });

  it('moves one with its steps to the index it has afterwards', () => {
    const three = frozen(addSection(SHEET, 'Hips'));
    expect(outline(moveSection(three, 0, 2))).toEqual(['Rest: corpse', 'Hips:', 'Warm up: cat cow dog']);
    expect(outline(moveSection(three, 2, 0))).toEqual(['Hips:', 'Warm up: cat cow dog', 'Rest: corpse']);
    expect(moveSection(three, 1, 1)).toBe(three);
  });

  it('removes one with its steps, and the last one too', () => {
    const one = frozen(removeSection(SHEET, 0));
    expect(outline(one)).toEqual(['Rest: corpse']);
    expect(removeSection(one, 0)).toEqual({ ...SHEET, sections: [] });
  });
});

describe('an index that does not exist', () => {
  const step = { pose: 'cat' };
  const noSection = 'There is no section at index 2: there are 2.';
  const noStep = 'There is no step in section 1 at index 1: there are 1.';

  it.each<[string, () => unknown, string]>([
    ['stepAt', () => stepAt(SHEET, at(1, 1)), noStep],
    ['addStep, section', () => addStep(SHEET, 2, step), noSection],
    ['addStep, index', () => addStep(SHEET, 1, step, 2), 'A step in section 1 cannot go to index 2: there are 1.'],
    ['addStep, half an index', () => addStep(SHEET, 1, step, 0.5), 'cannot go to index 0.5'],
    ['replaceStep', () => replaceStep(SHEET, at(1, 1), step), noStep],
    ['duplicateStep', () => duplicateStep(SHEET, at(1, 1)), noStep],
    ['removeStep', () => removeStep(SHEET, at(1, 1)), noStep],
    ['removeStep, section', () => removeStep(SHEET, at(2, 0)), noSection],
    ['moveStep, from', () => moveStep(SHEET, at(1, 1), at(0, 0)), noStep],
    ['moveStep, from and to', () => moveStep(SHEET, at(1, 1), at(1, 1)), noStep],
    ['moveStep, section to', () => moveStep(SHEET, at(0, 0), at(2, 0)), noSection],
    ['moveStep, index to', () => moveStep(SHEET, at(0, 0), at(0, 3)), 'cannot go to index 3'],
    ['placeBeside', () => placeBeside(SHEET, at(1, 1), 'up'), noStep],
    ['addSection', () => addSection(SHEET, 'Hips', 3), 'A section cannot go to index 3: there are 2.'],
    ['renameSection', () => renameSection(SHEET, 2, 'Hips'), noSection],
    ['repeatSection', () => repeatSection(SHEET, 2, 2), noSection],
    ['moveSection, from', () => moveSection(SHEET, 2, 0), noSection],
    ['moveSection, to', () => moveSection(SHEET, 0, 2), 'A section cannot go to index 2'],
    ['removeSection', () => removeSection(SHEET, 2), noSection],
    ['removeSection, negative', () => removeSection(SHEET, -1), 'There is no section at index -1'],
    ['removeSection, none there', () => removeSection(NO_SECTIONS, 0), 'there are 0'],
  ])('is an error: %s', (_name, run, message) => {
    expect(run).toThrow(message);
  });
});
