/** The work behind `render`, `sheet` and `strip`: load, solve, let the engine draw, write what the plan says. */
import { readFile } from 'node:fs/promises';
import {
  buildPrintableHtml,
  type ExpandedStep,
  expandSheet,
  interpolatePose,
  layoutGrid,
  layoutSheet,
  type PagedLayout,
  type PoseSpec,
  type Problem,
  renderSheetPages,
  renderSvg,
  parseSheet,
  placesIn,
  resolveCamera,
  resolveSheet,
  type SheetSpec,
} from '@franzenzenhofer/asanakit-engine';
import { buildShowcaseHtml } from '@franzenzenhofer/asanakit-three';
import { type DrawingOptions, figureOptionsFrom, renderOptionsFrom } from './drawing-options.js';
import { newerDrawings, withOldDrawings } from './old-drawings.js';
import { parseCamera, parseFrames, parseIntOption, parseStyle } from './option-values.js';
import { sayOtherPages } from './other-pages.js';
import { type OutputPlan, pagePath } from './output-plan.js';
import { type PrintOptions, withPrintOptions } from './print-options.js';
import { checkLibraryUsed, chosenPoses, library, resolvePose, resolvePoses, stepsOfSheet } from './resolve.js';
import { skeletonFor } from './solve.js';
import { readViewerBundle } from './viewer-bundle.js';
import { pictureEncoder, refuseFolders, refuseSameFile, writeOutput, writePdf } from './write.js';

export interface ContactSheetOptions extends DrawingOptions {
  readonly columns: string;
  readonly sheet?: string;
  readonly all?: boolean;
  readonly sheetTitle?: string;
  readonly numbered?: boolean;
}

/** Only what somebody typed: a default of the contact sheet must not take the place of what the file says. */
export interface SheetFileOptions extends PrintOptions, Pick<DrawingOptions, 'out' | 'lib' | 'settle' | 'scale'> {}

export interface StripOptions extends DrawingOptions {
  readonly frames: string;
}

const drawPosePage = async (ref: string, options: DrawingOptions): Promise<void> => {
  const camera = options.camera === undefined ? {} : { camera: resolveCamera(parseCamera(options.camera)) };
  const style = parseStyle(options.style);
  const pose = await resolvePose(ref, options.lib);
  const skeleton = await skeletonFor(pose, options);
  await writeOutput(options.out, buildShowcaseHtml([{ pose, skeleton }], { bundle: await readViewerBundle(), style, ...camera }));
};

export const drawPose = async (ref: string, options: DrawingOptions, plan: OutputPlan): Promise<void> => {
  if (plan.kind === 'posePage') return drawPosePage(ref, options);
  const drawing = renderOptionsFrom(options);
  const encode = pictureEncoder(plan.format, options);
  const pose = await resolvePose(ref, options.lib);
  const svg = renderSvg(pose, { ...drawing, skeleton: await skeletonFor(pose, options) });
  if (plan.format === 'pdf') return writePdf(options.out, [svg], pose.name);
  await writeOutput(options.out, encode(svg));
};

/** A step brings its label and its side with it, a pose has only itself. */
const figuresOfContactSheet = (refs: readonly string[], options: ContactSheetOptions): Promise<readonly (PoseSpec | ExpandedStep)[]> =>
  (options.sheet === undefined ? chosenPoses(refs, options) : stepsOfSheet(options.sheet, options.lib));

/** One file for every page. Gives their paths. */
const writePages = async (layout: PagedLayout, options: Pick<DrawingOptions, 'out' | 'scale'>, plan: OutputPlan): Promise<string[]> => {
  const encode = pictureEncoder(plan.format, options);
  const pages = renderSheetPages(layout);
  const paths = pages.map((_, index) => pagePath(options.out, { index, count: pages.length }));
  await refuseFolders(paths);
  await refuseSameFile(paths);
  for (const [index, page] of pages.entries()) await writeOutput(paths[index] as string, encode(page));
  return paths;
};

export const drawContactSheet = async (
  refs: readonly string[],
  options: ContactSheetOptions,
  plan: OutputPlan,
): Promise<void> => {
  const figures = await figuresOfContactSheet(refs, options);
  const grid = {
    columns: parseIntOption(options.columns, 'columns'),
    cellWidth: parseIntOption(options.width, 'width'),
    cellHeight: parseIntOption(options.height, 'height'),
    numbered: options.numbered === true,
    ...(options.sheetTitle === undefined ? {} : { heading: options.sheetTitle }),
    drawing: figureOptionsFrom(options),
  };
  const skeletons = await Promise.all(figures.map((figure) => skeletonFor('pose' in figure ? figure.pose : figure, options)));
  const layout = layoutGrid(figures, grid, skeletons);
  if (plan.format === 'pdf') return writePdf(options.out, renderSheetPages(layout), options.sheetTitle ?? 'Contact sheet');
  await writePages(layout, options, plan);
};

/** A frame on the way is named by how far it is: the asanas at both ends have the names. */
const frameAt = (from: PoseSpec, to: PoseSpec, share: number): PoseSpec => {
  const pose = interpolatePose(from, to, share);
  return share === 0 || share === 1 ? pose : { ...pose, name: `${Math.round(share * 100)} %` };
};

export const drawStrip = async (refs: readonly [from: string, to: string], options: StripOptions, plan: OutputPlan): Promise<void> => {
  const count = parseFrames(options.frames);
  const drawing = figureOptionsFrom(options);
  const cell = { cellWidth: parseIntOption(options.width, 'width'), cellHeight: parseIntOption(options.height, 'height') };
  const [from, to] = await resolvePoses(refs, options.lib) as [PoseSpec, PoseSpec];
  const poses = Array.from({ length: count }, (_, i) => frameAt(from, to, i / (count - 1)));
  const skeletons = await Promise.all(poses.map((pose) => skeletonFor(pose, options)));
  // All frames are seen from one place, also when the two poses have cameras of their own.
  const grid = { columns: count, ...cell, drawing: { ...drawing, camera: drawing.camera ?? from.camera } };
  await writePages(layoutGrid(poses, grid, skeletons), options, plan);
};

/** What does not keep the pages from being drawn is said beside them. */
const sayBeside = (path: string, messages: readonly string[]): void => {
  for (const message of messages) process.stderr.write(`asanakit: ${path}: ${message}\n`);
};

const sayProblems = (path: string, problems: readonly Problem[]): void => sayBeside(path, problems.map(({ message }) => message));

/** The sheet of a file with its poses put in as they were when it was made, and with what the options say in place of its own words. */
const sheetFrom = async (path: string, options: SheetFileOptions): Promise<SheetSpec> => {
  const text = await readFile(path, 'utf8');
  const written = parseSheet(text, path);
  checkLibraryUsed(written, path, options.lib);
  const present = await library(options.lib);
  const { sheet, problems } = await resolveSheet(written, await withOldDrawings(present, written), { name: path, locate: placesIn(text) });
  sayProblems(path, problems);
  sayBeside(path, await newerDrawings(written, present));
  return withPrintOptions(sheet, options);
};

export const drawSheetFile = async (path: string, options: SheetFileOptions, plan: OutputPlan): Promise<void> => {
  const sheet = await sheetFrom(path, options);
  const skeletons = await Promise.all(expandSheet(sheet).map(({ pose }) => skeletonFor(pose, options)));
  const layout = layoutSheet(sheet, skeletons);
  sayProblems(path, layout.problems);
  if (plan.format === 'pdf') return writePdf(options.out, renderSheetPages(layout), sheet.name);
  if (plan.format !== 'html') return sayOtherPages(options.out, await writePages(layout, options, plan));
  await writeOutput(options.out, buildPrintableHtml(renderSheetPages(layout), layout.paper, sheet.name));
};
