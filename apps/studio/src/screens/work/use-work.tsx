import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { pageOf } from '../../router.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import type { StoredObject } from '../../store/record.js';
import { forgetCopy } from '../sheet/use-make-own.js';
import type { Desk, Work } from './leaving.js';
import { useAddress, type WorkRoute } from './use-address.js';

/** What a page needs of a session to follow it. */
interface Followed<State> {
  readonly state: State;
  readonly subscribe: (listener: () => void) => () => void;
}

interface FollowedWork extends Work {
  readonly session: Followed<{ readonly document: { readonly id: string; readonly name: string }; readonly stored?: StoredObject }>;
}

interface OpenedWork<Opened> {
  /** Undefined until the work is open. */
  readonly answer: Answer<Opened | undefined> | undefined;
  readonly retry: () => void;
  /** Whether this one is still open here. It is not any more from the moment when the address leads to another. */
  readonly holds: (work: Opened) => boolean;
}

/** What has this id, open for changes for as long as the screen is shown. */
const useWork = <Opened extends Work>(id: string, desk: Desk<Opened>): OpenedWork<Opened> => {
  const [answer, setAnswer] = useState<Answer<Opened | undefined>>();
  const [attempt, setAttempt] = useState(0);
  const work = useRef<Opened>();
  /** The ids that this work had in the address. Back leads to an earlier one. */
  const ids = useRef(new Set<string>());

  const leave = (): void => {
    if (work.current !== undefined) void desk.leave(work.current);
    work.current = undefined;
  };

  useEffect(() => {
    // Work that goes on in a copy has another id, and the address followed it.
    if (work.current !== undefined && (ids.current.has(id) || work.current.session.state.document.id === id)) {
      ids.current.add(id);
      return undefined;
    }
    leave();
    ids.current = new Set([id]);
    setAnswer(undefined);
    let isWanted = true;
    void answerFrom(() => desk.open(id)).then((opened) => {
      const value = 'value' in opened ? opened.value : undefined;
      if (!isWanted) return value && desk.leave(value);
      work.current = value;
      return setAnswer(opened);
    });
    return (): void => { isWanted = false; };
  }, [id, attempt]);
  useEffect(() => leave, []);

  return { answer, retry: () => setAttempt(attempt + 1), holds: (one) => work.current === one };
};

/** What the session says now, and at every change of it. Undefined as long as there is none. */
export const useSession = <State,>(session: Followed<State> | undefined): State | undefined => {
  const [state, setState] = useState<State>();
  useLayoutEffect(() => {
    const follow = (): void => setState(() => session?.state);
    follow();
    return session?.subscribe(follow);
  }, [session]);
  return state;
};

type Document = FollowedWork['session']['state']['document'];

/**
 * What a copy is has to be said until the first change, or until another page is opened. No clock ends it, because some read slowly.
 * A dialog is no other page, and the asana of a step is one, although the sheet stays open behind it.
 */
const useNewCopy = ({ page }: WorkRoute, document: Document | undefined): void => {
  const first = useRef(document);
  if (first.current?.id !== document?.id) first.current = document;
  const id = document?.id;
  const isOver = document !== first.current || page === 'sheet-asana';
  useLayoutEffect(() => {
    if (isOver) forgetCopy(id);
  }, [isOver, id]);
  useLayoutEffect(() => (): void => forgetCopy(id), [id]);
};

interface OpenPage<Opened extends FollowedWork> extends Pick<OpenedWork<Opened>, 'answer' | 'retry'> {
  /** Undefined until the work is open. */
  readonly open: { readonly work: Opened; readonly state: Opened['session']['state'] } | undefined;
  /** The name of the work, or of the page before it is open. */
  readonly title: string;
}

/** Everything about work that a page needs which changes it: it is opened, followed, named, and left when the page goes. */
export const useOpenWork = <Opened extends FollowedWork>(route: WorkRoute, desk: Desk<Opened>): OpenPage<Opened> => {
  const { answer, retry, holds } = useWork(route.id, desk);
  const work = answer && 'value' in answer ? answer.value : undefined;
  const state = useSession<Opened['session']['state']>(work?.session);
  const name = state?.document.name;
  useNewCopy(route, state?.document);
  useAddress(route, { name, storedAs: state?.stored?.id, isOpen: () => work !== undefined && holds(work) });
  return { answer, retry, open: work && state && { work, state }, title: name ?? pageOf(route).title };
};
