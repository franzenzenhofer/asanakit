import { useEffect, useRef, useState } from 'preact/hooks';
import { openParts, type OpenedParts } from '../../engine/insert-parts.js';
import type { Source } from '../../engine/work.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import { findSheet } from '../sheet/load-sheet.js';

export interface FoundParts {
  /** Undefined until the sheet is read. Its value is undefined when this device has no such sheet any more. */
  readonly answer: Answer<OpenedParts | undefined> | undefined;
  /** Tries again to get what could not be had: the sheet, or drawings of its asanas. */
  readonly retry: () => void;
}

/** The sheet that something is taken from. It is found once: what somebody has ticked must stay what it is, whatever another tab does to the sheet. */
export const useParts = (id: string): FoundParts => {
  const [answer, setAnswer] = useState<FoundParts['answer']>();
  const [attempt, setAttempt] = useState(0);
  const found = useRef<Source>();
  useEffect(() => {
    let isShown = true;
    const load = async (): Promise<OpenedParts | undefined> => {
      found.current ??= (await findSheet(id))?.source;
      return found.current && openParts(found.current);
    };
    void answerFrom(load).then((loaded) => { if (isShown) setAnswer(loaded); });
    return (): void => { isShown = false; };
  }, [id, attempt]);
  return { answer, retry: () => setAttempt(attempt + 1) };
};
