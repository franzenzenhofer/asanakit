import { describe, expect, test } from 'vitest';
import { blankPose } from '../edit/index.js';
import { completeSheet } from '../format/index.js';
import type { PlacedPose } from './sheet-cells.js';
import { layoutSheet, type SheetLayout } from './sheet-layout.js';
import { measurePicture } from './scene.js';

const STANDING = { ...blankPose(), id: 'standing', name: 'Standing' };

const layoutOf = (steps: number, columns: number | { readonly pages: number }): SheetLayout => layoutSheet(completeSheet({
  asanakit: 3, kind: 'sheet', id: 's', name: 'S', print: { columns },
  sections: [{ name: '', steps: Array.from({ length: steps }, () => ({ pose: STANDING.id })) }], poses: [STANDING],
}));

const figureOf = ({ pages }: SheetLayout): number => {
  const cell = pages[0]?.cells.find((one): one is PlacedPose => one.kind === 'pose');
  if (cell === undefined) throw new Error('no figure on the first page');
  const { minY, maxY } = measurePicture(cell.step.pose, { skeleton: cell.skeleton }).content;
  return (maxY - minY) * cell.stand.scale;
};

describe('a sheet that may fill so many pages', () => {
  test('makes its figures only as small as it takes', () => {
    const roomy = layoutOf(4, { pages: 1 });
    expect(figureOf(roomy)).toBeGreaterThan(60);
    const sizes = [4, 12, 24, 48].map((steps) => figureOf(layoutOf(steps, { pages: 1 })));
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
  });

  test('has no highest figure below 18 mm, also when it cannot keep to the pages', () => {
    const layout = layoutOf(400, { pages: 1 });
    expect(figureOf(layout)).toBeGreaterThanOrEqual(18);
    expect(layout.pages.length).toBeGreaterThan(1);
    expect(layout.problems).toMatchObject([{ code: 'too-many-pages', wanted: 1, needed: layout.pages.length, columns: layout.columns }]);
  });

  test('says what it needs, and with that it fits', () => {
    const { pages: { length: needed } } = layoutOf(400, { pages: 1 });
    expect(layoutOf(400, { pages: needed })).toMatchObject({ problems: [], pages: { length: needed } });
    expect(layoutOf(400, { pages: needed - 1 }).pages).toHaveLength(needed);
  });

  test('leaves a given number of figures in a row alone', () => {
    expect(layoutOf(400, 3)).toMatchObject({ columns: 3, problems: [] });
  });
});
