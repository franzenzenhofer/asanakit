/** The work behind `render`, `sheet` and `sequence`: load, solve, let the engine draw, write what the plan says. */
import { readFile } from 'node:fs/promises';
import {
  buildPrintableHtml,
  expandSheet,
  layoutGrid,
  layoutSheet,
  type PagedLayout,
  type PoseSources,
  type PoseSpec,
  readSheet,
  renderSheetPages,
  renderSvg,
  resolveCamera,
  type SheetSpec,
} from '@franzenzenhofer/asanakit-engine';
import { buildShowcaseHtml } from '@franzenzenhofer/asanakit-three';
import { type DrawingOptions, figureOptionsFrom, renderOptionsFrom } from './drawing-options.js';
import { parseCamera, parseIntOption, parsePaper } from './option-values.js';
import { type OutputPlan, pagePath, stepName } from './output-plan.js';
import { chosenPoses, library, resolvePose, stepsOfSequence } from './resolve.js';
import { skeletonFor } from './solve.js';
import { readViewerBundle } from './viewer-bundle.js';
import { pictureEncoder, writeOutput } from './write.js';

export interface ContactSheetOptions extends DrawingOptions {
  readonly columns: string;
  readonly sequence?: string;
  readonly all?: boolean;
  readonly sheetTitle?: string;
  readonly numbered?: boolean;
}

export interface SheetFileOptions extends DrawingOptions {
  readonly paper?: string;
}

export interface SequenceOptions extends DrawingOptions {
  readonly format: string;
}

const drawPosePage = async (ref: string, options: DrawingOptions): Promise<void> => {
  const camera = options.camera === undefined ? {} : { camera: resolveCamera(parseCamera(options.camera)) };
  const pose = await resolvePose(ref, options.lib);
  const skeleton = await skeletonFor(pose, options);
  await writeOutput(options.out, buildShowcaseHtml([{ pose, skeleton }], { bundle: await readViewerBundle(), ...camera }));
};

export const drawPose = async (ref: string, options: DrawingOptions, plan: OutputPlan): Promise<void> => {
  if (plan.kind === 'posePage') return drawPosePage(ref, options);
  const drawing = renderOptionsFrom(options);
  const encode = pictureEncoder(plan.format, options);
  const pose = await resolvePose(ref, options.lib);
  const skeleton = await skeletonFor(pose, options);
  await writeOutput(options.out, encode(renderSvg(pose, { ...drawing, skeleton })));
};

const posesOfContactSheet = async (refs: readonly string[], options: ContactSheetOptions): Promise<PoseSpec[]> => {
  if (options.sequence === undefined) return chosenPoses(refs, options);
  return (await stepsOfSequence(options.sequence, options.lib)).map((step) => ({ ...step.pose, name: step.label }));
};

/** One file for every page. */
const writePages = async (layout: PagedLayout, options: DrawingOptions, plan: OutputPlan): Promise<void> => {
  const encode = pictureEncoder(plan.format, options);
  const pages = renderSheetPages(layout);
  for (const [index, page] of pages.entries()) {
    await writeOutput(pagePath(options.out, { index, count: pages.length }), encode(page));
  }
};

export const drawContactSheet = async (
  refs: readonly string[],
  options: ContactSheetOptions,
  plan: OutputPlan,
): Promise<void> => {
  const poses = await posesOfContactSheet(refs, options);
  const grid = {
    columns: parseIntOption(options.columns, 'columns'),
    cellWidth: parseIntOption(options.width, 'width'),
    cellHeight: parseIntOption(options.height, 'height'),
    numbered: options.numbered === true,
    ...(options.sheetTitle === undefined ? {} : { heading: options.sheetTitle }),
    drawing: figureOptionsFrom(options),
  };
  const skeletons = await Promise.all(poses.map((pose) => skeletonFor(pose, options)));
  await writePages(layoutGrid(poses, grid, skeletons), options, plan);
};

const sheetFrom = async (path: string, sources: PoseSources, paper: string | undefined): Promise<SheetSpec> => {
  const sheet = readSheet(await readFile(path, 'utf8'), path, sources);
  return paper === undefined ? sheet : { ...sheet, paper: parsePaper(paper) };
};

export const drawSheetFile = async (path: string, options: SheetFileOptions, plan: OutputPlan): Promise<void> => {
  const sources = { library: (await library(options.lib)).poses };
  const sheet = await sheetFrom(path, sources, options.paper);
  // A pose that asks to be settled is settled here as in every other command.
  const skeletons = await Promise.all(expandSheet(sheet, sources).map(({ pose }) => skeletonFor(pose, options)));
  const layout = layoutSheet(sheet, sources, skeletons);
  if (plan.format !== 'html') return writePages(layout, options, plan);
  await writeOutput(options.out, buildPrintableHtml(renderSheetPages(layout), layout.paper, sheet.name));
};

export const drawSequence = async (id: string, options: SequenceOptions, plan: OutputPlan): Promise<void> => {
  const drawing = renderOptionsFrom(options);
  const encode = pictureEncoder(plan.format, options);
  const steps = await stepsOfSequence(id, options.lib);
  for (const [index, step] of steps.entries()) {
    const path = `${options.out}/${stepName(step, { index, count: steps.length })}.${plan.format}`;
    const skeleton = await skeletonFor(step.pose, options);
    await writeOutput(path, encode(renderSvg({ ...step.pose, name: step.label }, { ...drawing, skeleton })));
  }
};
