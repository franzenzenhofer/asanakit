import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { answerFrom, type Answer } from '../../store/follow.js';
import type { Session, SessionState } from '../../store/session.js';
import { leaveSheet, openSheet } from './open-sheet.js';
import type { Workbench } from './workbench.js';

interface OpenedBench {
  /** Undefined until the sheet is open. */
  readonly answer: Answer<Workbench | undefined> | undefined;
  readonly retry: () => void;
  /** Whether this one is still the open sheet. It is not any more from the moment when the address leads to another. */
  readonly holds: (bench: Workbench) => boolean;
}

/** The sheet with this id, open for changes for as long as the screen is shown. */
export const useWorkbench = (id: string): OpenedBench => {
  const [answer, setAnswer] = useState<Answer<Workbench | undefined>>();
  const [attempt, setAttempt] = useState(0);
  const bench = useRef<Workbench>();
  /** The ids that this sheet had in the address. Back leads to an earlier one. */
  const ids = useRef(new Set<string>());

  const leave = (): void => {
    if (bench.current !== undefined) void leaveSheet(bench.current);
    bench.current = undefined;
  };

  useEffect(() => {
    // Work that goes on in a copy has another id, and the address followed it.
    if (bench.current !== undefined && (ids.current.has(id) || bench.current.session.state.document.id === id)) {
      ids.current.add(id);
      return undefined;
    }
    leave();
    ids.current = new Set([id]);
    setAnswer(undefined);
    let isWanted = true;
    void answerFrom(() => openSheet(id)).then((opened) => {
      const value = 'value' in opened ? opened.value : undefined;
      if (!isWanted) return value && leaveSheet(value);
      bench.current = value;
      return setAnswer(opened);
    });
    return (): void => { isWanted = false; };
  }, [id, attempt]);
  useEffect(() => leave, []);

  return { answer, retry: () => setAttempt(attempt + 1), holds: (one) => bench.current === one };
};

/** What the session says now, and at every change of it. Undefined as long as there is none. */
export const useSession = (session: Session<'sheet'> | undefined): SessionState<'sheet'> | undefined => {
  const [state, setState] = useState<SessionState<'sheet'>>();
  useLayoutEffect(() => {
    const follow = (): void => setState(session?.state);
    follow();
    return session?.subscribe(follow);
  }, [session]);
  return state;
};
