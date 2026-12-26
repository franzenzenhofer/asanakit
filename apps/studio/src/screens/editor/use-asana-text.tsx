import { useEffect, useMemo, useState } from 'preact/hooks';
import { asanaText, readAsanaText, type TextProblem } from '../../engine/asana-text.js';
import { addOpenWork } from '../../store/open-work.js';
import type { EditedAsana } from './panel.js';
import { useGesture } from './use-gesture.js';

type Session = EditedAsana['session'];

interface Draft {
  readonly text: string;
  /** The text of the asana when this was typed. */
  readonly beside: string;
}

/** Texts that are no asana yet, by the address of the work. They last as long as the page is loaded, and nothing else has them. */
const unfinished = new Map<string, Draft>();

/** Under which address the text of an open asana is kept. */
const places = new WeakMap<Session, string>();

/** The address of the work now. When it goes on in a copy it has another one, and the text goes along. */
const placeOf = (session: Session): string => {
  const { address } = session;
  const before = places.get(session) ?? address;
  const draft = unfinished.get(before);
  if (draft !== undefined && before !== address) {
    unfinished.delete(before);
    unfinished.set(address, draft);
  }
  places.set(session, address);
  return address;
};

/** While this asana is open, neither a new version nor a closed window takes such a text away without a question. */
const watch = (session: Session): void => {
  if (places.has(session)) return;
  placeOf(session);
  const isUnfinished = (): boolean => unfinished.has(placeOf(session));
  addOpenWork(() => Promise.resolve({ saving: isUnfinished() ? 'failed' : 'saved' }), session.closed);
  window.addEventListener('beforeunload', (event) => { if (isUnfinished()) event.preventDefault(); }, { signal: session.closed });
  session.closed.addEventListener('abort', session.subscribe(() => void placeOf(session)));
};

/** Keeps the text while it is no asana, and forgets it as soon as it is one. */
const keep = (session: Session, draft: Draft | undefined): void => {
  const place = placeOf(session);
  if (draft === undefined) unfinished.delete(place);
  else unfinished.set(place, draft);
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
  const [draft, setDraft] = useState(() => unfinished.get(session.address));
  const { change, end } = useGesture(session);
  const problems = useMemo(() => {
    const reading = draft && readAsanaText(draft.text, document.id);
    return reading && 'problems' in reading ? reading.problems : NO_PROBLEMS;
  }, [draft, document.id]);

  useEffect(() => watch(session), []);

  const type = (text: string): void => {
    const reading = readAsanaText(text, session.state.document.id);
    if ('asana' in reading) change(() => reading.asana);
    const next = { text, beside: asanaText(session.state.document) };
    keep(session, 'asana' in reading ? undefined : next);
    setDraft(next);
  };
  const drop = (): void => {
    keep(session, undefined);
    setDraft(undefined);
  };
  const leave = (): void => {
    end();
    if (problems.length === 0) drop();
  };
  return { text: draft?.text ?? written, problems, isBehind: problems.length > 0 && draft?.beside !== written, type, leave, drop };
};
