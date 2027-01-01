import { parseAuthoredSheet, serializeSheet, type SheetSpecInput } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { editStep, HOLD_LIMITS, inUnit, seenFromChoices, sideChoices, stepDetails, type StepEdit } from './step-edits.js';

const PLACE = { section: 0, step: 1 };

const sheetWith = (step: string): SheetSpecInput => parseAuthoredSheet(
  `asanakit: 4\nkind: sheet\nid: new\nname: New\nsections:\n  - name: Practice\n    steps:\n      - pose: tadasana\n      - ${step}\nposes: [{ id: tadasana, name: Mountain }, { id: vrksasana, name: Tree }]\n`,
);

/** The line of the step after the edits, as the file has it. */
const lineAfter = (step: string, ...edits: readonly StepEdit[]): string => {
  const sheet = edits.reduce((next, edit) => editStep(next, PLACE, edit), sheetWith(step));
  const text = serializeSheet(sheet);
  expect(serializeSheet(parseAuthoredSheet(text))).toBe(text);
  return text.split('\n').filter((line) => line.includes('- { pose:')).at(1)?.trim() ?? text;
};

describe('an edit of a step', () => {
  it.each<[StepEdit, string]>([
    [{ side: 'both' }, '- { pose: vrksasana, side: both }'],
    [{ side: 'left' }, '- { pose: vrksasana, side: left }'],
    [{ hold: { unit: 'breaths', amount: 5 } }, '- { pose: vrksasana, count: 5 }'],
    [{ hold: { unit: 'seconds', amount: 90 } }, '- { pose: vrksasana, seconds: 90 }'],
    [{ breath: 'exhale' }, '- { pose: vrksasana, breath: exhale }'],
    [{ note: ' Look ahead ' }, '- { pose: vrksasana, note: Look ahead }'],
    [{ seenFrom: 'back' }, '- { pose: vrksasana, camera: back }'],
  ])('%j writes %s, and the way back leaves nothing', (edit, line) => {
    expect(lineAfter('{ pose: vrksasana }', edit)).toBe(line);
    const back: StepEdit = { side: 'none', hold: { unit: 'breaths', amount: 1 }, breath: 'unsaid', note: '  ', seenFrom: 'asana' };
    expect(lineAfter('{ pose: vrksasana }', edit, back)).toBe('- { pose: vrksasana }');
  });

  it('counts breaths or seconds, and never both', () => {
    expect(lineAfter('{ pose: vrksasana, count: 5 }', { hold: { unit: 'seconds', amount: 30 } })).toBe('- { pose: vrksasana, seconds: 30 }');
    expect(lineAfter('{ pose: vrksasana, seconds: 30 }', { hold: { unit: 'breaths', amount: 5 } })).toBe('- { pose: vrksasana, count: 5 }');
  });

  it('leaves everything else that the sheet says', () => {
    const next = editStep(sheetWith('{ pose: vrksasana, label: Tree, count: 5, x-mine: 1 }'), PLACE, { side: 'right' });
    expect(next.sections?.[0]?.steps).toEqual([{ pose: 'tadasana' }, { pose: 'vrksasana', label: 'Tree', count: 5, side: 'right', 'x-mine': 1 }]);
  });
});

describe('what a step says', () => {
  it('is told whole, also where the file says nothing', () => {
    expect(stepDetails(sheetWith('{ pose: vrksasana }'), PLACE)).toEqual({
      side: 'none', hold: { unit: 'breaths', amount: 1 }, breath: 'unsaid', note: '', seenFrom: 'asana',
    });
    expect(stepDetails(sheetWith('{ pose: vrksasana, side: left, seconds: 90, breath: hold, note: Calm, camera: top }'), PLACE)).toEqual({
      side: 'left', hold: { unit: 'seconds', amount: 90 }, breath: 'hold', note: 'Calm', seenFrom: 'top',
    });
    expect(stepDetails(sheetWith('{ pose: vrksasana, count: 8 }'), PLACE).hold).toEqual({ unit: 'breaths', amount: 8 });
  });

  it.each([['side', 'right'], ['bottom', 'bottom'], ['{ azimuth: 20 }', 'own']])('a camera %s is seen from %s', (camera, seenFrom) => {
    expect(stepDetails(sheetWith(`{ pose: vrksasana, camera: ${camera} }`), PLACE).seenFrom).toBe(seenFrom);
  });
});

describe('breaths and seconds', () => {
  it('last about as long when one takes the place of the other', () => {
    expect(inUnit({ unit: 'breaths', amount: 5 }, 'seconds')).toEqual({ unit: 'seconds', amount: 25 });
    expect(inUnit({ unit: 'seconds', amount: 90 }, 'breaths')).toEqual({ unit: 'breaths', amount: 18 });
    expect(inUnit({ unit: 'seconds', amount: 1 }, 'breaths')).toEqual({ unit: 'breaths', amount: 1 });
    expect(inUnit({ unit: 'seconds', amount: 7 }, 'seconds')).toEqual({ unit: 'seconds', amount: 7 });
  });
});

describe('a hold that changes its unit', () => {
  it.each([
    [{ unit: 'seconds', amount: 3600 }, 'breaths', 108], [{ unit: 'seconds', amount: 1 }, 'breaths', 1],
    [{ unit: 'breaths', amount: 1000 }, 'seconds', 3600], [{ unit: 'breaths', amount: 108 }, 'seconds', 540],
  ] as const)('%j in %s is %i, which its control can show', (hold, unit, amount) => {
    expect(inUnit(hold, unit)).toEqual({ unit, amount });
    expect(amount).toBeGreaterThanOrEqual(HOLD_LIMITS[unit].min);
    expect(amount).toBeLessThanOrEqual(HOLD_LIMITS[unit].max);
  });
});

describe('the choices', () => {
  it('have both sides for an asana that has them, and none for another', () => {
    expect(sideChoices({ hasSides: true, chosen: 'none' }).map(({ label }) => label)).toEqual(['One', 'Both sides', 'Left', 'Right']);
    expect(sideChoices({ hasSides: false, chosen: 'none' })).toEqual([]);
  });

  it('lead away from a side that the asana does not have', () => {
    expect(sideChoices({ hasSides: false, chosen: 'left' }).map(({ label }) => label)).toEqual(['One', 'Left']);
  });

  it('have the six angles, and one more only when the step has it', () => {
    const six = ['As in the asana', 'Front', 'Back', 'Left', 'Right', '3/4', 'Top'];
    expect(seenFromChoices('asana').map(({ label }) => label)).toEqual(six);
    expect(seenFromChoices('top').map(({ label }) => label)).toEqual(six);
    expect(seenFromChoices('bottom').map(({ label }) => label)).toEqual([...six, 'Below']);
    expect(seenFromChoices('own').map(({ label }) => label)).toEqual([...six, 'An angle of its own']);
  });
});
