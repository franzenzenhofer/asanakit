import { useEffect, useRef, useState } from 'preact/hooks';
import type { DocumentKind } from '../../engine/documents.js';
import type { WorkingDocuments } from '../../engine/work.js';
import type { Session } from '../../store/session.js';

interface Typing {
  /** Undefined while nobody types. */
  readonly typed: string | undefined;
  readonly type: (text: string) => void;
  readonly finish: () => void;
}

/** Gives the asana, the sheet or the collection with this text in it. `start` is the one from before the first letter. */
type Write<Work> = (work: Work, text: string, start: Work) => Work;

/** What is typed until the field is left is one step for undo. */
export const useTyping = <Kind extends DocumentKind>(session: Session<Kind>, write: Write<WorkingDocuments[Kind]>): Typing => {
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
      session.change((work, start) => write(work, text, start));
    },
    finish: (): void => {
      end();
      setTyped(undefined);
    },
  };
};
