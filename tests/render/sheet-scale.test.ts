/** All figures of a sheet are drawn at one scale: read back from the printed pages, not from the layout. */
import { describe, expect, it, test } from 'vitest';
import {
  completeSheet,
  drawnLandmarks,
  layoutSheet,
  ORIENTATIONS,
  PAPER_IDS,
  type PlacedPose,
  type PoseSpec,
  projectLandmarks,
  renderSheetPages,
  setInPicture,
  type SheetLayout,
  type SheetSpec,
  type SheetSpecInput,
  solvePose,
  STYLES,
} from '@franzenzenhofer/asanakit-engine';
import { bundledLibrary } from '@franzenzenhofer/asanakit';

const library = bundledLibrary();

type Print = NonNullable<SheetSpecInput['print']>;

/** `blueprint` is drawn with a ruler: the path of a bone is the line from joint to joint, and its pen has a number. */
const bundledSheet = (id: string, print: Print = {}): SheetSpec => {
  const sheet = library.sheets.get(id);
  if (sheet === undefined) throw new Error(`missing ${id}`);
  return completeSheet({ ...sheet, print: { style: 'blueprint', ...print } });
};

const poseOf = (id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`missing ${id}`);
  return pose;
};

/** Each pose once, under its name or the one given here. */
const sheetOf = (poses: readonly PoseSpec[], labels: readonly string[] = []): SheetSpec =>
  completeSheet({
    asanakit: 4, kind: 'sheet', id: 'few', name: 'Few', print: { style: 'blueprint' }, poses: [...poses],
    sections: [{ name: '', steps: poses.map(({ id }, i) => ({ pose: id, label: labels[i] })) }],
  });

const placedOn = (layout: SheetLayout): PlacedPose[] =>
  layout.pages.flatMap((page) => page.cells.filter((cell) => cell.kind === 'pose'));

/** The SVG text of every pose cell, in the order of the steps. */
const printedCells = (layout: SheetLayout): string[] =>
  renderSheetPages(layout).flatMap((page) => page.split(/<g [^>]*data-cell="\d+"[^>]*>/).slice(1));

const printedBone = (cell: string, bone: string): { readonly length: number; readonly pen: number } => {
  const tag = cell.match(new RegExp(`<path data-bone="${bone}"[^>]*>`))?.[0] ?? '';
  // A bone that runs behind another one is several lines, so its ends are the first and the last of all their points.
  const places = (tag.match(/ d="([^"]*)"/)?.[1] ?? '').match(/-?[\d.]+/g)?.map(Number) ?? [];
  const [x1 = NaN, y1 = NaN, x2 = NaN, y2 = NaN] = [...places.slice(0, 2), ...places.slice(-2)];
  return { length: Math.hypot(x2 - x1, y2 - y1), pen: Number(tag.match(/stroke-width="([^"]*)"/)?.[1]) };
};

/** How long a thigh is in the picture, in thighs of the body: a knee that is laid on the line of the floor makes it a hair longer or shorter. */
const drawnLength = ({ step, skeleton }: PlacedPose, side: 'L' | 'R'): number =>
  setInPicture(skeleton, STYLES.blueprint, step.pose).bones[`thigh${side}`].length / skeleton.bones[`thigh${side}`].length;

/** The share of a thigh's length that the camera sees: 1 when it lies in the plane of the picture. */
const seenShare = (placed: PlacedPose, side: 'L' | 'R'): number => {
  const { step, skeleton } = placed;
  const at = projectLandmarks(step.pose, { skeleton, style: 'blueprint' });
  const length = skeleton.bones[`thigh${side}`].length * drawnLength(placed, side);
  const depth = at[`knee${side}`].depth - at[`hipJoint${side}`].depth;
  return Math.sqrt(Math.max(1 - (depth / length) ** 2, 0));
};

/** How long the line of a thigh is for the thigh itself: where the hip points at the camera it begins at the spine. */
const lineShare = ({ step, skeleton }: PlacedPose, side: 'L' | 'R'): number => {
  const options = { skeleton, style: 'blueprint' } as const;
  const [is, line] = [projectLandmarks(step.pose, options), drawnLandmarks(step.pose, options)].map((at) =>
    Math.hypot(at[`knee${side}`].x - at[`hipJoint${side}`].x, at[`knee${side}`].y - at[`hipJoint${side}`].y)) as [number, number];
  return line / is;
};

interface Thigh {
  readonly pose: string;
  readonly millimetres: number;
  readonly pen: number;
}

/** Below it the three decimals of a printed place are too few to take the foreshortening out. */
const ENOUGH_SEEN = 0.1;

/**
 * The thigh of every cell with its foreshortening taken out. The longer of the two counts, because the line of a bone stops
 * before what covers its end, as the lotus foot covers the hip in marichyasana-b, and so can only be too short.
 */
const thighsOf = (layout: SheetLayout): Thigh[] => {
  const cells = printedCells(layout);
  return placedOn(layout).map((placed, i) => {
    const both = (['L', 'R'] as const).filter((side) => seenShare(placed, side) > ENOUGH_SEEN).map((side) => {
      const { length, pen } = printedBone(cells[i] ?? '', `thigh${side}`);
      return { pose: placed.step.pose.id, millimetres: length / seenShare(placed, side) / drawnLength(placed, side) / lineShare(placed, side), pen };
    });
    return both.reduce((longer, other) => (other.millimetres > longer.millimetres ? other : longer));
  });
};

const spread = (values: readonly number[]): number => Math.max(...values) - Math.min(...values);

describe('one scale on one sheet', () => {
  it('prints every thigh of the Primary sheet at the same length, with the same pen', () => {
    const thighs = thighsOf(layoutSheet(bundledSheet('ashtanga-primary')));
    expect(thighs).toHaveLength(117);
    expect(Math.min(...thighs.map(({ millimetres }) => millimetres))).toBeGreaterThan(5);
    expect(spread(thighs.map(({ millimetres }) => millimetres)), JSON.stringify(thighs)).toBeLessThan(0.02);
    expect(new Set(thighs.map(({ pen }) => pen)).size).toBe(1);
  });

  const FORMATS = PAPER_IDS.flatMap((paper) =>
    ORIENTATIONS.flatMap((orientation) =>
      [1, 2, 3, 4, 5, 6, 7, 8].map((columns) => ({ paper, orientation, columns })),
    ),
  );

  test.each(FORMATS)('$paper $orientation with $columns per row keeps every joint inside its cell', (format) => {
    const layout = layoutSheet(bundledSheet('hatha-beginner', format));
    const pens = printedCells(layout).map((cell) => printedBone(cell, 'spine').pen);
    expect(new Set(pens).size).toBe(1);
    for (const { step, skeleton, stand, width, height } of placedOn(layout)) {
      const joints = Object.values(projectLandmarks(step.pose, { skeleton, stand, width, height }));
      for (const { x, y } of joints) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(width);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(height);
      }
    }
  });
});

describe('the floor of a row', () => {
  it('is one line for a standing and a lying figure, however many lines their names take', () => {
    const [short, long] = ['Rest', 'A name that is much too long to stay in one line of its cell'];
    const layout = layoutSheet(sheetOf([poseOf('tadasana'), poseOf('matsyasana')], [long, short]));
    const [standing, lying] = placedOn(layout);
    expect(standing?.stand.floor).toBeGreaterThan(0);
    expect(lying?.stand).toEqual(standing?.stand);
  });
});

describe('the figures that are measured are the figures that are drawn', () => {
  it('takes the scale from a skeleton that is handed in, and prints that skeleton', () => {
    const bare = { ...poseOf('tadasana'), props: [] };
    const neighbour = poseOf('samasthiti');
    const sheet = sheetOf([bare, neighbour]);

    const { figure } = bare;
    const giant = solvePose({ ...bare, figure: { ...figure, root: { ...figure.root, scale: 1.5 } } });
    const solved = placedOn(layoutSheet(sheet));
    const given = layoutSheet(sheet, [giant, solvePose(neighbour)]);
    const scaleOf = (cells: readonly PlacedPose[]): number => cells[0]?.stand.scale ?? NaN;

    expect(scaleOf(placedOn(given))).toBeLessThan(scaleOf(solved));
    const pens = printedCells(given).map((cell) => printedBone(cell, 'spine').pen);
    expect(pens[0]).toBe(pens[1]);
    expect(placedOn(given)[0]?.skeleton).toBe(giant);
  });
});
