/**
 * Browser entry for the pages that `html.ts` builds. Bundled by esbuild into a single
 * IIFE (three.js included) and inlined into the generated HTML, so the file
 * works offline, from file://, with no CDN and no install.
 *
 * The page carries one or more solved skeletons as JSON on `window.ASANAKIT_VIEWER`,
 * and an element `#asanakit-3d` that the viewer fills. Any element with
 * `data-asanakit-pose` or `data-pose-card` shows the pose it names when clicked.
 */
import { type CameraAngles, type MuscleEntry, type Prop, type Skeleton, type StyleId, STYLES } from '@franzenzenhofer/asanakit-engine';
import { createViewer } from '../src/viewer.js';

interface ViewerPose {
  readonly id: string;
  readonly skeleton: Skeleton;
  readonly engaged: readonly MuscleEntry[];
  readonly stretched: readonly MuscleEntry[];
  readonly props: readonly Prop[];
}

declare global {
  interface Window {
    ASANAKIT_VIEWER: { readonly poses: readonly ViewerPose[]; readonly camera: CameraAngles; readonly style: StyleId };
  }
}

const { poses, camera, style } = window.ASANAKIT_VIEWER;
const mount = document.getElementById('asanakit-3d');
if (mount === null) throw new Error('asanakit viewer: no #asanakit-3d element to mount into');

const viewer = createViewer(mount, { camera, afterTurn: 'glide' });

const select = (id: string | undefined): void => {
  const pose = poses.find((candidate) => candidate.id === id);
  if (pose === undefined) throw new Error(`asanakit viewer: this page has no pose "${id}"`);
  viewer.show(pose.skeleton, { ...pose, style: STYLES[style] });
  viewer.centreOn(pose.skeleton);
  document.querySelectorAll('[data-asanakit-pose]').forEach((button) => {
    button.classList.toggle('active', button.getAttribute('data-asanakit-pose') === pose.id);
  });
};

// The page never wires its own handlers: no inline onclick anywhere, so pose
// data can never smuggle script through an attribute.
document.querySelectorAll('[data-asanakit-pose], [data-pose-card]').forEach((element) => {
  const id = element.getAttribute('data-asanakit-pose') ?? element.getAttribute('data-pose-card');
  if (id !== null) element.addEventListener('click', () => { select(id); });
});

select(poses[0]?.id);
