/**
 * The goldens: what the engine produces today, stored under tests/golden/.
 *
 *   npm run golden:update     store what the engine produces now
 *
 * This command is the only thing that writes them; the tests only compare. This
 * file says what is covered; each kind of golden has its own module beside it
 * that knows how to compare and store it.
 */
import { join } from 'node:path';
import { bundledLibraryPath, loadLibrary } from '../src/cli/load.js';
import type { CameraPresetId } from '../src/core/camera.js';
import { DEFAULT_RIG } from '../src/core/rig.js';
import { solveSkeleton } from '../src/core/skeleton.js';
import { exportGlbBytes } from '../src/export3d/index.js';
import type { Library } from '../src/library/index.js';
import { resolveFigure, STYLE_IDS, type PoseSpec, type SequenceSpec } from '../src/model/index.js';
import { renderSvg } from '../src/render/index.js';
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
import { sequencePages } from './sequence-pages.js';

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

/** The sample poses are stored as whole SVG files, in every style from their own camera. */
export const isStoredInFull = (key: string): boolean => {
  const [pose = '', camera] = key.split('/');
  return camera === 'own' && FULL_FILE_POSES.has(pose);
};

/** Everything under poses/yoga: a new file is covered without being listed anywhere. */
const goldenLibrary = (): Promise<Library> => loadLibrary(join(bundledLibraryPath(), 'yoga'));

export const goldenPoses = async (): Promise<PoseSpec[]> => [...(await goldenLibrary()).poses.values()];

const pictureOf = (key: string, content: string): GoldenRender => ({ key, extension: 'svg', content });

const picturesOf = (pose: PoseSpec): GoldenRender[] => [
  ...STYLE_IDS.map((style) => pictureOf(`${pose.id}/own/${style}`, renderSvg(pose, { style }))),
  ...CAMERAS.map((camera) => pictureOf(`${pose.id}/${camera}/stick`, renderSvg(pose, { style: 'stick', camera }))),
];

const pagesOf = (sequence: SequenceSpec, library: Library): GoldenRender[] =>
  sequencePages(sequence, library).map((page, i) => pictureOf(`${sequence.id}/page-${i + 1}`, page));

const sceneOf = async (pose: PoseSpec): Promise<GoldenRender> => {
  const { engaged, stretched } = pose.muscles;
  const skeleton = solveSkeleton(resolveFigure(pose.figure), DEFAULT_RIG);
  const glb = await exportGlbBytes(skeleton, { engaged, stretched, props: pose.props });
  return { key: `${pose.id}/scene`, extension: 'txt', content: sceneText(glb) };
};

/** Everything that is hashed: pictures, printed pages and 3D scenes. */
export const rendersOf = async (library: Library): Promise<GoldenRender[]> => {
  const poses = [...library.poses.values()];
  return [
    ...poses.flatMap(picturesOf),
    ...[...library.sequences.values()].flatMap((sequence) => pagesOf(sequence, library)),
    ...(await Promise.all(poses.map(sceneOf))),
  ];
};

export const goldenRenders = async (): Promise<GoldenRender[]> => rendersOf(await goldenLibrary());

const updateSkeletons = async (): Promise<string> => {
  const stored = await readSkeletons();
  const solved = solveSkeletons(await goldenPoses());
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

if (process.argv[1] === new URL(import.meta.url).pathname) {
  console.log(await updateSkeletons());
  console.log(await updateRenders());
}
