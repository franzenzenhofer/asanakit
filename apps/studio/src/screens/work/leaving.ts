import type { DocumentKind } from '../../engine/documents.js';
import { goTo, type KnownRoute } from '../../router.js';
import type { SessionState } from '../../store/session.js';

type Closed = Pick<SessionState<DocumentKind>, 'saving' | 'document'>;

/** An asana, a sheet or a collection that is being changed. */
export interface Work {
  /** What its screen finds it by, where that is not the id of what is changed: a draft belongs to what it was made from. */
  readonly key?: string;
  readonly session: { readonly state: { readonly document: { readonly id: string } } };
  /** All of it into the store, as the end of the work. */
  readonly close: () => Promise<Closed>;
}

/** By what its screen finds it now. Work that goes on in a copy gets another id. */
export const keyOf = ({ key, session }: Work): string => key ?? session.state.document.id;

/** How a screen opens what it changes, and how it leaves it. */
export interface Desk<Opened> {
  /** Undefined when this device has nothing with this id. */
  readonly open: (id: string) => Promise<Opened | undefined>;
  /** Stores the last changes. When that fails they are nowhere but here, so the work comes back to the screen and says why. */
  readonly leave: (work: Opened) => Promise<void>;
}

interface Ways<Opened> {
  readonly find: (id: string) => Promise<Opened | undefined>;
  /** The page on which something with this id is changed. */
  readonly pageFor: (id: string) => KnownRoute;
}

const closings = new Set<Promise<Closed>>();

/** Resolves when no work of a screen that was left is on its way into the store. Whoever reads before that gets an older state. */
export const workStored = async (): Promise<void> => { await Promise.all(closings); };

/** Call it once for each screen: it knows what was left and is not in the store yet. */
export const createDesk = <Opened extends Work>({ find, pageFor }: Ways<Opened>): Desk<Opened> => {
  const left = new Map<string, { readonly work: Opened; readonly closing: Promise<Closed> }>();

  /** Who comes back at once must not read the store before the work from a moment ago is in it. */
  const takeBack = async (id: string): Promise<Opened | undefined> => {
    const known = left.get(id);
    if (known === undefined || (await known.closing).saving !== 'failed') return undefined;
    left.delete(id);
    return known.work;
  };

  const leave = async (work: Opened): Promise<void> => {
    const id = keyOf(work);
    const entry = { work, closing: work.close() };
    left.set(id, entry);
    closings.add(entry.closing);
    const { saving } = await entry.closing;
    closings.delete(entry.closing);
    if (left.get(id) === entry) left.delete(id);
    if (saving !== 'failed') return;
    // By the id it has now: work that could not go to its old place is an object of its own.
    left.set(keyOf(work), entry);
    goTo(pageFor(keyOf(work)));
  };

  return { open: async (id) => await takeBack(id) ?? find(id), leave };
};
