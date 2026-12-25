import type { PoseSpec } from '@asanakit/format/index.js';
import { solvePose } from '@asanakit/solve.js';
import { exportGlb } from '@franzenzenhofer/asanakit-three';

/** Solve and export the pose as binary GLB - lives in the lazy three.js chunk. */
export const poseToGlb = async (spec: PoseSpec): Promise<Blob> => {
  const bytes = await exportGlb(solvePose(spec), {
    engaged: [...spec.muscles.engaged],
    stretched: [...spec.muscles.stretched],
    props: [...spec.props],
  });
  return new Blob([bytes], { type: 'model/gltf-binary' });
};
