import { useState } from 'preact/hooks';
import type { Source } from '../../engine/work.js';
import type { Change } from '../../store/change.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import type { Origin, StoredObject } from '../../store/record.js';
import type { Message } from '../../ui/message.js';
import { faultWords } from '../words.js';

type OneChange = Extract<Change, { readonly do: 'replace' | 'amend' | 'decline' }>;

/** One step of the store, and what is said about it. */
export interface Step {
  readonly change: OneChange;
  /** What takes it back. */
  readonly undo: (stored: StoredObject) => OneChange;
  readonly words: string;
}

export interface Steps {
  readonly take: (step: Step | Promise<Step>) => void;
  readonly isBusy: boolean;
  /** How the last step ended. */
  readonly message: Message | undefined;
}

type Former = Source & { readonly origin: Origin };

const saying = ({ text, base, bases, origin }: Former): Former =>
  ({ text, origin, ...(base === undefined ? {} : { base }), ...(bases === undefined ? {} : { bases }) });

/** The object says something else from now on, and what it was becomes an earlier version. Undo leaves no version of what was there for a moment. */
export const replacing = (was: StoredObject, next: Former, words: string): Step =>
  ({ change: { do: 'replace', was, ...saying(next) }, undo: (stored) => ({ do: 'amend', was: stored, ...saying(was) }), words });

/** Steps that can each be undone, one at a time. */
export const useSteps = (): Steps => {
  const [isBusy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>();

  const put = async (change: OneChange | Promise<OneChange>, after: (stored: StoredObject) => Message | undefined): Promise<void> => {
    setBusy(true);
    const answer = await answerFrom(async () => (await (await objectStore()).change([await change]))[0]);
    setBusy(false);
    setMessage('fault' in answer ? { text: faultWords(answer.fault), tone: 'error', actions: [] } : after(answer.value));
  };

  const take = async (step: Step | Promise<Step>): Promise<void> => {
    const { change, undo, words } = await step;
    await put(change, (stored) => ({ text: words, tone: 'done', actions: [{ label: 'Undo', run: (): void => void put(undo(stored), () => undefined) }] }));
  };

  return { take: (step) => void take(step), isBusy, message };
};
