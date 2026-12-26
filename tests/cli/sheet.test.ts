/** `asanakit sheet` as somebody starts it: every option has its effect or is an error, and the files of several pages keep out of each other's way. */
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { asanakit } from './command-line.js';

/** A sheet that needs nothing from outside. Four figures in a row and four rows on a page of A4, so 33 steps are three pages. */
const sheetOf = (steps: number): string => `asanakit: 3
kind: sheet
id: week
name: Week
sections: [{ name: All, steps: [${Array.from({ length: steps }, () => '{ pose: loose }').join(', ')}] }]
poses: [{ id: loose, name: Loose, shows: left, figure: { joints: { thighL: { flex: 60 } } } }]
`;

const THREE_PAGES = 33;

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'cli-sheet-'));
  await writeFile(join(folder, 'week.sheet.yaml'), sheetOf(THREE_PAGES));
});

afterEach(() => rm(folder, { recursive: true }));

const at = (name: string): string => join(folder, name);
const written = async (): Promise<string[]> => (await readdir(folder)).filter((name) => name !== 'week.sheet.yaml').sort();
const print = (...args: string[]): ReturnType<typeof asanakit> => asanakit('sheet', '--spec', at('week.sheet.yaml'), ...args);

describe('a sheet of three pages', () => {
  test('is three files, and stdout names them in their order', async () => {
    const files = ['week-1.svg', 'week-2.svg', 'week-3.svg'];
    expect(print('-o', at('week.svg'))).toMatchObject({ status: 0, stdout: files.map((name) => `${at(name)}\n`).join(''), stderr: '' });
    expect(await written()).toEqual(files);
    const pages = await Promise.all(files.map((name) => readFile(at(name), 'utf8')));
    expect(pages.map((page) => /data-sheet-page="(\d+)"/.exec(page)?.[1])).toEqual(['1', '2', '3']);
  });

  test('is one PDF', async () => {
    expect(print('-o', at('week.pdf'))).toMatchObject({ status: 0, stdout: `${at('week.pdf')}\n`, stderr: '' });
    expect(await written()).toEqual(['week.pdf']);
    expect((await readFile(at('week.pdf'))).toString('latin1').match(/\/Type \/Page\b/g)).toHaveLength(3);
  });

  test.each([
    { out: 'week', message: 'the file has no extension. Allowed: svg, png, pdf, html' },
    { out: 'week.jpg', message: '"jpg" is not a format of this command. Allowed: svg, png, pdf, html' },
  ])('to $out is an error, and nothing is written', async ({ out, message }) => {
    expect(print('-o', at(out))).toMatchObject({ status: 1, stdout: '', stderr: `asanakit: --out ${at(out)}: ${message}\n` });
    expect(await written()).toEqual([]);
  });

  test('writes no page when a folder has the name of one', async () => {
    await mkdir(at('week-2.svg'));
    expect(print('-o', at('week.svg'))).toMatchObject({
      status: 1, stdout: '', stderr: `asanakit: --out: ${at('week-2.svg')} is a folder. Choose another name for the file.\n`,
    });
    expect(await written()).toEqual(['week-2.svg']);
  });
});

describe('pages of an earlier print', () => {
  test('stay as they are, and a message names those that do not belong to this one', async () => {
    for (const name of ['week.svg', 'week-3.svg', 'week-04.svg', 'week-2026.svg', 'week-3.png', 'weekend-3.svg', 'week-a.svg']) await writeFile(at(name), name);
    await writeFile(at('week.sheet.yaml'), sheetOf(20));
    expect(print('-o', at('week.svg'))).toMatchObject({
      status: 0,
      stdout: `${at('week-1.svg')}\n${at('week-2.svg')}\n`,
      stderr: `asanakit: not pages of this print, but named like them: week-04.svg, week-3.svg, week.svg in ${folder}. Delete them if they are from an earlier one.\n`,
    });
    for (const name of ['week.svg', 'week-3.svg', 'week-04.svg']) expect(await readFile(at(name), 'utf8')).toBe(name);
  });

  test('are named beside a print of a single page too, and not when the same print runs again', async () => {
    print('-o', at('week.svg'));
    expect(print('-o', at('week.svg')).stderr).toBe('');
    await writeFile(at('week.sheet.yaml'), sheetOf(1));
    const { status, stdout, stderr } = print('-o', at('week.svg'));
    expect({ status, stdout }).toEqual({ status: 0, stdout: `${at('week.svg')}\n` });
    expect(stderr).toContain('named like them: week-1.svg, week-2.svg, week-3.svg in ');
  });
});

describe('an option', () => {
  test('that the file has a word for in `print` counts in its place, for this print', async () => {
    expect(print('-o', at('week.svg'), '--style', 'outline', '--columns', '8', '--paper', 'letter')).toMatchObject({ status: 0, stderr: '' });
    expect(await written()).toEqual(['week.svg']);
    const page = await readFile(at('week.svg'), 'utf8');
    for (const part of ['data-style="outline"', 'width="215.9mm"']) expect(page).toContain(part);
    expect(await readFile(at('week.sheet.yaml'), 'utf8')).toBe(sheetOf(THREE_PAGES));
  });

  test.each([
    { given: ['--camera', 'back'], message: '--camera: no effect on the pages of a sheet file (--spec) as svg. Options that have one: ' },
    { given: ['--sheet-title', 'Monday'], message: '--sheet-title: no effect on the pages of a sheet file (--spec) as svg. ' },
    { given: ['--scale', '300'], message: '--scale is for a .png file.' },
    { given: ['--columns', '9'], message: '--columns: print.columns: this must be a whole number from 1 to 8, not 9' },
    { given: ['--columns', '1.5'], message: '--columns must be a whole number from 1, got "1.5"' },
    { given: ['--columns', '5', '--pages', '1'], message: '--columns and --pages both say how many figures stand in a row. Leave one out.' },
    { given: ['--style', 'crayon'], message: 'Unknown style "crayon"' },
    { given: ['--lib', '.'], message: 'week.sheet.yaml, because it carries every pose whole' },
    { given: ['--spec', 'other.sheet.yaml'], message: '--spec: given twice, and only one can count. Leave one out.' },
    { given: ['--muscles', '--no-muscles'], message: '--muscles and --no-muscles contradict each other. Leave one out.' },
  ])('$given is an error of one line, and nothing is written', async ({ given, message }) => {
    const { status, stdout, stderr } = print('-o', at('week.svg'), ...given);
    expect({ status, stdout }).toEqual({ status: 1, stdout: '' });
    expect(stderr).toContain(message);
    expect(stderr).toMatch(/^asanakit: .*\n$/);
    expect(await written()).toEqual([]);
  });
});
