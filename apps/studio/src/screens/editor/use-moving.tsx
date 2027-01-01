import { useState } from 'preact/hooks';
import type { PartId } from '../../engine/drag.js';

/** What the figure and the panel of Move share: the part of the body that both of them are about. */
export interface Moving {
  /** Undefined until somebody takes one. */
  readonly picked: PartId | undefined;
  readonly pick: (part: PartId) => void;
  readonly bothSides: boolean;
  readonly toggleBothSides: () => void;
  /** While a finger pulls. The picture holds its scale and its place then, and nothing else is worked out beside it. */
  readonly isPulling: boolean;
  readonly pullBegins: () => void;
  readonly pullEnds: () => void;
}

/** `onPick` hears of every part that is taken, in the figure or in the list. */
export const useMoving = (onPick: () => void): Moving => {
  const [picked, setPicked] = useState<PartId>();
  const [bothSides, setBothSides] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const pick = (part: PartId): void => {
    setPicked(part);
    onPick();
  };
  return {
    picked, pick, bothSides, toggleBothSides: () => setBothSides(!bothSides),
    isPulling, pullBegins: () => setIsPulling(true), pullEnds: () => setIsPulling(false),
  };
};
