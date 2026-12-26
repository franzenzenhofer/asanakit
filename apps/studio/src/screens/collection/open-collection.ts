import { signal } from '@preact/signals';
import { checkedCollection } from '../../engine/documents.js';
import { newCollection } from '../../remix/new-collection.js';
import { goTo } from '../../router.js';
import type { ObjectStore } from '../../store/objects.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';
import { openSession, type Session, type SessionState } from '../../store/session.js';
import { justMade } from '../sheet/use-make-own.js';
import { createDesk, type Work } from '../work/leaving.js';

/** A collection that somebody looks at. One of the teacher can be changed, and one that was received stays as it came. */
export interface OpenCollection extends Work {
  /** What it says now. */
  readonly session: Pick<Session<'collection'>, 'state' | 'subscribe'>;
  /** The same session, for changes. Missing for a received one. */
  readonly editing?: Session<'collection'>;
  /** As it was when it was opened. */
  readonly stored: StoredObject;
  /** Whether the collection it was made from can be opened on this device. */
  readonly hasParent: boolean;
}

/** The one that was made last. It still needs its name. */
export const justBegun = signal<string | undefined>(undefined);

export const makeCollection = async (store: ObjectStore): Promise<void> => {
  const { text, document } = newCollection();
  await store.change([{ do: 'add', text, origin: 'made-here' }]);
  justBegun.value = document.id;
  goTo({ page: 'collection', id: document.id });
};

/** Opens the copy of a collection that was just made. */
export const openOwnCollection = (id: string): void => {
  justMade.value = id;
  goTo({ page: 'collection', id });
};

/** Nothing changes it, so nobody has to follow it. */
const asItCame = (stored: StoredObject): Pick<OpenCollection, 'session' | 'close'> => {
  const state: SessionState<'collection'> = { document: checkedCollection(stored.text), stored, canUndo: false, canRedo: false, saving: 'saved' };
  return { session: { state, subscribe: () => () => undefined }, close: () => Promise.resolve(state) };
};

const forChanges = async (store: ObjectStore, stored: StoredObject): Promise<Pick<OpenCollection, 'session' | 'editing' | 'close'>> => {
  const session = await openSession(store, 'collection', stored);
  return { session, editing: session, close: () => session.close() };
};

const openCollection = async (id: string): Promise<OpenCollection | undefined> => {
  const store = await objectStore();
  const stored = await store.read('collection', id);
  if (stored === undefined) return undefined;
  const [parent] = checkedCollection(stored.text).derivedFrom ?? [];
  const hasParent = parent !== undefined && await store.read('collection', parent.id) !== undefined;
  return { stored, hasParent, ...(stored.origin === 'received' ? asItCame(stored) : await forChanges(store, stored)) };
};

export const collectionDesk = createDesk({ find: openCollection, pageFor: (id) => ({ page: 'collection', id }) });
