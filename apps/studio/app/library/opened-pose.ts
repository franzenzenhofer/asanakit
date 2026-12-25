import { parsePose, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import type { SavedPose } from '../state/collection.js';
import { library } from '../state/library.js';

/** The address of a pose page. It says itself where the pose is from, so no order of sources is needed. */
export interface PosePage {
  readonly page: 'pose' | 'my-pose';
  readonly id: string;
}

export interface OpenedPose {
  readonly spec: PoseSpec;
  readonly yaml: string;
  readonly saved?: SavedPose;
}

const ownPose = (id: string, ownPoses: readonly SavedPose[]): OpenedPose | null => {
  const saved = ownPoses.find((p) => p.id === id);
  if (saved === undefined) return null;
  try {
    return { spec: parsePose(saved.yaml, saved.id), yaml: saved.yaml, saved };
  } catch {
    return null;
  }
};

/**
 * The released app could save an own pose under a library id. `my-pose` opens
 * that one; `pose` prefers the library but still answers older links to own poses.
 */
export const openedPose = ({ page, id }: PosePage, ownPoses: readonly SavedPose[]): OpenedPose | null => {
  const bundled = page === 'pose' ? library().byId.get(id) : undefined;
  return bundled === undefined ? ownPose(id, ownPoses) : { spec: bundled.pose, yaml: bundled.yaml };
};
