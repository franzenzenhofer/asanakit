/** A solved figure as numbers, in the shape that `keypoints` and `landmarks --json` print. */
import {
  type KeypointFormat, type KeypointOptions, type PoseSpec, type Skeleton, toKeypoints,
} from '@franzenzenhofer/asanakit-engine';

export const keypointsOf = (
  { id, name }: PoseSpec,
  skeleton: Skeleton,
  { format, ...options }: KeypointOptions & { readonly format: KeypointFormat },
): object => ({ pose: id, name, ...toKeypoints(skeleton, format, options) });

export const landmarksOf = ({ id }: PoseSpec, { height, bounds, landmarks, bones }: Skeleton): object => ({
  pose: id,
  height,
  bounds,
  landmarks,
  bones: Object.fromEntries(
    Object.entries(bones).map(([bone, { start, end, orientation, length }]) => [bone, { start, end, orientation, length }]),
  ),
});
