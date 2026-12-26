import { describe, expect, it } from 'vitest';
import { parseSheet, type SheetSpec } from '../format/index.js';
import { layoutSheet, type SheetLayout } from './sheet-layout.js';
import { renderSheetPages } from './sheet-page.js';

const sheetOf = (sections: string, columns = '4'): SheetSpec => parseSheet(
  `{ asanakit: 3, kind: sheet, id: week, name: Week, print: { columns: ${columns} }, poses: [{ id: tree, name: Tree }], sections: [${sections}] }`,
);
const FULL = '{ name: Standing, steps: [{ pose: tree }, { pose: tree }] }';

const titlesOf = ({ pages }: SheetLayout): readonly string[] => pages.flatMap(({ cells }) => cells.flatMap((cell) => (cell.kind === 'section' ? [cell.name] : [])));

describe('a section without steps', () => {
  it.each([
    ['first', `{ name: Opening, repeat: 2, steps: [] }, ${FULL}`, ['Opening', 'Standing']],
    ['between two others', `${FULL}, { name: Rest, steps: [] }, ${FULL}`, ['Standing', 'Rest', 'Standing']],
    ['last', `${FULL}, { name: Close, steps: [] }`, ['Standing', 'Close']],
    ['alone', '{ name: Practice, steps: [] }', ['Practice']],
  ])('is printed with its name when it stands %s', (_where, sections, titles) => {
    for (const columns of ['4', '{ pages: 1 }']) {
      const layout = layoutSheet(sheetOf(sections, columns));
      expect(titlesOf(layout)).toEqual(titles);
      expect(renderSheetPages(layout).join('')).not.toMatch(/NaN|Infinity/);
    }
  });

  it('has its rounds, and the figures after it keep their numbers and their size', () => {
    const [with_, without] = [layoutSheet(sheetOf(`{ name: Opening, repeat: 2, steps: [] }, ${FULL}`)), layoutSheet(sheetOf(FULL))];
    expect(renderSheetPages(with_)[0]).toContain('×\u00a02');
    const figures = ({ pages }: SheetLayout) => pages.flatMap(({ cells }) => cells.flatMap((cell) => (cell.kind === 'pose' ? [{ index: cell.index, scale: cell.stand.scale }] : [])));
    expect(figures(with_)).toEqual(figures(without));
  });

  it('that has no name and no rounds prints nothing', () => {
    expect(layoutSheet(sheetOf(`{ name: "", steps: [] }, ${FULL}`)).pages).toEqual(layoutSheet(sheetOf(FULL)).pages);
  });

  it('takes its room: many of them fill more pages', () => {
    const many = Array.from({ length: 60 }, (_, index) => `{ name: Part ${index}, steps: [] }`).join(', ');
    const { pages } = layoutSheet(sheetOf(many));
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.flatMap(({ cells }) => cells)).toHaveLength(60);
  });
});
