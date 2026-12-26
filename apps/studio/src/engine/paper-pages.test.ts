import { expandSheet, layoutSheet, parseSheet, renderSheetPages, type SheetSpec } from '@franzenzenhofer/asanakit-engine';
import { describe, expect, it } from 'vitest';
import { layPages } from './paper-pages.js';
import { librarySheet } from './library.js';
import { readSheet } from './sheet-reading.js';

const paperOf = async (id: string): Promise<SheetSpec> => {
  const { paper } = await readSheet(librarySheet(id) ?? { text: '' });
  if (paper === undefined) throw new Error(id);
  return paper;
};

const hatha = await paperOf('hatha-beginner');

describe('the pages of a sheet on the screen', () => {
  it('are the pages that are printed', () => {
    expect(layPages(hatha).pages.map(({ svg }) => svg)).toEqual(renderSheetPages(layoutSheet(hatha)));
  });

  it('are as wide as it takes to read their smallest letters, on any paper', () => {
    for (const print of [hatha.print, { ...hatha.print, columns: 1 }, { ...hatha.print, orientation: 'landscape' as const }]) {
      for (const { svg, width, readableWidth } of layPages({ ...hatha, print }).pages) {
        const smallest = Math.min(...[...svg.matchAll(/font-size="([\d.]+)"/g)].map(([, size]) => Number(size)));
        const millimetres = (width * 25.4) / 96;
        expect((smallest / millimetres) * readableWidth).toBeCloseTo(1, 6);
      }
    }
  });

  it('tell how much of their width is an empty edge', () => {
    expect(layPages(hatha).pages[0]?.edge).toBeCloseTo(layoutSheet(hatha).margin / layoutSheet(hatha).size.width, 9);
  });

  it('have every step in words, in the order of the paper, below the name of its section', () => {
    const texts = layPages(hatha).pages.flatMap((page) => page.texts);
    expect(texts.slice(0, 2)).toEqual([
      { kind: 'section', text: 'Arriving' },
      { kind: 'step', text: 'Step 1, Easy Seat, front view and a little from above, 10 breaths, breathe freely.' },
    ]);
    expect(texts.filter(({ kind }) => kind === 'step')).toHaveLength(expandSheet(hatha).length);
    expect(texts.map(({ text }) => text)).toContain('Step 7, Low Lunge, view from the right, left side, 5 breaths, inhale.');
  });

  it('tell where every figure stands, within the paper and none over another', () => {
    const { pages } = layPages(hatha);
    expect(pages.flatMap(({ cells }) => cells.map(({ number }) => number))).toEqual(expandSheet(hatha).map((_, index) => index + 1));
    for (const { cells, width, height } of pages) {
      for (const cell of cells) {
        expect(Math.min(cell.x, cell.y)).toBeGreaterThan(0);
        expect(cell.x + cell.width).toBeLessThan(width);
        expect(cell.y + cell.height).toBeLessThan(height);
        const over = cells.filter((other) => other !== cell && other.x < cell.x + cell.width - 1 && cell.x < other.x + other.width - 1
          && other.y < cell.y + cell.height - 1 && cell.y < other.y + other.height - 1);
        expect(over).toEqual([]);
      }
    }
  });

  it('say the rounds, and the cues where the paper has them', () => {
    const [arriving, ...others] = hatha.sections;
    if (arriving === undefined) throw new Error('no section');
    const sheet = { ...hatha, print: { ...hatha.print, show: { ...hatha.print.show, cues: true } }, sections: [{ ...arriving, repeat: 2 }, ...others] };
    const [title, step] = layPages(sheet).pages[0]?.texts ?? [];
    expect(title?.text).toBe('Arriving, 2 rounds');
    expect(step?.text).toContain(expandSheet(hatha)[0]?.pose.cues[0]);
  });

  it('say a section without steps, and rounds without a name, as they are printed', () => {
    const [arriving] = hatha.sections;
    if (arriving === undefined) throw new Error('no section');
    const sections = [{ ...arriving, name: 'Opening', repeat: 2, steps: [] }, { ...arriving, name: '', repeat: 3, steps: [] }, { ...arriving, name: '', repeat: 1, steps: [] }, arriving];
    const [page] = layPages({ ...hatha, sections }).pages;
    expect(page?.texts.filter(({ kind }) => kind === 'section').map(({ text }) => text)).toEqual(['Opening, 2 rounds', '3 rounds', 'Arriving']);
    expect(page?.svg).toContain('Opening');
  });

  it('have only the name of a sheet without steps', () => {
    expect(layPages(parseSheet('asanakit: 3\nkind: sheet\nid: new\nname: New\n')).pages[0]?.texts).toEqual([]);
  });

  it('say on which paper they lie, and how many figures were put in a row', () => {
    const { pages, columns } = layPages({ ...hatha, print: { ...hatha.print, paper: 'letter', orientation: 'landscape', columns: { pages: 2 } } });
    expect(pages.map(({ format }) => format)).toEqual(['letter-landscape', 'letter-landscape']);
    expect(columns).toBe(8);
    expect(layPages(hatha).columns).toBe(hatha.print.columns);
  });

  it('tell when they are more than the sheet asks for', () => {
    expect(layPages(hatha).tooMany).toBeUndefined();
    const primary = { ...hatha, sections: Array.from({ length: 8 }, () => hatha.sections).flat() };
    expect(layPages({ ...primary, print: { ...hatha.print, columns: { pages: 1 } } }).tooMany).toMatchObject({ wanted: 1 });
  });
});
