import { useState } from 'preact/hooks';
import type { Source } from '../../engine/work.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';
import type { Message } from '../../ui/message.js';
import { faultWords } from '../words.js';
import type { Compared } from './load-origin.js';
import { goneBackWords } from './words.js';

export interface GoBack {
  readonly goBack: (own: StoredObject, compared: Compared) => void;
  readonly isBusy: boolean;
  /** How the last step ended. */
  readonly message: Message | undefined;
}

/** One step of the store: the state before it becomes an earlier version. */
const replace = async (was: StoredObject, { text, base, bases }: Source): Promise<StoredObject> => {
  const store = await objectStore();
  const [stored] = await store.change([{
    do: 'replace', was, origin: was.origin, text, ...(base === undefined ? {} : { base }), ...(bases === undefined ? {} : { bases }),
  }]);
  return stored;
};

/** "Go back to the original", and Undo. */
export const useGoBack = (): GoBack => {
  const [isBusy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>();

  const put = async (was: StoredObject, source: Source, after: (stored: StoredObject) => Message | undefined): Promise<void> => {
    setBusy(true);
    const answer = await answerFrom(() => replace(was, source));
    setBusy(false);
    setMessage('fault' in answer ? { text: faultWords(answer.fault), tone: 'error', actions: [] } : after(answer.value));
  };

  const goBack = (own: StoredObject, { original, back }: Compared): void => void put(own, back, (stored) => ({
    text: goneBackWords({ name: own.name, original }), tone: 'done',
    actions: [{ label: 'Undo', run: () => void put(stored, own, () => undefined) }],
  }));

  return { goBack, isBusy, message };
};
