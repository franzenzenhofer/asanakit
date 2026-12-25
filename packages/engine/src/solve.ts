import { DEFAULT_RIG } from './core/rig.js';
import { solveSkeleton } from './core/skeleton.js';
import type { Rig, Skeleton } from './core/types.js';
import { resolveFigure, type PoseSpec } from './format/index.js';

/** Solve a pose to its world-space skeleton, exactly as authored. */
export const solvePose = (pose: PoseSpec, rig: Rig = DEFAULT_RIG): Skeleton =>
  solveSkeleton(resolveFigure(pose.figure), rig);
