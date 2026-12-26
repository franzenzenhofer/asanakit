/**
 * The pictures under examples/, which the README shows, one sheet for each
 * family of poses under docs/library/families/, which the review shows, and
 * those of the authoring guide under docs/authoring/.
 *
 *   npm run gallery     draw them all again
 *
 * This command is the only thing that writes them; tests/library/examples.test.ts
 * and tests/guide.test.ts draw the same lists and compare.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import {
  type CameraPresetId,
  expandSheet,
  type GridOptions,
  layoutGrid,
  type Library,
  type PoseSpec,
  RECOMMENDED_FAMILIES,
  renderSheetPages,
  renderSvg,
  STYLE_IDS,
  STYLE_NAMES,
} from '@franzenzenhofer/asanakit-engine';
import { contactSheet, poseBlock, REAL_VIEW } from './contact-sheet.js';
import { guidePictures } from './guide-pictures.js';
import { guide } from './guide.js';
import { CELL, type Example, strip } from './picture-strip.js';

export const EXAMPLES_FOLDER = fileURLToPath(new URL('../examples/', import.meta.url));

export const FAMILIES_FOLDER = fileURLToPath(new URL('../docs/library/families/', import.meta.url));

export const GUIDE_FOLDER = fileURLToPath(new URL('../docs/authoring/', import.meta.url));

const CAMERAS: readonly CameraPresetId[] = ['front', 'three-quarter', 'side', 'back', 'top'];

const findPose = (library: Library, id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`No pose "${id}" in the bundled library`);
  return pose;
};

const PRACTICE_CELL = 250;

/** The steps of a bundled sheet on one picture, in practice order. */
const practice = (library: Library, id: string, { name, ...grid }: Omit<GridOptions, 'cellWidth'> & { name: string }): Example => {
  const sheet = library.sheets.get(id);
  if (sheet === undefined) throw new Error(`No sheet "${id}" in the bundled library`);
  const pages = renderSheetPages(layoutGrid(expandSheet(sheet), { ...grid, cellWidth: PRACTICE_CELL, numbered: true }));
  // A grid is one page.
  return { name, svg: pages.join(''), pngWidth: grid.columns * PRACTICE_CELL };
};

const primarySeries = (library: Library): Example =>
  practice(library, 'ashtanga-primary', {
    name: 'ashtanga-primary-series',
    columns: 7,
    cellHeight: 320,
    heading: 'Ashtanga Primary Series - Yoga Chikitsa',
  });

/** What the README begins with: a whole short practice, two rows high. */
const sunSalutation = (library: Library): Example =>
  practice(library, 'surya-namaskara-a', { name: 'sun-salutation', columns: 6, cellHeight: 300 });

const styleStrip = (pose: PoseSpec): Example =>
  strip(
    'styles',
    STYLE_IDS.map((style) => renderSvg({ ...pose, name: STYLE_NAMES[style] }, { ...CELL, style, title: true })),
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
    CAMERAS.map((camera) => renderSvg({ ...pose, name: camera }, { ...CELL, camera, title: true })),
  );

const anatomy = (pose: PoseSpec): Example => ({
  name: 'anatomy',
  svg: renderSvg(pose, { style: 'anatomy', width: 620, height: 460, title: true, caption: true }),
  pngWidth: 900,
});

const annotated = (pose: PoseSpec): Example => {
  const annotations: PoseSpec['annotations'] = [
    ...pose.annotations,
    { type: 'plumb', at: 'shoulderR', dashed: true, label: 'stack the shoulders' },
    { type: 'line', from: 'ankleL', to: 'hipJointL', dashed: true, extend: 0.05 },
    { type: 'label', at: 'kneeL', text: 'one straight line', offset: [0.08, 0.03] },
  ];
  const svg = renderSvg({ ...pose, annotations }, { style: 'blueprint', width: 700, height: 520, title: true });
  return { name: 'annotated', svg, pngWidth: 1000 };
};

/** Every picture under examples/. A file there that is not in this list fails the test. */
export const galleryExamples = (library: Library): Example[] => {
  const downwardDog = findPose(library, 'adho-mukha-svanasana');
  return [
    sunSalutation(library),
    primarySeries(library),
    styleStrip(downwardDog),
    ...singleStyles(downwardDog),
    orbitStrip(findPose(library, 'virabhadrasana-b')),
    anatomy(downwardDog),
    annotated(findPose(library, 'utthita-trikonasana')),
  ];
};

/** Wide enough for the longest id over a figure. */
const FAMILY_CELL = { width: 480, height: 380 };

/** Every pose of a family as a teacher gets it: the default figure from its own camera. */
export const familySheets = (library: Library): Example[] =>
  RECOMMENDED_FAMILIES.map((family) => {
    const poses = [...library.poses.values()].filter((pose) => pose.family === family).sort((a, b) => (a.id < b.id ? -1 : 1));
    const blocks = poses.map((pose) => poseBlock(pose, [REAL_VIEW], FAMILY_CELL));
    return { name: family, svg: contactSheet({ title: `${family}, ${poses.length} poses`, columns: 4, cell: FAMILY_CELL, blocks }), pngWidth: 1400 };
  });

/** Only as PNG: the SVG of a family has megabytes, and the guide needs none. */
const writePng = async (folder: string, { name, svg, pngWidth }: Example): Promise<void> => {
  const path = join(folder, `${name}.png`);
  await writeFile(path, renderPng(svg, { width: pngWidth }));
  console.log(path);
};

const writeExample = async ({ name, svg, pngWidth }: Example): Promise<void> => {
  await writeFile(join(EXAMPLES_FOLDER, `${name}.svg`), svg);
  await writeFile(join(EXAMPLES_FOLDER, `${name}.png`), renderPng(svg, { width: pngWidth }));
  console.log(`examples/${name}.svg + .png`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(EXAMPLES_FOLDER, { recursive: true });
  await mkdir(FAMILIES_FOLDER, { recursive: true });
  await mkdir(GUIDE_FOLDER, { recursive: true });
  const library = bundledLibrary();
  for (const example of galleryExamples(library)) await writeExample(example);
  for (const sheet of familySheets(library)) await writePng(FAMILIES_FOLDER, sheet);
  for (const picture of guidePictures(guide())) await writePng(GUIDE_FOLDER, picture);
}
