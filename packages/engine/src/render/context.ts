import type { PoseSpec } from '../format/index.js';
import type { Bounds } from '../core/types.js';
import type { Upright } from './annotation-marks.js';
import type { ViewSkeleton } from './camera.js';
import type { Projection } from './project.js';
import type { Style } from './styles.js';

/** Which muscles of a pose work and which are stretched. */
export type MuscleWork = PoseSpec['muscles'];

/**
 * Everything a draw function needs to put a shape on the canvas. Passing one
 * context beats threading four arguments through every layer, and it keeps the
 * layers honest: they read the projected scene, they never reach back into the
 * pose or the 3D solve.
 */
export interface RenderContext {
  readonly skeleton: ViewSkeleton;
  readonly proj: Projection;
  readonly style: Style;
  /** Of the picture. */
  readonly width: number;
  readonly work: MuscleWork;
  /** Everything that must be visible. */
  readonly content: Bounds;
  /** The height the picture has for its figure, between the words above and below it. */
  readonly upright: Upright;
}
