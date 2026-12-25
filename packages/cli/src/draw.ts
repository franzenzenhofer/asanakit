/** The work behind `render`, `sheet` and `sequence`: load, solve, let the engine draw, write what the plan says. */
import { readFile } from 'node:fs/promises';
import {
  buildPrintableHtml,
  expandSequence,
  expandSheet,
  layoutSheet,
  parseSheet,
  type PoseSpec,
  renderSheet,
  renderSheetPages,
  renderSvg,
  resolveCamera,
  type SheetSpec,
  type Skeleton,
  skeletonKey,
} from '@franzenzenhofer/asanakit-engine';
import { buildShowcaseHtml } from '@franzenzenhofer/asanakit-three';
import { type DrawingOptions, renderOptionsFrom } from './drawing-options.js';
import { type OutputPlan, pagePath, stepName } from './output-plan.js';
import { library, parseCamera, parseIntOption, parsePaper, resolvePose, sequenceNamed } from './resolve.js';
import { type SettleOption, skeletonFor } from './solve.js';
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
  if (options.sequence === undefined && options.all !== true) {
    return Promise.all(refs.map((ref) => resolvePose(ref, options.lib)));
  }
  const lib = await library(options.lib);
  if (options.sequence === undefined) return [...lib.poses.values()];
  const steps = expandSequence(sequenceNamed(lib, options.sequence), { library: lib.poses });
  return steps.map((step) => ({ ...step.pose, name: step.label }));
};

export const drawContactSheet = async (
  refs: readonly string[],
  options: ContactSheetOptions,
  plan: OutputPlan,
): Promise<void> => {
  const { width, height, ...drawing } = renderOptionsFrom(options);
  const columns = parseIntOption(options.columns, 'columns');
  const encode = pictureEncoder(plan.format, options);
  const poses = await posesOfContactSheet(refs, options);
  const svg = renderSheet(poses, {
    ...drawing,
    skeletons: await Promise.all(poses.map((pose) => skeletonFor(pose, options))),
    columns,
    ...(width === undefined ? {} : { cellWidth: width }),
    ...(height === undefined ? {} : { cellHeight: height }),
    title: true,
    ...(options.sheetTitle === undefined ? {} : { sheetTitle: options.sheetTitle }),
    ...(options.numbered === undefined ? {} : { numbered: options.numbered }),
  });
  await writeOutput(options.out, encode(svg));
};

const readSheet = async (path: string, paper: string | undefined): Promise<SheetSpec> => {
  const sheet = parseSheet(await readFile(path, 'utf8'), path);
  return paper === undefined ? sheet : { ...sheet, paper: parsePaper(paper) };
};

/** The skeletons of the poses on a sheet. A pose that asks to be settled is settled here as in every other command. */
const skeletonsOf = async (poses: readonly PoseSpec[], options: SettleOption): Promise<Map<string, Skeleton>> =>
  new Map(await Promise.all(poses.map(async (pose) => [skeletonKey(pose), await skeletonFor(pose, options)] as const)));

export const drawSheetFile = async (path: string, options: SheetFileOptions, plan: OutputPlan): Promise<void> => {
  const encode = pictureEncoder(plan.format, options);
  const sources = { library: (await library(options.lib)).poses };
  const sheet = await readSheet(path, options.paper);
  const skeletons = await skeletonsOf(expandSheet(sheet, sources).map((step) => step.pose), options);
  const layout = layoutSheet(sheet, sources, { skeletons });
  const pages = renderSheetPages(layout);
  if (plan.format === 'html') return writeOutput(options.out, buildPrintableHtml(pages, layout.paper, sheet.name));

  for (const [index, page] of pages.entries()) {
    await writeOutput(pagePath(options.out, { index, count: pages.length }), encode(page));
  }
};

export const drawSequence = async (id: string, options: SequenceOptions, plan: OutputPlan): Promise<void> => {
  const drawing = renderOptionsFrom(options);
  const encode = pictureEncoder(plan.format, options);
  const lib = await library(options.lib);
  const steps = expandSequence(sequenceNamed(lib, id), { library: lib.poses });
  for (const [index, step] of steps.entries()) {
    const path = `${options.out}/${stepName(step, { index, count: steps.length })}.${plan.format}`;
    const skeleton = await skeletonFor(step.pose, options);
    await writeOutput(path, encode(renderSvg({ ...step.pose, name: step.label }, { ...drawing, skeleton })));
  }
};
