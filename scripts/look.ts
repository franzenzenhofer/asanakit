/**
 * Draw everything there is to judge by eye into out/look/.
 *
 *   npm run look                    every yoga pose, the styles, the paged sheets
 *   npm run look -- padmasana ...   only these poses: one row per pose, and all of them in two styles from four sides
 *
 * A full run first removes the PNG files of earlier runs from out/look/, so a
 * sheet found there always shows the current code.
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import { layoutSheet, type Library, type PoseSpec, renderSheetPages, type SheetLayout, STYLE_IDS, STYLE_NAMES } from '@franzenzenhofer/asanakit-engine';
import {
  aroundBlock,
  contactSheet,
  FRONT_VIEW,
  OWN_VIEW,
  poseBlock,
  REAL_VIEW,
  SIDE_VIEW,
  styleBlock,
  THREE_QUARTER_VIEW,
  type View,
} from './contact-sheet.js';
import type { Size } from './nested-svg.js';
import { styleSheet } from './style-sheets.js';

const OUT = fileURLToPath(new URL('../out/look/', import.meta.url));

/** A standing pose with both arms, both legs and the head in clear sight. */
const STYLE_SAMPLE = 'utthita-trikonasana';

/** A4 at 150 dpi: the 2.8 mm captions, the smallest print on a page, come out at 16.5 px. */
const PAGE_WIDTH = 1240;

interface Picture {
  readonly name: string;
  readonly svg: string;
  readonly width?: number;
}

/** What one kind of contact sheet shows, and how it is laid out. */
interface SheetKind {
  readonly prefix: string;
  readonly title: string;
  /** Names the poses of one sheet in its file name. */
  readonly nameOf: (ids: readonly string[]) => string;
  readonly views: readonly View[];
  readonly posesPerSheet: number;
  readonly columns: number;
  readonly cell: Size;
}

/** The full library is sorted by id, so the first and the last id say what lies between. */
const nameRange = (ids: readonly string[]): string => `${ids[0]}-to-${ids.at(-1)}`;

/** Chosen poses form no range, so each one is named. */
const nameEach = (ids: readonly string[]): string => ids.join('+');

const SIDES: SheetKind = {
  prefix: 'sides',
  nameOf: nameRange,
  title: 'Left side blue, right side red',
  views: [OWN_VIEW, FRONT_VIEW, SIDE_VIEW, THREE_QUARTER_VIEW],
  posesPerSheet: 12,
  columns: 2,
  cell: { width: 300, height: 260 },
};

const DEFAULT_FIGURE: SheetKind = {
  prefix: 'default',
  nameOf: nameRange,
  title: 'The default figure in its real colours, own camera',
  views: [REAL_VIEW],
  posesPerSheet: 12,
  columns: 4,
  cell: { width: 480, height: 400 },
};

const SELECTED: SheetKind = {
  prefix: 'selected',
  nameOf: nameEach,
  title: 'Default figure, then left side blue, right side red',
  views: [REAL_VIEW, ...SIDES.views],
  posesPerSheet: 4,
  columns: 1,
  cell: { width: 400, height: 360 },
};

const BATCH_STYLES = ['stick', 'anatomy'] as const;

const chunk = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

const poseSheets = (poses: readonly PoseSpec[], kind: SheetKind): Picture[] => {
  const groups = chunk(poses, kind.posesPerSheet);
  return groups.map((group, i) => {
    const poseNames = kind.nameOf(group.map((pose) => pose.id));
    return {
      name: [kind.prefix, String(i + 1).padStart(2, '0'), poseNames].join('-'),
      svg: contactSheet({
        title: `${kind.title} (sheet ${i + 1} of ${groups.length})`,
        columns: kind.columns,
        cell: kind.cell,
        blocks: group.map((pose) => poseBlock(pose, kind.views, kind.cell)),
      }),
    };
  });
};

const stylesOfPose = (pose: PoseSpec): Picture => {
  const cell = DEFAULT_FIGURE.cell;
  return {
    name: `styles-${pose.id}`,
    svg: contactSheet({
      title: `${pose.id} in all ${STYLE_IDS.length} styles`,
      columns: DEFAULT_FIGURE.columns,
      cell,
      blocks: STYLE_IDS.map((style) => styleBlock(pose, style, cell)),
    }),
  };
};

/** What a batch of new poses is judged by: one row per pose, the drawing and the muscles side by side, from all around. */
const batchSheet = (poses: readonly PoseSpec[]): Picture => {
  const cell = SELECTED.cell;
  return {
    name: `batch-${poses[0]?.id}-and-${poses.length - 1}-more`,
    svg: contactSheet({
      title: BATCH_STYLES.map((style) => STYLE_NAMES[style]).join(', then '),
      columns: BATCH_STYLES.length,
      cell,
      blocks: poses.flatMap((pose) => BATCH_STYLES.map((style) => aroundBlock(pose, style, cell))),
    }),
  };
};

const pagedSheets = (layout: SheetLayout): Picture[] => {
  const pages = renderSheetPages(layout);
  return pages.map((svg, i) => ({
    name: `paged-${layout.sheet.id}-page-${i + 1}-of-${pages.length}`,
    svg,
    width: PAGE_WIDTH,
  }));
};

const findPose = (library: Library, id: string): PoseSpec => {
  const pose = library.poses.get(id);
  if (pose === undefined) throw new Error(`No yoga pose "${id}" in the bundled library`);
  return pose;
};

const everything = (library: Library): Picture[] => {
  const poses = [...library.poses.keys()].sort().map((id) => findPose(library, id));
  return [
    ...poseSheets(poses, DEFAULT_FIGURE),
    ...poseSheets(poses, SIDES),
    stylesOfPose(findPose(library, STYLE_SAMPLE)),
    ...STYLE_IDS.flatMap((style) => pagedSheets(styleSheet(library, style))),
    ...[...library.sheets.values()].flatMap((sheet) => pagedSheets(layoutSheet(sheet))),
  ];
};

const removeOldPictures = async (): Promise<void> => {
  for (const file of await readdir(OUT)) {
    if (file.endsWith('.png')) await rm(join(OUT, file));
  }
};

const write = async ({ name, svg, width }: Picture): Promise<void> => {
  const path = join(OUT, `${name}.png`);
  await writeFile(path, renderPng(svg, width === undefined ? {} : { width }));
  console.log(path);
};

const started = performance.now();
const ids = [...new Set(process.argv.slice(2))];
const library = bundledLibrary();
const chosen = ids.map((id) => findPose(library, id));
const pictures = ids.length === 0 ? everything(library) : [...poseSheets(chosen, SELECTED), batchSheet(chosen)];

await mkdir(OUT, { recursive: true });
if (ids.length === 0) await removeOldPictures();
for (const picture of pictures) await write(picture);

const poseCount = ids.length === 0 ? library.poses.size : ids.length;
const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(`${pictures.length} files, ${poseCount} poses, ${seconds} s`);
