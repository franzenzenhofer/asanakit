/** What a finger on the figure does: it picks a part, and pulls it. */
import type { Skeleton } from '@franzenzenhofer/asanakit-engine';
import { createGrip, type Grip, type Pull } from './grip.js';
import { pickAt, type PickTarget, type ScreenPoint, type View } from './pick.js';

export interface FingerOptions {
  /** A finger went down on a part of the figure, or beside it (null). */
  readonly onPick?: (target: PickTarget | null) => void;
  /** The finger pulls the part it went down on. With this, a finger on the figure does not turn the camera. */
  readonly onDrag?: (pull: Pull) => void;
  /** The finger let go after a pull. */
  readonly onDragEnd?: () => void;
}

export interface Finger {
  /** The finger goes down. Says whether it now holds a part of the figure. */
  readonly press: (point: ScreenPoint, view: View, skeleton: Skeleton) => boolean;
  readonly move: (point: ScreenPoint, view: View) => void;
  readonly letGo: () => void;
}

export const createFinger = ({ onPick, onDrag, onDragEnd }: FingerOptions): Finger => {
  let grip: Grip | null = null;
  return {
    press: (point, view, skeleton): boolean => {
      const target = pickAt(point, view);
      if (target !== null && onDrag !== undefined) grip = createGrip(target, skeleton.bones[target.bone], point);
      onPick?.(target);
      return grip !== null;
    },
    move: (point, view): void => {
      const pull = grip?.pullTo(point, view) ?? null;
      if (pull !== null) onDrag?.(pull);
    },
    letGo: (): void => {
      const pulled = grip?.pulled() === true;
      grip = null;
      if (pulled) onDragEnd?.();
    },
  };
};
