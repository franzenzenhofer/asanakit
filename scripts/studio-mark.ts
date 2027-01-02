/**
 * The mark of asanakit: somebody who sits, seen from the front, on the ground. Every stroke is laid down by the pen of the engine.
 *
 *   npm run studio:pictures     draw it and write apps/studio/src/ui/mark-path.ts
 *
 * This command is the only thing that writes that file; tests/scripts/studio-mark.test.ts draws the mark again and compares.
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { drawnAlong } from '@franzenzenhofer/asanakit-engine';

export const MARK_FILE = fileURLToPath(new URL('../apps/studio/src/ui/mark-path.ts', import.meta.url));

/** The square the mark is drawn in. */
export const MARK_BOX = 100;

type Point = readonly [x: number, y: number];

const PEN = 10;
const GROUND_PEN = 8;
const STEPS = 10;
const ROUND = 40;

/** From the second of four points to the third, as a hand would go (Catmull-Rom). */
const between = ([a, b, c, d]: readonly [Point, Point, Point, Point], t: number): Point => {
  const mix = (k: 0 | 1): number =>
    0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t ** 2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
  return [mix(0), mix(1)];
};

const smooth = (points: readonly Point[]): Point[] => {
  const at = (index: number): Point => points[Math.max(0, Math.min(points.length - 1, index))] as Point;
  const way = points.slice(1).flatMap((_, i) => Array.from({ length: STEPS }, (_step, j) => between([at(i - 1), at(i), at(i + 1), at(i + 2)], j / STEPS)));
  return [...way, at(points.length - 1)];
};

const middle = ([ax, ay]: Point, [bx, by]: Point): Point => [(ax + bx) / 2, (ay + by) / 2];

const written = (point: Point): string => point.map((value) => Number(value.toFixed(1))).join(' ');

/** The pen gives corners. As large as an icon they would show, so the way goes through the middles between them. */
const rounded = (outline: string): string => {
  const points = [...outline.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]): Point => [Number(x), Number(y)]);
  const at = (index: number): Point => points[index % points.length] as Point;
  const curves = points.map((_, i) => `Q${written(at(i + 1))} ${written(middle(at(i + 1), at(i + 2)))}`);
  return `M${written(middle(at(0), at(1)))}${curves.join('')}Z`;
};

const stroke = (points: readonly Point[], width = PEN): string => rounded(drawnAlong(points, { hand: 1, width }));

/** Once around, back to where it began. */
const HEAD = Array.from({ length: ROUND + 1 }, (_, index): Point => {
  const turn = (index / ROUND) * Math.PI * 2;
  return [50 + 11 * Math.cos(turn), 18 + 13 * Math.sin(turn)];
});
const SHOULDERS: readonly Point[] = [[17, 70], [27, 58], [35, 42], [50, 37.5], [65, 42], [73, 58], [83, 70]];
const SHIN: readonly Point[] = [[10, 76], [32, 73], [52, 79], [69, 84]];
const OTHER_SHIN: readonly Point[] = [[90, 76], [68, 73], [48, 79], [31, 84]];
const GROUND: readonly Point[] = [[5, 93], [35, 92], [65, 93.5], [95, 92.5]];

/** One path, to be filled. */
export const markPath = (): string =>
  [stroke(HEAD), ...[SHOULDERS, SHIN, OTHER_SHIN].map((points) => stroke(smooth(points))), stroke(smooth(GROUND), GROUND_PEN)].join('');

export const markSource = (): string => `// Written by \`npm run studio:pictures\` with the pen of the engine. Do not edit.

/** The mark of asanakit, to be filled, in a square of ${MARK_BOX} units. */
export const MARK_PATH = '${markPath()}';
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(MARK_FILE, markSource());
  console.log(`wrote ${MARK_FILE}`);
}
