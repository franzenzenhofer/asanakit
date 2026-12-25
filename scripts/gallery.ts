/**
 * The pictures under examples/, which the README shows.
 *
 *   npm run gallery     draw them all again
 *
 * This command is the only thing that writes them; tests/library/examples.test.ts
 * draws the same list and compares.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLibrary, type LoadedLibrary } from '../src/cli/load.js';
import { renderPng } from '../src/cli/raster.js';
import type { CameraPresetId } from '../src/core/camera.js';
import { expandSequence, STYLE_IDS, type PoseSpec } from '../src/model/index.js';
import {
  el,
  group,
  renderSheet,
  renderSvg,
  renderSvgNode,
  serialize,
  type SvgNode,
} from '../src/render/index.js';

export const EXAMPLES_FOLDER = fileURLToPath(new URL('../examples/', import.meta.url));

export interface Example {
  /** The file name without its extension. */
  readonly name: string;
  readonly svg: string;
  readonly pngWidth: number;
}

const CELL = { width: 300, height: 280 };
const CAMERAS: readonly CameraPresetId[] = ['front', 'three-quarter', 'side', 'back', 'top'];

const findPose = (library: LoadedLibrary, id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`No pose "${id}" in ${library.root}`);
  return pose;
};

/** The full Primary Series, in practice order. */
const primarySeries = (library: LoadedLibrary): Example => {
  const sequence = library.sequences.get('ashtanga-primary');
  if (sequence === undefined) throw new Error(`No sequence "ashtanga-primary" in ${library.root}`);
  const steps = expandSequence(sequence, library).map((step) => ({ ...step.pose, name: step.label }));
  const svg = renderSheet(steps, {
    columns: 7,
    cellWidth: 250,
    cellHeight: 300,
    numbered: true,
    title: true,
    sheetTitle: 'Ashtanga Primary Series - Yoga Chikitsa',
  });
  return { name: 'ashtanga-primary-series', svg, pngWidth: 1750 };
};

/** Cells side by side. The sheet renderer has one style and camera for all cells, here each has its own. */
const strip = (name: string, cells: readonly SvgNode[]): Example => {
  const width = CELL.width * cells.length;
  const root = el(
    'svg',
    { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${width} ${CELL.height}`, width, height: CELL.height },
    cells.map((cell, i) => group({ transform: `translate(${i * CELL.width} 0)` }, [cell])),
  );
  return { name, svg: serialize(root), pngWidth: width };
};

const styleStrip = (pose: PoseSpec): Example =>
  strip(
    'styles',
    STYLE_IDS.map((style) => renderSvgNode({ ...pose, name: style }, { ...CELL, style, title: true })),
  );

const singleStyles = (pose: PoseSpec): Example[] =>
  STYLE_IDS.map((style) => ({
    name: `style-${style}`,
    svg: renderSvg(pose, { style, width: 400, height: 320 }),
    pngWidth: 400,
  }));

/** One pose from any viewpoint: what a 3D core buys. */
const orbitStrip = (pose: PoseSpec): Example =>
  strip(
    'orbit',
    CAMERAS.map((camera) => renderSvgNode({ ...pose, name: camera }, { ...CELL, camera, title: true })),
  );

const anatomy = (pose: PoseSpec): Example => ({
  name: 'anatomy',
  svg: renderSvg(pose, { style: 'anatomy', width: 620, height: 460, title: true, caption: true }),
  pngWidth: 900,
});

const annotated = (pose: PoseSpec): Example => {
  const annotations: PoseSpec['annotations'] = [
    ...pose.annotations,
    { type: 'plumb', at: 'shoulderL', dashed: true, label: 'stack the shoulders' },
    { type: 'line', from: 'handTipL', to: 'handTipR', dashed: true, extend: 0.05, label: 'one straight line' },
  ];
  const svg = renderSvg({ ...pose, annotations }, { style: 'blueprint', width: 700, height: 520, title: true });
  return { name: 'annotated', svg, pngWidth: 1000 };
};

/** Every picture under examples/. A file there that is not in this list fails the test. */
export const galleryExamples = (library: LoadedLibrary): Example[] => {
  const downwardDog = findPose(library, 'adho-mukha-svanasana');
  return [
    primarySeries(library),
    styleStrip(downwardDog),
    ...singleStyles(downwardDog),
    orbitStrip(findPose(library, 'virabhadrasana-b')),
    anatomy(downwardDog),
    annotated(findPose(library, 'utthita-trikonasana')),
  ];
};

const writeExample = async ({ name, svg, pngWidth }: Example): Promise<void> => {
  await writeFile(join(EXAMPLES_FOLDER, `${name}.svg`), svg);
  await writeFile(join(EXAMPLES_FOLDER, `${name}.png`), renderPng(svg, { width: pngWidth }));
  console.log(`examples/${name}.svg + .png`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(EXAMPLES_FOLDER, { recursive: true });
  for (const example of galleryExamples(await loadLibrary())) await writeExample(example);
}
