import type { Skeleton } from '../core/types.js';
import type { PoseSpec } from '../model/index.js';
import { solvePose } from '../solve.js';

export interface SettleOption {
  /** The `--settle` flag; absent when it was not given. */
  readonly settle?: boolean;
}

/**
 * The skeleton a command draws or exports. This is the one place that decides
 * whether a figure is settled: the flag or the pose itself can ask for it.
 * The physics engine loads only then, so every other command starts fast.
 */
export const skeletonFor = async (pose: PoseSpec, options: SettleOption): Promise<Skeleton> => {
  if (options.settle !== true && pose.physics !== 'settle') return solvePose(pose);
  const { settlePose } = await import('../physics/index.js');
  return settlePose(pose);
};
