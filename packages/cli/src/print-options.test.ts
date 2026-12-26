import { completeSheet } from '@franzenzenhofer/asanakit-engine';
import { expect, test } from 'vitest';
import { withPrintOptions } from './print-options.js';

const SHEET = completeSheet({ asanakit: 3, kind: 'sheet', id: 'week', name: 'Week', print: { paper: 'a4', columns: 3 }, sections: [] });

test('each option takes the place of the word of the same name, and the rest stays as the file says it', () => {
  expect(withPrintOptions(SHEET, {})).toEqual(SHEET);
  expect(withPrintOptions(SHEET, { paper: 'letter', style: 'outline' })).toEqual({ ...SHEET, print: { ...SHEET.print, paper: 'letter', style: 'outline' } });
  expect(withPrintOptions(SHEET, { columns: '5' }).print).toEqual({ ...SHEET.print, columns: 5 });
  expect(withPrintOptions(SHEET, { pages: '2' }).print).toEqual({ ...SHEET.print, columns: { pages: 2 } });
});

test.each([
  { given: { columns: '9' }, message: /^--columns: .*from 1 to 8, not 9/ },
  { given: { columns: '4', pages: '1' }, message: /^--columns and --pages both say how many figures stand in a row/ },
  { given: { pages: '0' }, message: /^--pages must be a whole number from 1/ },
  { given: { style: 'crayon' }, message: /^Unknown style "crayon"/ },
])('$given is an error that names the option', ({ given, message }) => {
  expect(() => withPrintOptions(SHEET, given)).toThrow(message);
});
