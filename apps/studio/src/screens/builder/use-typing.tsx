import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../store/session.js';
import type { Sheet } from './workbench.js';

interface Typing {
  /** Undefined while nobody types. */
  readonly typed: string | undefined;
  readonly type: (text: string) => void;
  readonly finish: () => void;
}

/** Gives the sheet with this text in it. `start` is the one from before the first letter. */
type Write = (sheet: Sheet, text: string, start: Sheet) => Sheet;

/** What is typed until the field is left is one step for undo. */
export const useTyping = (session: Session<'sheet'>, write: Write): Typing => {
  const [typed, setTyped] = useState<string>();
  const isTyping = useRef(false);

  const end = (): void => {
    if (isTyping.current) session.endGesture();
    isTyping.current = false;
  };
  // A browser does not always say that a field which is taken off the page was left.
  useEffect(() => end, []);

  return {
    typed,
    type: (text: string): void => {
      if (!isTyping.current) session.beginGesture();
      isTyping.current = true;
      setTyped(text);
      session.change((sheet, start) => write(sheet, text, start));
    },
    finish: (): void => {
      end();
      setTyped(undefined);
    },
  };
};
