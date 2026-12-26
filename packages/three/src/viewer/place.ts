/** Between a point of the room and its place in the picture, for a caller that lays something of its own over the figure. */
import { type PerspectiveCamera, Vector3 } from 'three';
import type { PicturePoint, Vec3 } from '@franzenzenhofer/asanakit-engine';

/** The picture and the camera that takes it. */
export interface SeenIn {
  readonly size: { readonly width: number; readonly height: number };
  readonly camera: PerspectiveCamera;
}

/** Where a point is seen, in pixels from the top left corner, and how near it is to the camera: 0 is at the camera, less is farther. */
export const placeInView = (point: Vec3, { size: { width, height }, camera }: SeenIn): PicturePoint => {
  const seen = new Vector3(...point).applyMatrix4(camera.matrixWorldInverse);
  const depth = seen.z;
  const { x, y } = seen.applyMatrix4(camera.projectionMatrix);
  return { x: ((x + 1) / 2) * width, y: ((1 - y) / 2) * height, depth };
};

/** The point that is seen there. */
export const pointInView = ({ x, y, depth }: PicturePoint, { size: { width, height }, camera }: SeenIn): Vec3 => {
  const seen = new Vector3((x / width) * 2 - 1, 1 - (y / height) * 2, 0).applyMatrix4(camera.projectionMatrixInverse);
  const point = seen.multiplyScalar(depth / seen.z).applyMatrix4(camera.matrixWorld);
  return [point.x, point.y, point.z];
};
