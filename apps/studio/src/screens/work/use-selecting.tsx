import { useCallback, useEffect, useState } from 'preact/hooks';

interface Selecting {
  readonly isSelecting: boolean;
  readonly select: () => void;
  readonly leave: () => void;
}

/** Whether some of `count` things are to be ticked. It ends by itself when there is none left. */
export const useSelecting = (count: number): Selecting => {
  const [isSelecting, setSelecting] = useState(false);
  useEffect(() => { if (count === 0) setSelecting(false); }, [count]);
  return { isSelecting, select: () => setSelecting(true), leave: useCallback(() => setSelecting(false), []) };
};
