import type { Bounds, LandmarkId } from '../core/types.js';
import type { Vec3 } from '../core/vec3.js';
import type { PoseSpec } from '../format/index.js';
import { viewProjector, viewUnprojector } from './camera.js';
import { carryAlong } from './press.js';
import { sceneOf, type RenderOptions } from './scene.js';

/** A place in a picture, and how near it is to the camera. */
export interface PicturePoint {
  /** In the units of the picture's viewBox, from its left edge. */
  readonly x: number;
  /** In the units of the picture's viewBox, from its top edge. */
  readonly y: number;
  /** Toward the camera, in the units of space, where a figure of scale 1 is 1 tall. It does not change x or y. */
  readonly depth: number;
}

/**
 * Where `renderSvg` with the same pose and options draws every landmark. The one stroke that ends beside its landmark is
 * the foot of a line figure: it goes to the outer toes, and `toeL` and `toeR` are the middle of the toes.
 */
export const projectLandmarks = (pose: PoseSpec, options: RenderOptions = {}): Record<LandmarkId, PicturePoint> => {
  const { skeleton, proj } = sceneOf(pose, options).ctx;
  const toView = viewProjector(skeleton.camera);
  const place = (point: Vec3): PicturePoint => {
    const [across, up, depth] = toView(point);
    const [x, y] = proj.p([across, up]);
    return { x, y, depth };
  };
  return Object.fromEntries(
    Object.entries(skeleton.source.landmarks).map(([id, point]) => [id, place(point)]),
  ) as Record<LandmarkId, PicturePoint>;
};

/**
 * The room that `renderSvg` fits a picture to: all that it shows, as the camera sees it, in the units of space from the origin. The
 * floor is at height 0 when it is seen from its own level.
 */
export const pictureBounds = (pose: PoseSpec, options: RenderOptions = {}): Bounds => sceneOf(pose, options).ctx.content;

/**
 * The point in space that lies at a place of the picture `renderSvg` draws of this pose with these options. The pose
 * is needed because a picture is fitted to what it shows. To pull a landmark in the plane of the picture, keep the
 * depth it has in `projectLandmarks`, and keep the pose whose picture the finger is on.
 */
export const unproject = ({ x, y, depth }: PicturePoint, pose: PoseSpec, options: RenderOptions = {}): Vec3 => {
  const { ctx: { skeleton, proj }, picture: { solved } } = sceneOf(pose, options);
  const [across, up] = proj.back([x, y]);
  const drawn = viewUnprojector(skeleton.camera)([across, up, depth]);
  // The picture of a body shows it laid on the floor. The answer is where the solver has it, as in `solvePose`.
  return carryAlong(drawn, skeleton.source, solved);
};
