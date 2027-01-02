/**
 * The goldens: what the engine produces today, stored under packages/engine/golden/.
 *
 *   npm run golden:update     store what the engine produces now
 *
 * This command is the only thing that writes them; the tests only compare. This
 * file says what is covered; each kind of golden has its own module beside it
 * that knows how to compare and store it.
 */
import { setImmediate } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { bundledLibrary, renderPng } from '@franzenzenhofer/asanakit';
import {
  type CameraPresetId,
  layoutSheet,
  type Library,
  type PoseSpec,
  renderSheetPages,
  renderSvg,
  type SheetSpec,
  solvePose,
  STYLE_IDS,
} from '@franzenzenhofer/asanakit-engine';
import { exportGlb } from '@franzenzenhofer/asanakit-three/node';
import { compareRenders, describeRenderChanges, writeGoldenFiles, type GoldenRender } from './golden-renders.js';
import { sceneText } from './golden-scene.js';
import {
  changesOf,
  describeChanges,
  mergeSkeletons,
  readSkeletons,
  solveSkeletons,
  writeSkeletons,
} from './golden-skeletons.js';

/** Drawn in style `stick` beside the pose's own camera, so every side of a figure is covered. */
const CAMERAS: readonly CameraPresetId[] = ['front', 'side', 'back', 'top'];

/** Standing, folded, arched, twisted, inverted, balanced, lying: a small sample of every kind of figure. */
const FULL_FILE_POSES: ReadonlySet<string> = new Set([
  'tadasana',
  'uttanasana',
  'urdhva-dhanurasana',
  'ardha-matsyendrasana',
  'sirsasana',
  'bakasana',
  'savasana',
  'viparita-karani',
]);

/** Drawn as PNG with their titles: between them they have thin and bold text, italics and most letters of Sanskrit. */
const PNG_POSES: ReadonlySet<string> = new Set([
  'ashtanga-namaskara',
  'karnapidasana',
  'parivrtta-janu-sirsasana',
  'pincha-mayurasana',
  'supta-padangusthasana',
]);

/** Drawn with the marks for gaze and breath: a hand, the nose from the front, a dot, up, to the side, and every breath in use. */
const MARKED: readonly (readonly [pose: string, camera?: CameraPresetId])[] = [
  ['utthita-trikonasana'], ['tadasana'], ['navasana', 'front'], ['ustrasana'], ['ardha-matsyendrasana'],
];

const PNG_WIDTH = 900;

/** The sample poses are stored as whole SVG files, in every style from their own camera. */
export const isStoredInFull = (key: string): boolean => {
  const [pose = '', camera] = key.split('/');
  return camera === 'own' && FULL_FILE_POSES.has(pose);
};

/** Every bundled pose: a new file is covered without being listed anywhere. */
export const goldenPoses = (): PoseSpec[] => [...bundledLibrary().poses.values()];

const pictureOf = (key: string, content: string): GoldenRender => ({ key, extension: 'svg', content });

const picturesOf = (pose: PoseSpec): GoldenRender[] => [
  ...STYLE_IDS.map((style) => pictureOf(`${pose.id}/own/${style}`, renderSvg(pose, { style }))),
  ...CAMERAS.map((camera) => pictureOf(`${pose.id}/${camera}/stick`, renderSvg(pose, { style: 'stick', camera }))),
];

const markedPictures = ({ poses }: Library): GoldenRender[] =>
  MARKED.map(([id, camera]) => {
    const pose = poses.get(id);
    if (pose === undefined) throw new Error(`No pose "${id}" to draw with its marks`);
    const options = { gaze: true, breath: true, ...(camera === undefined ? {} : { camera }) };
    return pictureOf(`${id}/${camera ?? 'own'}/marks`, renderSvg(pose, options));
  });

const pngOf = (key: string, svg: string): GoldenRender => ({
  key: `${key}/png`,
  extension: 'png',
  content: renderPng(svg, { width: PNG_WIDTH }),
});

const printedPages = (sheet: SheetSpec): string[] => renderSheetPages(layoutSheet(sheet));

const pagesOf = (sheet: SheetSpec): GoldenRender[] =>
  printedPages(sheet).map((page, i) => pictureOf(`${sheet.id}/page-${i + 1}`, page));

const sceneOf = async (pose: PoseSpec): Promise<GoldenRender> => {
  const { engaged, stretched } = pose.muscles;
  const glb = await exportGlb(solvePose(pose), { engaged, stretched, props: pose.props });
  return { key: `${pose.id}/scene`, extension: 'txt', content: sceneText(glb) };
};

/** With a pause after each, or the test that draws all of this could not answer its runner for more than a minute on a slow machine. */
const drawnFrom = async <Item>(items: Iterable<Item>, draw: (item: Item) => GoldenRender[] | Promise<GoldenRender[]>): Promise<GoldenRender[]> => {
  const renders: GoldenRender[] = [];
  for (const item of items) {
    renders.push(...await draw(item));
    await setImmediate();
  }
  return renders;
};

/** PNG files have no tolerance: they are the same bytes on every machine, letters included. */
const pngsOf = async (library: Library): Promise<GoldenRender[]> => [
  ...await drawnFrom([...library.poses.values()].filter(({ id }) => PNG_POSES.has(id)), (pose) => [pngOf(`${pose.id}/title`, renderSvg(pose, { title: true }))]),
  ...await drawnFrom(library.sheets.values(), (sheet) => printedPages(sheet).slice(0, 1).map((page) => pngOf(`${sheet.id}/page-1`, page))),
];

/** Everything that is hashed: pictures, printed pages, PNG files and 3D scenes. */
export const rendersOf = async (library: Library): Promise<GoldenRender[]> => [
  ...await drawnFrom(library.poses.values(), picturesOf),
  ...markedPictures(library),
  ...await drawnFrom(library.sheets.values(), pagesOf),
  ...await pngsOf(library),
  ...await drawnFrom(library.poses.values(), async (pose) => [await sceneOf(pose)]),
];

export const goldenRenders = (): Promise<GoldenRender[]> => rendersOf(bundledLibrary());

const updateSkeletons = async (): Promise<string> => {
  const stored = await readSkeletons();
  const solved = solveSkeletons(goldenPoses());
  const changes = changesOf(stored, solved);
  await writeSkeletons(mergeSkeletons(stored, solved));
  return changes.length === 0 ? 'golden skeletons: nothing changed' : describeChanges(changes);
};

const updateRenders = async (): Promise<string> => {
  const renders = await goldenRenders();
  const changes = await compareRenders(renders, isStoredInFull);
  await writeGoldenFiles(renders, isStoredInFull);
  return changes.length === 0 ? 'golden renders: nothing changed' : describeRenderChanges(changes);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(await updateSkeletons());
  console.log(await updateRenders());
}
