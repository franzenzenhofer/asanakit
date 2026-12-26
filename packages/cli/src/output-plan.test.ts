import { Command } from 'commander';
import { describe, expect, test } from 'vitest';
import { registerRenderCommands } from './commands/render.js';
import { formatOfFile, type OutputPlan, pagePath, planRender, planSheet, planShowcase, planStrip, planViewer } from './output-plan.js';

interface Output {
  readonly call: string;
  readonly plan: (given: readonly string[]) => OutputPlan;
  readonly useless: readonly string[];
}

const FIGURE = [
  '--style', '--width', '--height', '--left-color', '--right-color', '--joints', '--caption', '--gaze', '--breath',
  '--muscles', '--no-muscles', '--background',
];

/** What a sheet file says itself, and what only a grid has. */
const NOT_FOR_SHEET_FILES = [...FIGURE.filter((option) => option !== '--style'), '--camera', '--sheet-title', '--numbered'];

const planSpec = (out: string) => (given: readonly string[]): OutputPlan => planSheet(out, [], ['--spec', ...given]);

/** Every way to call a drawing command, and which of the options that command offers do nothing there. */
const OUTPUTS: readonly Output[] = [
  { call: 'render -o a.svg', plan: (given) => planRender('a.svg', given), useless: ['--scale'] },
  { call: 'render -o a.png', plan: (given) => planRender('a.png', given), useless: [] },
  { call: 'render -o a.pdf', plan: (given) => planRender('a.pdf', given), useless: ['--scale'] },
  { call: 'render -o a.html', plan: (given) => planRender('a.html', given), useless: [...FIGURE.filter((option) => option !== '--style'), '--title', '--scale'] },
  { call: 'sheet tree -o a.svg', plan: (given) => planSheet('a.svg', ['tree'], given), useless: ['--paper', '--pages', '--scale'] },
  { call: 'sheet tree -o a.png', plan: (given) => planSheet('a.png', ['tree'], given), useless: ['--paper', '--pages'] },
  { call: 'sheet tree -o a.pdf', plan: (given) => planSheet('a.pdf', ['tree'], given), useless: ['--paper', '--pages', '--scale'] },
  { call: 'strip tree boat -o a.svg', plan: (given) => planStrip('a.svg', given), useless: ['--scale'] },
  { call: 'strip tree boat -o a.png', plan: (given) => planStrip('a.png', given), useless: [] },
  { call: 'sheet --spec -o a.svg', plan: planSpec('a.svg'), useless: [...NOT_FOR_SHEET_FILES, '--scale'] },
  { call: 'sheet --spec -o a.png', plan: planSpec('a.png'), useless: NOT_FOR_SHEET_FILES },
  { call: 'sheet --spec -o a.pdf', plan: planSpec('a.pdf'), useless: [...NOT_FOR_SHEET_FILES, '--scale'] },
  { call: 'sheet --spec -o a.html', plan: planSpec('a.html'), useless: [...NOT_FOR_SHEET_FILES, '--scale'] },
];

const program = new Command();
registerRenderCommands(program);

/** They choose what a sheet is made of, which has its own test below. */
const SOURCES = ['--all', '--sheet', '--spec'];

const offeredBy = (call: string): string[] => {
  const command = program.commands.find((known) => known.name() === call.split(' ')[0]);
  return (command?.options ?? []).map((option) => option.long ?? '').filter((name) => !SOURCES.includes(name));
};

describe.each(OUTPUTS)('$call', ({ call, plan, useless }) => {
  test.each(offeredBy(call))('%s', (option) => {
    if (useless.includes(option)) expect(() => plan([option])).toThrow(`${option}: no effect on `);
    else expect(() => plan([option])).not.toThrow();
  });

  test('the table names only options that the command offers', () => {
    expect(offeredBy(call)).toEqual(expect.arrayContaining([...useless]));
  });
});

test('one error names every option without effect, those that have one, and what each is for', () => {
  expect(() => planSheet('a.svg', ['tree'], ['--paper', '--scale'])).toThrow(/ --paper is for the pages of a sheet file \(--spec\)\. --scale is for a \.png file\.$/);
  expect(() => planSheet('a.svg', [], ['--spec', '--gaze', '--breath'])).toThrow(
    / --gaze, --breath are for a picture of one pose, a contact sheet, a strip of frames\.$/,
  );
  expect(() => planRender('a.html', ['--out', '--style', '--gaze', '--scale'])).toThrow(
    '--gaze, --scale: no effect on a page with the 3D viewer as html. Options that have one: --out, --lib, --style, --camera, --settle',
  );
});

describe('the format', () => {
  test.each([
    ['a.svg', 'picture', 'svg'],
    ['deep.er/A.PNG', 'picture', 'png'],
    ['a.pdf', 'picture', 'pdf'],
    ['a.html', 'posePage', 'html'],
  ])('render -o %s', (out, kind, format) => {
    expect(planRender(out, [])).toEqual({ kind, format });
  });

  test.each([
    ['render -o a.gif', () => planRender('a.gif', []), '--out a.gif: "gif" is not a format of this command. Allowed: svg, png, pdf, html'],
    ['render -o a', () => planRender('a', []), '--out a: the file has no extension. Allowed: svg, png, pdf, html'],
    ['render -o v1.2/a', () => planRender('v1.2/a', []), '--out v1.2/a: the file has no extension. Allowed: svg, png, pdf, html'],
    ['sheet tree -o a.html', () => planSheet('a.html', ['tree'], []), '"html" is not a format of this command. Allowed: svg, png, pdf'],
    ['strip -o a.html', () => planStrip('a.html', []), '"html" is not a format of this command. Allowed: svg, png'],
    ['sheet --spec -o a.gif', () => planSheet('a.gif', [], ['--spec']), '"gif" is not a format of this command. Allowed: svg, png, pdf, html'],
  ])('%s is an error that names the allowed ones', (_, plan, message) => {
    expect(plan).toThrow(message);
  });

  test('a command brings the formats it can write', () => {
    expect(formatOfFile('a.glb', ['glb', 'gltf'])).toBe('glb');
  });
});

describe('what a sheet is made of', () => {
  test.each([
    { refs: ['tree'], given: [], kind: 'contactSheet' },
    { refs: [], given: ['--all'], kind: 'contactSheet' },
    { refs: [], given: ['--sheet'], kind: 'contactSheet' },
    { refs: [], given: ['--spec'], kind: 'sheetFile' },
  ])('poses $refs with $given make a $kind', ({ refs, given, kind }) => {
    expect(planSheet('a.svg', refs, given).kind).toBe(kind);
  });

  test.each([
    { refs: ['tree', 'boat'], given: ['--all'], named: 'the poses tree boat, --all' },
    { refs: ['tree'], given: ['--sheet'], named: 'the poses tree, --sheet' },
    { refs: ['tree'], given: ['--spec'], named: 'the poses tree, --spec' },
    { refs: [], given: ['--sheet', '--all', '--spec'], named: '--all, --sheet, --spec' },
  ])('poses $refs with $given are an error', ({ refs, given, named }) => {
    expect(() => planSheet('a.svg', refs, given)).toThrow(`one of these, not from several: ${named}`);
  });

  test('nothing is an error', () => {
    expect(() => planSheet('a.svg', [], [])).toThrow('Nothing to render');
  });
});

describe('a page with the viewer', () => {
  test('is HTML, and view may leave its name out', () => {
    expect(() => planViewer(undefined)).not.toThrow();
    expect(() => planViewer('a.html')).not.toThrow();
    expect(() => planViewer('a.svg')).toThrow('--out a.svg: "svg" is not a format of this command. Allowed: html');
    expect(() => planShowcase('a.pdf', ['tree'], [])).toThrow('Allowed: html');
  });

  test('of several poses is made of one source, and a sheet file is none for it', () => {
    expect(() => planShowcase('a.html', ['tree'], ['--out', '--title'])).not.toThrow();
    expect(() => planShowcase('a.html', [], ['--sheet'])).not.toThrow();
    expect(() => planShowcase('a.html', ['tree'], ['--sheet'])).toThrow('not from several: the poses tree, --sheet');
    expect(() => planShowcase('a.html', [], [])).toThrow(/pass pose ids or --all or --sheet <id>$/);
  });
});

describe('the names of several files', () => {
  test('a single page keeps the name', () => {
    expect(pagePath('out/a.b.svg', { index: 0, count: 1 })).toBe('out/a.b.svg');
  });

  test('pages are numbered before the extension, as wide as the last number', () => {
    expect(pagePath('out/a.b.PNG', { index: 1, count: 3 })).toBe('out/a.b-2.PNG');
    expect(pagePath('a.svg', { index: 8, count: 10 })).toBe('a-09.svg');
  });
});
