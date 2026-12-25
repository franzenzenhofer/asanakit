/** Whoever names no style gets the traditional figure, at every way into the engine and the CLI. */
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { bundledLibrary, readViewerBundle } from '@franzenzenhofer/asanakit';
import {
  blankSheet,
  completeSheet,
  DEFAULT_STYLE_ID,
  layoutGrid,
  layoutSheet,
  parseSheet,
  type PoseSpec,
  renderSheetPages,
  renderSvg,
  serializeSheet,
  type SheetSpecInput,
  solvePose,
} from '@franzenzenhofer/asanakit-engine';
import { buildShowcaseHtml } from '@franzenzenhofer/asanakit-three';

const { poses } = bundledLibrary();

const poseOf = (id: string): PoseSpec => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`The bundled library has no pose "${id}"`);
  return pose;
};

const IDS = ['tadasana', 'balasana'];
const FIGURES = IDS.map(poseOf);

const SHEET: SheetSpecInput = { ...blankSheet(), id: 'two', name: 'Two', sections: [{ name: 'All', steps: IDS.map((pose) => ({ pose })) }] };

/** The style each figure of a picture or page says it is drawn in. */
const stylesIn = (text: string): string[] => [...text.matchAll(/ data-style="([^"]*)"/g)].map((match) => match[1] ?? '');

test('the default style is the traditional figure', () => {
  expect(DEFAULT_STYLE_ID).toBe('stick');
});

describe('the engine and the pages, without a style', () => {
  test('renderSvg', () => {
    expect(stylesIn(renderSvg(poseOf('tadasana')))).toEqual(['stick']);
  });

  test('a grid', () => {
    const grid = layoutGrid(FIGURES, { columns: 2, cellWidth: 200, cellHeight: 260 });
    expect(renderSheetPages(grid).flatMap(stylesIn)).toEqual(['stick', 'stick']);
  });

  test('a sheet file, and the pages printed from it', () => {
    expect(completeSheet(SHEET).style).toBe('stick');
    const sheet = parseSheet(serializeSheet(SHEET), 'two.sheet.yaml');
    expect(sheet.style).toBe('stick');
    expect(renderSheetPages(layoutSheet(sheet, { library: poses })).flatMap(stylesIn)).toEqual(['stick', 'stick']);
  });

  test('the page with the 3D viewer and the gallery', async () => {
    const entries = FIGURES.map((pose) => ({ pose, skeleton: solvePose(pose) }));
    const styles = stylesIn(buildShowcaseHtml(entries, { bundle: await readViewerBundle() }));
    expect(new Set(styles)).toEqual(new Set(['stick']));
  });
});

describe('the CLI, without --style', () => {
  let folder: string;

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'default-style-'));
    await writeFile(join(folder, 'two.sheet.yaml'), serializeSheet(SHEET));
  });

  afterAll(() => rm(folder, { recursive: true }));

  const run = (...args: string[]): void => {
    const node = ['--conditions=asanakit-source', '--import', 'tsx', 'packages/cli/src/bin.ts'];
    const { status, stderr } = spawnSync(process.execPath, [...node, ...args], {
      encoding: 'utf8',
      env: { ...process.env, TMPDIR: folder },
    });
    expect({ status, stderr }).toEqual({ status: 0, stderr: '' });
  };

  test.each([
    { command: 'render', args: ['render', 'tadasana'], file: 'one.svg' },
    { command: 'render to a page', args: ['render', 'tadasana'], file: 'one.html' },
    { command: 'sheet', args: ['sheet', ...IDS], file: 'many.svg' },
    { command: 'html', args: ['html', ...IDS], file: 'many.html' },
  ])('$command', async ({ args, file }) => {
    const out = join(folder, file);
    run(...args, '-o', out);
    expect(new Set(stylesIn(await readFile(out, 'utf8')))).toEqual(new Set(['stick']));
  });

  test('sheet --spec', async () => {
    const out = join(folder, 'printed.html');
    run('sheet', '--spec', join(folder, 'two.sheet.yaml'), '-o', out);
    expect(new Set(stylesIn(await readFile(out, 'utf8')))).toEqual(new Set(['stick']));
  });

  test('sequence', async () => {
    const out = join(folder, 'sequence');
    run('sequence', 'surya-namaskara-a', '-o', out);
    const texts = await Promise.all((await readdir(out)).map((file) => readFile(join(out, file), 'utf8')));
    expect(new Set(texts.flatMap(stylesIn))).toEqual(new Set(['stick']));
  });
});
