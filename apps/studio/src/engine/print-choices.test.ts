import { contentHash, parseAuthoredSheet, parseSheet } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { columnsFor, fitChoices, fitOf, isPracticeShown, perRowChoices, printedSource, togglePractice, withPrint } from './print-choices.js';

const TEXT = 'asanakit: 3\nkind: sheet\nid: new\nname: New\nprint: { columns: 3, show: { cues: true } }\n';

describe('a choice for the print', () => {
  it('changes what it names and leaves the rest as it was, without writing defaults into the sheet', () => {
    const sheet = parseAuthoredSheet(TEXT);
    expect(withPrint(sheet, { paper: 'letter' })).toEqual({ ...sheet, print: { columns: 3, show: { cues: true }, paper: 'letter' } });
    expect(withPrint(sheet, { show: { notes: false } }).print).toEqual({ columns: 3, show: { cues: true, notes: false } });
    expect(sheet.print).toEqual({ columns: 3, show: { cues: true } });
  });

  it('does the same to a sheet that is complete, and to one that says nothing about its print', () => {
    expect(withPrint(parseSheet(TEXT), { style: 'solid' }).print).toEqual({ ...parseSheet(TEXT).print, style: 'solid' });
    const plain = parseAuthoredSheet('asanakit: 3\nkind: sheet\nid: new\nname: New\n');
    expect(withPrint(plain, { show: { cues: true } }).print).toEqual({ show: { cues: true } });
  });

  it('may be the footer, which is gone when it is empty', () => {
    const sheet = withPrint(parseAuthoredSheet(TEXT), { footer: 'Tuesday, 18:00' });
    expect(sheet).toMatchObject({ footer: 'Tuesday, 18:00', print: { columns: 3 } });
    expect(withPrint(sheet, { paper: 'a4' }).footer).toBe('Tuesday, 18:00');
    expect(withPrint(sheet, { footer: '' })).not.toHaveProperty('footer');
  });
});

describe('the text of a sheet as it is printed', () => {
  it('says the same as before when nothing was chosen', async () => {
    const { text, bases } = printedSource({ text: TEXT, bases: ['base'] }, parseSheet(TEXT));
    expect(await contentHash(parseAuthoredSheet(text))).toBe(await contentHash(parseAuthoredSheet(TEXT)));
    expect(bases).toEqual(['base']);
  });

  it('says what was chosen', () => {
    const chosen = withPrint(parseSheet(TEXT), { paper: 'letter', footer: 'Tuesday' });
    expect(parseAuthoredSheet(printedSource({ text: TEXT }, chosen).text)).toMatchObject({ footer: 'Tuesday', print: { paper: 'letter', columns: 3 } });
  });
});

describe('Fit to', () => {
  it('is a number of pages, or free with a number of asanas in a row', () => {
    expect([{ pages: 1 }, { pages: 2 }, 4].map(fitOf)).toEqual(['1', '2', 'free']);
    expect(columnsFor('2', 5)).toEqual({ pages: 2 });
    expect(columnsFor('free', 5)).toBe(5);
  });

  it('offers one page, two pages and free, and what the sheet asks for besides', () => {
    expect(fitChoices(4).map(({ label }) => label)).toEqual(['One page', 'Two pages', 'Free']);
    expect(fitChoices({ pages: 5 }).map(({ label }) => label)).toEqual(['One page', 'Two pages', '5 pages', 'Free']);
  });

  it('offers two to eight in a row, and one where the sheet has it', () => {
    expect(perRowChoices(4).map(({ value }) => value)).toEqual(['2', '3', '4', '5', '6', '7', '8']);
    expect(perRowChoices(1).map(({ value }) => value)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  });
});

it('breaths and sides are one choice, which may be mixed', () => {
  const { show } = parseSheet(TEXT).print;
  expect(isPracticeShown(show)).toBe(true);
  expect(isPracticeShown({ ...show, side: false })).toBe('mixed');
  expect(isPracticeShown({ ...show, ...togglePractice(show) })).toBe(false);
  const none = { ...show, breath: false, count: false, side: false };
  for (const some of [none, { ...none, breath: true }]) expect(isPracticeShown({ ...some, ...togglePractice(some) })).toBe(true);
});
