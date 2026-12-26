import { signal, type ReadonlySignal } from '@preact/signals';
import { follow } from './follow.js';
import { onNews } from './news.js';
import { openObjectStore, type ObjectStore } from './objects.js';
import type { ObjectRef } from './record.js';

let opening: Promise<ObjectStore> | undefined;

/** The one store of this page. It is opened by the first question, and again by the next one when that failed. */
export const objectStore = (): Promise<ObjectStore> =>
  (opening ??= openObjectStore().catch((error: unknown) => {
    opening = undefined;
    throw error;
  }));

export type IsOwn = (object: ObjectRef) => boolean;

const named = ({ kind, id }: ObjectRef): string => `${kind} ${id}`;

/**
 * Tells whether an object is one of the teacher's, made or received, also one that cannot be read. It is undefined until
 * the store has answered, and when it cannot.
 */
export const watchOwn = (): ReadonlySignal<IsOwn | undefined> => {
  const isOwn = signal<IsOwn>();
  follow({
    load: async () => (await objectStore()).refs(),
    onNews,
    show: (answer) => {
      const own = 'value' in answer ? new Set(answer.value.map(named)) : undefined;
      isOwn.value = own && ((object): boolean => own.has(named(object)));
    },
  });
  return isOwn;
};
