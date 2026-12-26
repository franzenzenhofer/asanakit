/**
 * Every style can be read on paper, in a cell of 45 mm on A4, on a printer that knows black and white only. Measured in the
 * pixels of the printed sheet, not in the tokens: what counts is the line that is there. `npm run look` draws the same
 * sheets for the eye.
 */
import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import {
  type LandmarkId, type PlacedPose, projectLandmarks, renderSheetPages, STYLE_IDS, STYLE_NAMES, type StyleId,
} from '@franzenzenhofer/asanakit-engine';
import { STYLE_SAMPLES, styleSheet } from '../../scripts/style-sheets.js';
import { breathe } from './breathe.js';

const library = bundledLibrary();

/** 508 dpi. */
const PIXELS_PER_MM = 20;

/** In mm: `--print-bone-min` of docs/design/tokens.css, less what the soft edge of a line takes. */
const THINNEST_LINE = 0.25 - 1 / PIXELS_PER_MM;

/** The least a line needs against its paper to be seen by everybody: https://www.w3.org/TR/WCAG22/#non-text-contrast */
const ON_PAPER = 3;

/** The least between the two sides of the body. */
const BETWEEN_SIDES = 2;

/** How much light the paper gives back there, 0 to 1. The curve of sRGB: https://www.w3.org/TR/WCAG22/#dfn-relative-luminance */
const lightAt = ({ data, width }: PNG, x: number, y: number): number => {
  const channel = (offset: number): number => {
    const c = (data[(y * width + x) * 4 + offset] ?? 0) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
};

const contrast = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

interface Sheet {
  readonly picture: PNG;
  readonly cells: readonly PlacedPose[];
}

const printed = (style: StyleId): Sheet => {
  const layout = styleSheet(library, style);
  const [page = '', ...more] = renderSheetPages(layout);
  if (more.length > 0) throw new Error('The samples no longer fit on one page');
  const picture = PNG.sync.read(renderPng(page, { width: layout.size.width * PIXELS_PER_MM }));
  return { picture, cells: layout.pages.flatMap(({ cells }) => cells.filter((cell) => cell.kind === 'pose')) };
};

/** A mark on a level way across the paper. */
interface Mark {
  readonly millimetres: number;
  readonly light: number;
}

/** Below this contrast a mark is a shade, like that on the back of the head. */
const SHADE = 1.6;

const marksBetween = (picture: PNG, y: number, [from, to]: readonly [number, number]): Mark[] => {
  const paper = lightAt(picture, from, y);
  const lights = Array.from({ length: to - from }, (_, i) => lightAt(picture, from + i, y));
  const isInk = (i: number): boolean => contrast(lights[i] ?? paper, paper) > SHADE;
  const starts = lights.flatMap((_, i) => (isInk(i) && !isInk(i - 1) ? [i] : []));
  return starts.map((start) => {
    let end = start;
    while (isInk(end)) end += 1;
    return { millimetres: (end - start) / PIXELS_PER_MM, light: lights[Math.floor((start + end) / 2)] ?? paper };
  });
};

/** The marks a level way crosses in a cell, in the middle between two landmarks, from the right side of Mountain Pose to its left. */
const across = ({ picture, cells }: Sheet, id: string, [upper, lower]: readonly [LandmarkId, LandmarkId], style: StyleId): Mark[] => {
  const cell = cells.find(({ step }) => step.pose.id === id);
  if (cell === undefined) throw new Error(`${id} is not on the sheet`);
  const at = projectLandmarks(step(cell), { style, skeleton: cell.skeleton, stand: cell.stand, width: cell.width, height: cell.height });
  const y = Math.round((cell.y + (at[upper].y + at[lower].y) / 2) * PIXELS_PER_MM);
  return marksBetween(picture, y, [Math.ceil(cell.x * PIXELS_PER_MM), Math.floor((cell.x + cell.width) * PIXELS_PER_MM)]);
};
const step = (cell: PlacedPose): PlacedPose['step']['pose'] => cell.step.pose;

test('the sheets have the size that counts: twelve figures in cells of 45 mm', () => {
  const { cells } = printed('stick');
  expect(cells.map(({ step: { pose } }) => pose.id)).toEqual([...STYLE_SAMPLES]);
  for (const { width } of cells) expect(Math.abs(width - 45)).toBeLessThan(1);
});

/** What a level way across the two shins of Mountain Pose meets: a line for each, or the two edges of each, or each as a shape. */
const MARKS_ON_SHINS: Readonly<Record<StyleId, number>> = { stick: 2, blueprint: 2, outline: 4, solid: 2, anatomy: 4 };

describe.each(STYLE_IDS)('style %s on paper', (style) => {
  const sheet = printed(style);
  const shins = across(sheet, 'tadasana', ['kneeL', 'ankleL'], style);
  const paper = lightAt(sheet.picture, 1, 1);

  test('its lines are thick enough', async () => {
    await breathe();
    expect(shins).toHaveLength(MARKS_ON_SHINS[style]);
    for (const { millimetres } of shins) expect(millimetres).toBeGreaterThanOrEqual(THINNEST_LINE);
  });

  test('and dark enough, on white paper, and the left leg is the lighter one by far', () => {
    expect(paper).toBeCloseTo(1, 5);
    for (const { light } of shins) expect(contrast(light, paper)).toBeGreaterThanOrEqual(ON_PAPER);
    const [right, left] = [shins[0], shins.at(-1)] as [Mark, Mark];
    expect(left.light).toBeGreaterThan(right.light);
    expect(contrast(left.light, right.light)).toBeGreaterThanOrEqual(BETWEEN_SIDES);
  });
});

test('no two styles draw the same picture', () => {
  const pages = STYLE_IDS.map((style) => renderSheetPages(styleSheet(library, style)).join('').replaceAll(STYLE_NAMES[style], ''));
  expect(new Set(pages).size).toBe(STYLE_IDS.length);
});
