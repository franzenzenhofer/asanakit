import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { pageOf } from '../../router.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import type { StoredObject } from '../../store/record.js';
import { keyOf, type Desk, type Work } from './leaving.js';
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
export const useWork = <Opened extends Work>(id: string, desk: Desk<Opened>): OpenedWork<Opened> => {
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
    if (work.current !== undefined && (ids.current.has(id) || keyOf(work.current) === id)) {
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

interface OpenPage<Opened extends FollowedWork> extends Pick<OpenedWork<Opened>, 'answer' | 'retry'> {
  /** Undefined until the work is open. */
  readonly open: { readonly work: Opened; readonly state: Opened['session']['state'] } | undefined;
  /** The name of the work, or of the page before it is open. */
  readonly title: string;
}

/** Everything about work that a page needs which changes it: it is opened, followed, named, and left when the page goes. `nameOf` is for work that is shown under another name than its own. */
export const useOpenWork = <Opened extends FollowedWork>(
  route: WorkRoute, desk: Desk<Opened>, nameOf: (work: Opened) => string = ({ session }) => session.state.document.name,
): OpenPage<Opened> => {
  const { answer, retry, holds } = useWork(route.id, desk);
  const work = answer && 'value' in answer ? answer.value : undefined;
  const state = useSession<Opened['session']['state']>(work?.session);
  const name = work && state && nameOf(work);
  useAddress(route, { name, storedAs: state?.stored?.id, isOpen: () => work !== undefined && holds(work) });
  return { answer, retry, open: work && state && { work, state }, title: name ?? pageOf(route).title };
};
