import { useState } from 'preact/hooks';
import { answerFrom } from '../../store/follow.js';
import type { StoreFault } from '../../store/faults.js';
import type { ObjectStore } from '../../store/objects.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject, UnreadableObject } from '../../store/record.js';
import type { WhenTaken } from '../../store/trash.js';
import type { Message } from '../../ui/message.js';
import { countWords, faultWords, kindWord, nameOf } from '../words.js';

type AnyObject = StoredObject | UnreadableObject;

/** What was deleted together, and comes back together. */
interface Restorable {
  readonly numbers: readonly number[];
  readonly objects: readonly AnyObject[];
}

export interface Changes {
  /** How the last change ended, with what can be done about it. */
  readonly message: Message | undefined;
  readonly dismiss: () => void;
  readonly remove: (objects: readonly AnyObject[]) => void;
  readonly restore: (deleted: Restorable) => void;
  /** Runs any other work on the store, and says it when that fails. */
  readonly run: (work: (store: ObjectStore) => Promise<unknown>) => void;
}

/** "Tree is", or "3 sheets are", or "2 things are" for a sheet and an asana. */
const theyAre = (objects: readonly AnyObject[]): string => {
  const [first, ...more] = objects;
  if (first !== undefined && more.length === 0) return `${nameOf(first)} is`;
  const kinds = new Set(objects.map(({ kind }) => kindWord(kind)));
  return `${countWords(objects.length, kinds.size === 1 ? [...kinds].join('') : 'thing')} are`;
};

/** Nobody has to fear for the sheets when only what kept them together goes. */
const goneWords = (objects: readonly AnyObject[]): string => {
  const rest = objects.some(({ kind }) => kind === 'collection') ? ` What was in ${objects.length === 1 ? 'it' : 'them'} stays in My work.` : '';
  return `${theyAre(objects)} in Recently deleted.${rest}`;
};

const done = (text: string, ...actions: Message['actions']): Message => ({ text, tone: 'done', actions });

const failed = (fault: StoreFault): Message => ({ text: faultWords(fault), tone: 'error', actions: [] });

/** The same object came back another way, such as a sheet that was received once more. */
const failedToRestore = (exchange: () => void) => (fault: StoreFault): Message => (fault.code !== 'taken' ? failed(fault) : {
  text: `My work has '${nameOf(fault.object)}' again, in another version. Exchange them? The one in My work then goes to Recently deleted.`,
  tone: 'decision', actions: [{ label: 'Exchange', run: exchange }],
});

const failedToRemove = (erase: () => void) => (fault: StoreFault): Message => (fault.code !== 'storage-full' ? failed(fault) : {
  text: 'This device has no room left to keep this for 30 days. Nothing was deleted.',
  tone: 'error', actions: [{ label: 'Delete for good', run: erase }],
});

/** The changes of a list of objects. Each ends with a message, and every one but the last resort can be taken back. */
export const useChanges = (): Changes => {
  const [message, setMessage] = useState<Message>();

  const attempt = async (work: (store: ObjectStore) => Promise<Message | undefined>, onFault = failed): Promise<void> => {
    const answer = await answerFrom(async () => work(await objectStore()));
    setMessage('fault' in answer ? onFault(answer.fault) : answer.value);
  };

  const bringBack = (deleted: Restorable, whenTaken: WhenTaken): Promise<void> => attempt(async (store) => {
    await store.restore(deleted.numbers, whenTaken);
    return done(`${theyAre(deleted.objects)} back in My work.`);
  }, failedToRestore(() => void bringBack(deleted, 'exchange')));

  const erase = (objects: readonly AnyObject[]): Promise<void> => attempt(async (store) => {
    await store.change(objects.map((was) => ({ do: 'erase', was })));
    return done(`${theyAre(objects)} gone for good.`);
  });

  const remove = (objects: readonly AnyObject[]): Promise<void> => attempt(async (store) => {
    const numbers = await store.change(objects.map((was) => ({ do: 'remove', was })));
    return done(goneWords(objects), { label: 'Undo', run: () => void bringBack({ numbers, objects }, 'refuse') });
  }, failedToRemove(() => void erase(objects)));

  return {
    message,
    dismiss: () => setMessage(undefined),
    remove: (objects) => void remove(objects),
    restore: (deleted) => void bringBack(deleted, 'refuse'),
    run: (work) => void attempt(async (store) => void await work(store)),
  };
};
