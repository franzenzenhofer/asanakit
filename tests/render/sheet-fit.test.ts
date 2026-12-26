/** `print.columns: { pages: 2 }`: the sheet says how many pages it may fill, and the layout finds the figures in a row. */
import { describe, expect, test } from 'vitest';
import {
  completeSheet, layoutSheet, ORIENTATIONS, PAPER_IDS, type PlacedPose, renderSheetPages, type SheetLayout, type SheetSpec, type SheetSpecInput, type TextBlock,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

const library = bundledLibrary();
const sheets = [...library.sheets.values()];

const bundled = (id: string): SheetSpec => {
  const sheet = library.sheets.get(id);
  if (sheet === undefined) throw new Error(`missing ${id}`);
  return sheet;
};

const PRIMARY = bundled('ashtanga-primary');

type Print = NonNullable<SheetSpecInput['print']>;

const layoutOf = (sheet: SheetSpec, print: Print): SheetLayout => layoutSheet(completeSheet({ ...sheet, print: { ...sheet.print, ...print } }));

const COUNTS = [1, 2, 3, 4, 5, 6, 7, 8];

const cellsOf = ({ pages }: SheetLayout): PlacedPose[] => pages.flatMap(({ cells }) => cells.filter((cell) => cell.kind === 'pose'));

const figureSize = (layout: SheetLayout): number => cellsOf(layout)[0]?.stand.scale ?? NaN;

const blocksOf = (layout: SheetLayout): TextBlock[] => cellsOf(layout).flatMap(({ names, words }) => [...names, ...words].map(({ block }) => block));

const wordSizes = (layout: SheetLayout): number[] => blocksOf(layout).map(({ size }) => size);

const hasTornWord = (layout: SheetLayout): boolean => blocksOf(layout).some(({ torn }) => torn);

const FORMATS = PAPER_IDS.flatMap((paper) => ORIENTATIONS.map((orientation) => ({ paper, orientation })));

describe('a sheet that may fill so many pages', () => {
  test.each(PAPER_IDS)('the Primary Series has three pages on %s when it is asked for three', (paper) => {
    const layout = layoutOf(PRIMARY, { paper, columns: { pages: 3 } });
    expect(renderSheetPages(layout)).toHaveLength(3);
    expect(layout.problems).toEqual([]);
  });

  test.each(FORMATS)('on $paper $orientation has figures as large as with any count that fits, and words of the same size', (format) => {
    for (const sheet of sheets) {
      const counted = COUNTS.map((columns) => layoutOf(sheet, { ...format, columns }));
      for (const pages of [1, 2, 3]) {
        const fitted = layoutOf(sheet, { ...format, columns: { pages } });
        expect(fitted.problems.map(({ code }) => code)).toEqual(fitted.pages.length > pages ? ['too-many-pages'] : []);
        const allowed = counted.filter((layout) => layout.pages.length <= fitted.pages.length);
        const largest = Math.max(0, ...allowed.filter((layout) => !hasTornWord(layout) || hasTornWord(fitted)).map(figureSize));
        expect(figureSize(fitted)).toBeGreaterThanOrEqual(largest * 0.999999);
        // Only the figures may be smaller than with the same count written in the sheet.
        const plain = counted[fitted.columns - 1] as SheetLayout;
        expect(figureSize(fitted)).toBeLessThanOrEqual(figureSize(plain));
        expect(wordSizes(fitted)).toEqual(wordSizes(plain));
      }
    }
  });

  test('has smaller figures than its cells allow where that saves a page, and no smaller than it takes', () => {
    const fitted = layoutOf(bundled('hatha-beginner'), { columns: { pages: 2 } });
    const plain = layoutOf(bundled('hatha-beginner'), { columns: fitted.columns });
    expect([plain.pages.length, fitted.pages.length]).toEqual([3, 2]);
    expect(figureSize(fitted)).toBeLessThan(figureSize(plain));
    // The figures of the Primary Series on three pages are as small as figures get, and a short sheet has no reason for that.
    expect(figureSize(fitted)).toBeGreaterThan(1.2 * figureSize(layoutOf(PRIMARY, { columns: { pages: 3 } })));
  });

  test('that cannot keep to them has the fewest it can have, and says so', () => {
    const layout = layoutOf(PRIMARY, { columns: { pages: 1 } });
    expect(layout.pages).toHaveLength(3);
    expect(layout.problems).toEqual([{
      code: 'too-many-pages', wanted: 1, needed: 3, columns: layout.columns, path: ['print', 'columns'],
      message: `print.columns: this sheet does not fit on 1 page; it needs 3, with ${layout.columns} figures in a row. Print fewer words, take steps out, or allow 3 pages`,
    }]);
  });

  test('has one figure in a row before two of the same size', () => {
    const one = completeSheet({ ...bundled('surya-namaskara-a'), sections: [{ name: '', steps: [{ pose: 'samasthiti' }] }] });
    expect(layoutOf(one, { columns: { pages: 1 } }).columns).toBe(1);
  });

  test('may be empty', () => {
    const empty = completeSheet({ asanakit: 3, kind: 'sheet', id: 'e', name: 'E', print: { columns: { pages: 1 } } });
    expect(layoutSheet(empty)).toMatchObject({ columns: 1, problems: [], pages: [{ cells: [] }] });
  });
});

describe('a torn word', () => {
  /** One long word, which is whole in a wide cell and torn in a narrow one. */
  const LONG = 'Handgelenksentlastung';
  const stepsOf = (count: number, pose = 'balasana'): SheetSpec => completeSheet({
    ...bundled('surya-namaskara-a'), sections: [{ name: '', steps: Array.from({ length: count }, () => ({ pose, label: LONG })) }],
    poses: [library.poses.get(pose) as NonNullable<ReturnType<typeof library.poses.get>>],
  });

  test('is worse than smaller figures: 28 standing ones on a page would be larger with six in a row', () => {
    const standing = stepsOf(28, 'tadasana');
    const [fitted, six] = [layoutOf(standing, { columns: { pages: 1 } }), layoutOf(standing, { columns: 6 })];
    expect([six.pages.length, hasTornWord(six), figureSize(six) > figureSize(fitted)]).toEqual([1, true, true]);
    expect([fitted.pages.length, hasTornWord(fitted)]).toEqual([1, false]);
  });

  test('is in no name when a count without one fits too', () => {
    for (const count of [4, 12, 24]) {
      const layout = layoutOf(stepsOf(count), { columns: { pages: 2 } });
      const labels = layout.pages.flatMap(({ cells }) => cells.flatMap((cell) => (cell.kind === 'pose' ? [cell.names[0]?.block.lines.length] : [])));
      expect(new Set(labels)).toEqual(new Set([1]));
    }
  });
});
