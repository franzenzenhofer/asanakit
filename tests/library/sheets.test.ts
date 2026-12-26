import { describe, expect, test } from 'vitest';
import { expandSheet, type SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { type Held, PRIMARY_SERIES, SURYA_A, SURYA_B } from './primary-series.js';

const { poses, sheets } = bundledLibrary();

const bundled = (id: string): SheetSpec => {
  const sheet = sheets.get(id);
  if (sheet === undefined) throw new Error(`No sheet "${id}" in the bundled library`);
  return sheet;
};

/** Every figure of a sheet, or of one of its sections, as the reference lists them. */
const figuresOf = (sheet: SheetSpec, section?: string): Held[] =>
  expandSheet(sheet).filter((step) => section === undefined || step.section === section)
    .map(({ pose: { id }, side, breath = 'free', count = 1 }) => ({ id, side, breath, count }));

/** Until baddha-konasana-a is drawn (E6-16), its place is held by the same seat before the fold. */
const STAND_IN = { missing: 'baddha-konasana-a', drawn: 'baddha-konasana' };

const asDrawn = (figure: Held): Held =>
  figure.id === STAND_IN.missing && !poses.has(figure.id) ? { ...figure, id: STAND_IN.drawn } : figure;

const primary = bundled('ashtanga-primary');

describe.each([
  { id: 'surya-namaskara-a', counts: 9, rounds: 5, reference: SURYA_A },
  { id: 'surya-namaskara-b', counts: 17, rounds: 3, reference: SURYA_B },
])('$id', ({ id, counts, rounds, reference }) => {
  const sheet = bundled(id);

  test(`has ${counts} counts between samasthiti and samasthiti`, () => {
    expect(reference).toHaveLength(counts + 2);
    expect(figuresOf(sheet)).toEqual(reference);
  });

  test(`is one section, practised ${rounds} times`, () => {
    expect(sheet.sections.map(({ repeat }) => repeat)).toEqual([rounds]);
  });

  test('is the same in the Primary sheet, which says where it is from', () => {
    const copy = primary.sections.find(({ name }) => name === sheet.name);
    expect({ ...copy, derivedFrom: [] }).toEqual(sheet.sections[0]);
    expect(copy?.derivedFrom.map((origin) => [origin.id, origin.name])).toEqual([[id, sheet.name]]);
  });
});

describe('ashtanga-primary', () => {
  test('is the two sun salutations and the three parts of the series', () => {
    expect(primary.sections.map(({ name }) => name)).toEqual(['Surya Namaskara A', 'Surya Namaskara B', ...Object.keys(PRIMARY_SERIES)]);
  });

  // A posture added to the library fails here until the sheet has it.
  test.each(Object.entries(PRIMARY_SERIES))('%s: every posture the library has, in the order of the reference', (section, reference) => {
    expect(figuresOf(primary, section)).toEqual(reference.map(asDrawn).filter(({ id }) => poses.has(id)));
  });

  test('says what is done several times', () => {
    const noted = primary.sections.flatMap(({ steps }) => steps).filter(({ note }) => note !== undefined);
    expect(noted.map(({ pose, note }) => [pose, note])).toEqual([
      ['navasana', 'Five times.'], ['urdhva-dhanurasana', 'Three times.'], ['savasana', 'Rest.'],
    ]);
  });
});

describe('hatha-beginner', () => {
  /** An estimate, no reference gives one: ten calm breaths a minute, and half a minute to show, enter or change a figure. */
  const SECONDS_A_BREATH = 6;
  const SECONDS_A_CHANGE = 30;

  test('takes the half hour it promises, with the changes of side', () => {
    const sheet = bundled('hatha-beginner');
    const rounds = new Map(sheet.sections.map(({ name, repeat }) => [name, repeat]));
    const steps = expandSheet(sheet);
    const held = steps.reduce((sum, { section, seconds, count = 1 }) =>
      sum + (rounds.get(section) ?? 1) * (seconds ?? count * SECONDS_A_BREATH), 0);
    const minutes = (held + (steps.length - 1) * SECONDS_A_CHANGE) / 60;
    expect(sheet.description).toContain('About half an hour');
    expect(minutes).toBeGreaterThan(27);
    expect(minutes).toBeLessThan(33);
  });
});
