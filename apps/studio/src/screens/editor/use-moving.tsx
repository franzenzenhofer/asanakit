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

export const useMoving = (): Moving => {
  const [picked, pick] = useState<PartId>();
  const [bothSides, setBothSides] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  return {
    picked, pick, bothSides, toggleBothSides: () => setBothSides(!bothSides),
    isPulling, pullBegins: () => setIsPulling(true), pullEnds: () => setIsPulling(false),
  };
};
