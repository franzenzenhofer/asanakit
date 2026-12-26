import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { additionTo, withoutAddition, type Addable } from '../../remix/sheet-addition.js';
import { goTo } from '../../router.js';
import { answerFrom } from '../../store/follow.js';
import type { ObjectStore } from '../../store/objects.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';
import { currentSettings } from '../../store/settings.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { useSteady } from '../../ui/use-steady.js';
import { addedWords } from '../builder/words.js';
import { faultWords } from '../words.js';
import { SheetPicker } from './sheet-picker.js';

interface AddToSheet {
  /** Asks for the sheet. It stays the same function, so a long list is not drawn again because of it. */
  readonly ask: (wanted: Addable) => void;
  /** The dialog, and the message with Undo, which stays in view at the end of the screen. Put it last on the page. */
  readonly part: JSX.Element;
}

interface Additions {
  /** How the last one ended. */
  readonly message: Message | undefined;
  readonly dismiss: () => void;
  /** Without a sheet it makes a new one. */
  readonly add: (addable: Addable, sheet: StoredObject | undefined) => Promise<void>;
}

const useAdditions = (): Additions => {
  const [message, setMessage] = useState<Message>();

  const attempt = async (work: (store: ObjectStore) => Promise<Message>): Promise<void> => {
    const answer = await answerFrom(async () => work(await objectStore()));
    setMessage('fault' in answer ? { text: faultWords(answer.fault), tone: 'error', actions: [] } : answer.value);
  };

  const takeBack = (was: StoredObject | undefined, now: StoredObject, name: string): Promise<void> => attempt(async (store) => {
    await store.change([withoutAddition(was, now)]);
    return { text: was === undefined ? `'${now.name}' is gone again.` : `${name} is not in '${now.name}' any more.`, tone: 'done', actions: [] };
  });

  const add = (addable: Addable, sheet: StoredObject | undefined): Promise<void> => attempt(async (store) => {
    const { name } = addable.asana.pose;
    const [now] = await store.change([await additionTo(sheet, addable, await currentSettings())]);
    return {
      text: addedWords(name, now.name), tone: 'done',
      actions: [{ label: 'Undo', run: () => void takeBack(sheet, now, name) }, { label: 'Open', run: () => goTo({ page: 'sheet-builder', id: now.id }) }],
    };
  });

  return { message, dismiss: () => setMessage(undefined), add };
};

/** "Add to sheet", for every screen that shows an asana. */
export const useAddToSheet = (): AddToSheet => {
  const [wanted, setWanted] = useState<Addable>();
  const { message, dismiss, add } = useAdditions();

  const pick = (addable: Addable) => (sheet: StoredObject | undefined): void => {
    setWanted(undefined);
    void add(addable, sheet);
  };

  return {
    ask: useSteady(setWanted),
    part: (
      <div class="added-place">
        <MessagePlace message={message} onDismiss={dismiss} />
        {wanted !== undefined && <SheetPicker name={wanted.asana.pose.name} onPick={pick(wanted)} onClose={() => setWanted(undefined)} />}
      </div>
    ),
  };
};
