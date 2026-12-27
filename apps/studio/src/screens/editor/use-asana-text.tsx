import { useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { asanaText, readAsanaText, withOtherId, type TextProblem } from '../../engine/asana-text.js';
import { dropUnfinished, keepUnfinished, moveUnfinished, someUnfinished, unfinishedAt, type UnfinishedText, type WorkAddress } from '../../store/unfinished.js';
import type { EditedAsana } from './panel.js';
import { useGesture } from './use-gesture.js';

type Session = EditedAsana['session'];

/** Under which address the text of an open asana is kept. */
const places = new WeakMap<Session, WorkAddress>();

/**
 * The address of the work now. When it goes on in a copy it has another one, and the text goes along. From the first call on this
 * follows the work until it ends, whoever calls first: a text can be typed before the page has come to rest.
 */
const placeOf = (session: Session): WorkAddress => {
  const { address } = session;
  const before = places.get(session);
  places.set(session, address);
  if (before === undefined) session.closed.addEventListener('abort', session.subscribe(() => void placeOf(session)));
  else moveUnfinished(before, address);
  return address;
};

// Also when the editor was left, because the text is still nowhere else. `Update` asks the same before it reloads.
window.addEventListener('beforeunload', (event) => { if (someUnfinished() !== undefined) event.preventDefault(); });

/** What was typed here before. The asana can have another id since then, and that is no mistake of whoever typed it. */
const draftOf = (session: Session): UnfinishedText | undefined => {
  const draft = unfinishedAt(session.address);
  const { id } = session.state.document;
  return draft && { ...draft, id, text: withOtherId(draft.text, draft.id, id), beside: withOtherId(draft.beside, draft.id, id) };
};

interface AsanaText {
  readonly text: string;
  readonly problems: readonly TextProblem[];
  /** The asana was changed in another way after this was typed. */
  readonly isBehind: boolean;
  readonly type: (text: string) => void;
  readonly leave: () => void;
  /** Gives the text up for the one of the asana. */
  readonly drop: () => void;
}

const NO_PROBLEMS: readonly TextProblem[] = [];

/**
 * The asana as a text. As soon as what is typed is an asana the figure is that one; until then the figure stays. What is typed
 * until the field is left is one step for undo.
 */
export const useAsanaText = ({ session, state: { document } }: EditedAsana): AsanaText => {
  const written = useMemo(() => asanaText(document), [document]);
  const [draft, setDraft] = useState(() => draftOf(session));
  const { change, end } = useGesture(session);
  const problems = useMemo(() => {
    const reading = draft && readAsanaText(draft.text, document.id);
    return reading && 'problems' in reading ? reading.problems : NO_PROBLEMS;
  }, [draft, document.id]);

  // At once, because a text from an earlier visit has to go along from the start.
  useLayoutEffect(() => void placeOf(session), []);

  const type = (text: string): void => {
    const reading = readAsanaText(text, session.state.document.id);
    if ('asana' in reading) change(() => reading.asana);
    const { document: now } = session.state;
    const next = { text, beside: asanaText(now), id: now.id, name: now.name };
    // As soon as it is an asana, the session has it.
    if ('asana' in reading) dropUnfinished(placeOf(session));
    else keepUnfinished(placeOf(session), next);
    setDraft(next);
  };
  const drop = (): void => {
    dropUnfinished(placeOf(session));
    setDraft(undefined);
  };
  const leave = (): void => {
    end();
    if (problems.length === 0) drop();
  };
  return { text: draft?.text ?? written, problems, isBehind: problems.length > 0 && draft?.beside !== written, type, leave, drop };
};
