import { signal } from '@preact/signals';
import type { Collection } from '../../engine/collection-edits.js';
import { checkedCollection } from '../../engine/documents.js';
import { newCollection } from '../../remix/new-collection.js';
import { goTo } from '../../router.js';
import type { ObjectStore } from '../../store/objects.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';
import { openSession, type Session, type SessionState } from '../../store/session.js';
import { createDesk, workStored } from '../work/leaving.js';

/** A collection that somebody looks at. */
export interface ShownCollection {
  readonly stored: StoredObject;
  readonly document: Collection;
  /** Whether the collection it was made from can be opened on this device. */
  readonly hasParent: boolean;
}

/** A collection that somebody changes. */
export interface OpenCollection extends Pick<ShownCollection, 'hasParent'> {
  readonly session: Session<'collection'>;
  readonly close: () => Promise<SessionState<'collection'>>;
}

/** The one that was made last. It still needs its name. */
export const justBegun = signal<string | undefined>(undefined);

export const makeCollection = async (store: ObjectStore): Promise<void> => {
  const { text, document } = newCollection();
  await store.change([{ do: 'add', text, origin: 'made-here' }]);
  justBegun.value = document.id;
  goTo({ page: 'collection-edit', id: document.id });
};

const hasParentOf = async (store: ObjectStore, { derivedFrom: [parent] = [] }: Collection): Promise<boolean> =>
  parent !== undefined && await store.read('collection', parent.id) !== undefined;

/** Undefined when this device has none with this id. */
export const collectionLoader = (id: string) => async (): Promise<ShownCollection | undefined> => {
  await workStored();
  const store = await objectStore();
  const stored = await store.read('collection', id);
  if (stored === undefined) return undefined;
  const document = checkedCollection(stored.text);
  return { stored, document, hasParent: await hasParentOf(store, document) };
};

/** Of a received collection the session makes a copy with the first change. */
const openCollection = async (id: string): Promise<OpenCollection | undefined> => {
  const store = await objectStore();
  const stored = await store.read('collection', id);
  if (stored === undefined) return undefined;
  const session = await openSession(store, 'collection', stored);
  return { session, hasParent: await hasParentOf(store, session.state.document), close: () => session.close() };
};

export const collectionDesk = createDesk({ find: openCollection, pageFor: (id) => ({ page: 'collection-edit', id }) });
