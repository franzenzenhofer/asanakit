import { type PoseSpec, type Skeleton, solvePose } from '@franzenzenhofer/asanakit-engine';
import type { settlePose } from '@franzenzenhofer/asanakit-physics';

export interface SettleOption {
  /** The `--settle` flag; absent when it was not given. */
  readonly settle?: boolean;
}

/** Without the physics package the command ends here: an unsettled figure is not what was asked for. */
const loadSettlePose = async (): Promise<typeof settlePose> => {
  try {
    return (await import('@franzenzenhofer/asanakit-physics')).settlePose;
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code !== 'ERR_MODULE_NOT_FOUND') throw cause;
    throw new Error(
      'Settling a figure needs the package @franzenzenhofer/asanakit-physics, which is not installed. ' +
        'Install it with: npm install @franzenzenhofer/asanakit-physics',
      { cause },
    );
  }
};

/**
 * The skeleton a command draws or exports. This is the one place that decides
 * whether a figure is settled: the flag or the pose itself can ask for it.
 * The physics engine loads only then, so every other command starts fast.
 */
export const skeletonFor = async (pose: PoseSpec, options: SettleOption): Promise<Skeleton> => {
  if (options.settle !== true && pose.physics !== 'settle') return solvePose(pose);
  const settle = await loadSettlePose();
  return settle(pose);
};
