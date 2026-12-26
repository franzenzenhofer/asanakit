/** The two sides of an asana on a sheet: each has its letter, and each shows what the other one shows. */
import { describe, expect, test } from 'vitest';
import {
  completeSheet, expandSheet, type ExpandedStep, LANDMARK_IDS, type LandmarkId, layoutGrid, layoutSheet, type PagedLayout,
  type PoseSpec, projectLandmarks, renderSheetPages, type SheetSpec, type SheetSpecInput,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';
import { cellIn, layerIn, linesIn } from './printed-words.js';

type Step = NonNullable<SheetSpecInput['sections']>[number]['steps'][number];

const { poses, sheets } = bundledLibrary();

const poseOf = (id: string): PoseSpec => {
  const pose = poses.get(id);
  if (pose === undefined) throw new Error(`missing ${id}`);
  return pose;
};

const sheetOf = (step: Step, print: SheetSpecInput['print'] = {}): SheetSpec => completeSheet({
  asanakit: 3, kind: 'sheet', id: 's', name: 'S', print, sections: [{ name: '', steps: [step] }], poses: [poseOf(step.pose)],
});

const sided = [...poses.values()].filter(({ shows }) => shows !== undefined);

type Seen = ReturnType<typeof projectLandmarks>;

const otherName = (id: LandmarkId): LandmarkId =>
  id.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L')) as LandmarkId;

/** The figure of both sides in a picture of one size, right side first. */
const bothSides = (step: Step): [Seen, Seen] => {
  const [right, left] = expandSheet(sheetOf({ ...step, side: 'both' })).map(({ pose }) => projectLandmarks(pose));
  if (right === undefined || left === undefined) throw new Error('a step with both sides has two figures');
  return [right, left];
};

describe('the two sides of an asana', () => {
  test('Warrior I seen from the side of its front leg has that leg in front of the other one, on both sides', () => {
    const [right, left] = bothSides({ pose: 'virabhadrasana-a', camera: 'right' });
    expect(left.kneeL.depth).toBeGreaterThan(left.kneeR.depth);
    expect(right.kneeR.depth).toBeGreaterThan(right.kneeL.depth);
  });

  test.each([undefined, 'left', { azimuth: 30, elevation: 20, roll: 10 }] as const)('are mirror pictures of each other, seen from %o', (camera) => {
    const wrong = sided.flatMap(({ id }) => {
      const [right, left] = bothSides(camera === undefined ? { pose: id } : { pose: id, camera });
      return LANDMARK_IDS.filter((landmark) => {
        const [a, b] = [left[landmark], right[otherName(landmark)]];
        const middle = left.hipCenter.x + right.hipCenter.x;
        return Math.hypot(a.x + b.x - middle, a.y - b.y, a.depth - b.depth) > 1e-6;
      }).map((landmark) => `${id} ${landmark}`);
    });
    expect(sided.length).toBeGreaterThan(20);
    expect(wrong).toEqual([]);
  });
});

/** The words of every cell that are the letter of a side. */
const lettersOf = (layout: PagedLayout, printed: (cell: string) => string[]): string[] => {
  const pages = renderSheetPages(layout);
  const cells = layout.pages.flatMap((page) => page.cells.filter((cell) => cell.kind === 'pose'));
  return cells.map(({ index }) => printed(cellIn(pages, index)).filter((word) => word === 'L' || word === 'R').join());
};

const belowFigure = (cell: string): string[] => layerIn(cell, 'words').flatMap(({ text }) => text.split(/\s+/));
/** The letter in brackets at the end of the title, which may have several lines. */
const inTitle = (cell: string): string[] =>
  layerIn(cell, 'names').flatMap(({ text }) => /\(([LR])\)$/.exec(text)?.slice(1) ?? []);

const GRID = { columns: 5, cellWidth: 200, cellHeight: 260 };

const letterOf = ({ side }: ExpandedStep): string => ({ left: 'L', right: 'R', none: '' })[side];

describe('the letter of a side', () => {
  test('stands in both cells of Warrior I, on paper and in a grid', () => {
    const sheet = sheetOf({ pose: 'virabhadrasana-a', side: 'both' });
    expect(lettersOf(layoutSheet(sheet), belowFigure)).toEqual(['R', 'L']);
    expect(lettersOf(layoutGrid(expandSheet(sheet), GRID), inTitle)).toEqual(['R', 'L']);
  });

  test.each([...sheets.values()].map((sheet) => [sheet.id, sheet] as const))('stands in every cell of %s that has a side, and in no other', (_id, sheet) => {
    const steps = expandSheet(sheet);
    expect(lettersOf(layoutSheet(sheet), belowFigure)).toEqual(steps.map(letterOf));
    expect(lettersOf(layoutGrid(steps, GRID), inTitle)).toEqual(steps.map(letterOf));
  });

  test('is the side that is drawn, whichever side the file shows', () => {
    for (const side of ['left', 'right'] as const) {
      const [step] = expandSheet(sheetOf({ pose: 'virabhadrasana-a', side }));
      expect(step).toMatchObject({ side, pose: { shows: side } });
    }
  });

  test('is not printed for a pose that no step asks a side of, and `show.side` switches it off on paper', () => {
    expect(lettersOf(layoutGrid([poseOf('virabhadrasana-a')], GRID), inTitle)).toEqual(['']);
    expect(lettersOf(layoutSheet(sheetOf({ pose: 'virabhadrasana-a' })), belowFigure)).toEqual(['']);
    expect(lettersOf(layoutSheet(sheetOf({ pose: 'virabhadrasana-a', side: 'both' }, { show: { side: false } })), belowFigure)).toEqual(['', '']);
  });

  test('stays with the last word of the title in a grid, inside its own cell and clear of the number', () => {
    const steps = expandSheet(sheetOf({ pose: 'virabhadrasana-a', side: 'right', label: 'Warrior one with a long and careful step to the front' }));
    for (const [cellWidth, cellHeight] of [[200, 260], [250, 300], [120, 300], [400, 200]] as const) {
      const cell = cellIn(renderSheetPages(layoutGrid(steps, { columns: 1, cellWidth, cellHeight, numbered: true })), 1);
      const letter = layerIn(cell, 'names').find(({ text }) => text.endsWith('front\u00a0(R)'));
      const number = linesIn(cell).find(({ text }) => text === '1');
      if (letter === undefined || number === undefined) throw new Error('no letter or no number');
      expect(letter.right).toBeLessThanOrEqual(cellWidth);
      expect(letter.left).toBeGreaterThan(number.right);
    }
  });
});
