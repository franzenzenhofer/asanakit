import { useCallback, useRef } from 'preact/hooks';

/** A command that stays the same function while what it does follows each drawing, so that nothing is drawn again only because of it. */
export const useSteady = <Given extends readonly unknown[]>(command: (...given: Given) => void): ((...given: Given) => void) => {
  const latest = useRef(command);
  latest.current = command;
  return useCallback((...given: Given): void => latest.current(...given), []);
};
