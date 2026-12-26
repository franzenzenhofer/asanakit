import { describe, expect, test } from 'vitest';
import { parsePose, type PoseSpec } from '../format/index.js';
import { solvePose } from '../solve.js';
import { type GridOptions, layoutGrid, type PlacedPose, renderSheetPages } from './index.js';

const pose = (id: string, more = ''): PoseSpec =>
  parsePose(`asanakit: 3\nkind: pose\nid: ${id}\nname: ${id}\n${more}`, `${id}.pose.yaml`);

const POSES = ['a', 'b', 'c', 'd', 'e'].map((id) => pose(id));
const LYING = pose('lying', 'figure: { root: { pitch: 90 } }\ncamera: side\n');

const GRID: GridOptions = { columns: 3, cellWidth: 200, cellHeight: 260 };

/** The one page of a grid. */
const drawn = (poses: readonly PoseSpec[], options: Partial<GridOptions> = {}): string => {
  const pages = renderSheetPages(layoutGrid(poses, { ...GRID, ...options }));
  expect(pages).toHaveLength(1);
  return pages.join('');
};

const placed = (poses: readonly PoseSpec[], options: Partial<GridOptions> = {}): PlacedPose[] =>
  layoutGrid(poses, { ...GRID, ...options }).pages.flatMap(({ cells }) => cells.filter((cell) => cell.kind === 'pose'));

describe('the grid', () => {
  test('puts every pose on one page, row by row, in cells of the size that was asked for', () => {
    expect(placed(POSES).map(({ step, index, x, y, width, height }) => [step.label, index, x, y, width, height])).toEqual([
      ['a', 1, 0, 0, 200, 260],
      ['b', 2, 200, 0, 200, 260],
      ['c', 3, 400, 0, 200, 260],
      ['d', 4, 0, 260, 200, 260],
      ['e', 5, 200, 260, 200, 260],
    ]);
  });

  test('makes the page as large as its columns and rows', () => {
    expect(drawn(POSES)).toMatch(/^<svg [^>]*viewBox="0 0 600 520" width="600px" height="520px"/);
  });

  test('stays one page, however many poses there are and however uneven the size of a cell is', () => {
    const many = Array.from({ length: 200 }, (_, i) => pose(`p${i}`));
    expect(drawn(many, { columns: 1, cellHeight: 33.3, heading: 'Many' })).toContain('data-cell="200"');
  });

  test('of no poses is an empty page', () => {
    expect(drawn([])).not.toContain('data-cell');
  });

  test('draws all figures at one scale, and the figures of a row on one floor', () => {
    const [standing, lying] = placed([pose('standing'), LYING]);
    expect(standing?.stand.scale).toBeGreaterThan(0);
    expect(lying?.stand).toEqual(standing?.stand);
  });
});

describe('the words of a grid', () => {
  test('a heading stands above the cells and makes the page higher', () => {
    const band = placed(POSES, { heading: 'Primary Series' })[0]?.y ?? 0;
    expect(band).toBeGreaterThan(20);
    expect(drawn(POSES, { heading: 'Primary Series' })).toContain('>Primary Series</text>');
    expect(layoutGrid(POSES, { ...GRID, heading: 'Primary Series' }).size.height).toBe(520 + band);
    expect(Number.isInteger(band)).toBe(true);
    expect(drawn(POSES)).not.toContain('data-layer="header"');
  });

  test('numbers stand in the cells only when asked for', () => {
    expect(drawn(POSES, { numbered: true })).toContain('>5</text>');
    expect(drawn(POSES)).not.toContain('>5</text>');
  });

  test('the only page has no page number', () => {
    expect(drawn(POSES)).not.toContain('1 / 1');
  });

  test('teaching cues get room below every figure of the sheet', () => {
    const cued = pose('cued', 'cues: [Lift the chest]\n');
    expect(drawn([cued, ...POSES], { drawing: { caption: true } })).toContain('>Lift the chest</text>');
    expect(drawn([cued, ...POSES])).not.toContain('Lift the chest');
    const floors = [true, false].map((caption) => placed([...POSES, cued], { drawing: { caption } })[0]?.stand.floor ?? NaN);
    expect(floors[0]).toBeLessThan(floors[1] ?? NaN);
  });
});

describe('how the figures of a grid are drawn', () => {
  test('style, colours, camera and muscles count for every cell', () => {
    const look: NonNullable<GridOptions['drawing']> = { style: 'anatomy', styleOverride: { figure: { strokeLeft: '#112233' } }, muscles: false };
    const svg = drawn(POSES, { drawing: { ...look, camera: 'side' } });
    expect(svg.match(/data-style="anatomy"/g)).toHaveLength(5);
    expect(svg).toContain('#112233');
    expect(svg).not.toContain('data-muscle=');
    expect(svg).not.toBe(drawn(POSES, { drawing: look }));
  });

  test('the background is the one of the style, unless another one is given', () => {
    const page = (drawing: NonNullable<GridOptions['drawing']>): string | undefined =>
      /<rect [^>]*fill="([^"]*)"/.exec(drawn(POSES, { drawing }))?.[1];
    const tinted = { styleOverride: { background: '#fdf6ec' } };
    expect(page(tinted)).toBe('#fdf6ec');
    expect(page({ ...tinted, background: 'none' })).toBe('none');
  });

  test.each(['outline', 'anatomy', 'stick'] as const)('the paper inside a figure is the paper of the page: %s', (style) => {
    const block = pose('block', 'props: [{ type: block, at: wristL }]\n');
    const paperOf = (drawing: NonNullable<GridOptions['drawing']>): Set<string | undefined> => {
      const inside = [...drawn([block], { drawing: { ...drawing, style } }).matchAll(/data-part="(?:[\w-]*(?:inside|opening)|head)"[^>]* fill="([^"]*)"/g)];
      expect(inside.length).toBeGreaterThan(0);
      return new Set(inside.map(([, fill]) => fill));
    };
    expect(paperOf({ background: '#ffffcc' })).toEqual(new Set(['#ffffcc']));
    expect(paperOf({ styleOverride: { background: '#fdf6ec' } })).toEqual(new Set(['#fdf6ec']));
    expect(paperOf({ background: 'none' })).toEqual(new Set(['#ffffff']));
  });

  test('a head that is filled with a colour of its own keeps it on every paper', () => {
    const headOf = (drawing: NonNullable<GridOptions['drawing']>): string | undefined =>
      /data-part="head"[^>]* fill="([^"]*)"/.exec(drawn([pose('a')], { drawing: { background: '#ffffcc', ...drawing } }))?.[1];
    expect(headOf({ style: 'solid' })).toBe('#111111');
    expect(headOf({ styleOverride: { head: { fill: '#ffffff' } } })).toBe('#ffffff');
    expect(headOf({ style: 'blueprint' })).toBe('#ffffcc');
  });

  test('a skeleton that is handed in is drawn, also for the second of two poses with one id', () => {
    const skeletons = [solvePose(LYING), solvePose(pose('same'))];
    const cells = layoutGrid([pose('same'), pose('same')], GRID, skeletons).pages.flatMap((page) => page.cells);
    expect(cells.map((cell) => (cell.kind === 'pose' ? cell.skeleton : undefined))).toEqual(skeletons);
  });

  test('a list of skeletons that is too short is an error', () => {
    expect(() => layoutGrid(POSES, GRID, [solvePose(LYING)])).toThrow('1 skeletons for 5 figures');
  });
});
