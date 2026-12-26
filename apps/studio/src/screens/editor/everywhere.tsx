import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { backTo } from '../../remix/pins.js';
import type { Change } from '../../store/change.js';
import { answerFrom, type Answer } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import type { StoredObject } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import { Dialog } from '../../ui/dialog.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { RadioList } from '../../ui/radio-list.js';
import { faultWords } from '../words.js';
import { askTitle, askWords, goWords, spreadChoices, spreadWords, takenBackWords, usedWords, type SpreadChoice } from './everywhere-words.js';
import type { AsanaWork } from './open-work.js';
import { countSheets, spreadingOf, type Spread } from './spread.js';

/** Says all the time while an asana is changed that the sheets with it are not. */
export const UsedIn = ({ work }: { readonly work: AsanaWork }): JSX.Element | null => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let isWanted = true;
    void answerFrom(() => countSheets(work)).then((answer) => { if (isWanted && 'value' in answer) setCount(answer.value); });
    return (): void => { isWanted = false; };
  }, [work]);
  return count === 0 ? null : <div class="scope"><p>{usedWords(count, spreadingOf(work))}</p></div>;
};

interface Putting {
  readonly message: Message | undefined;
  readonly isBusy: boolean;
  /** Whether the question is answered. */
  readonly isDone: boolean;
  readonly put: (changes: Spread['changes']) => void;
}

/** All sheets change in one step of the store, or none does, and one Undo takes all of it back. */
const useSpreading = ({ asana: { name } }: Spread): Putting => {
  const [message, setMessage] = useState<Message>();
  const [isBusy, setBusy] = useState(false);
  const [isDone, setDone] = useState(false);

  const store = async (changes: readonly Change[], after: (stored: readonly StoredObject[]) => Message): Promise<void> => {
    setBusy(true);
    const answer: Answer<readonly unknown[]> = await answerFrom(async () => (await objectStore()).change(changes));
    setBusy(false);
    if ('fault' in answer) return setMessage({ text: faultWords(answer.fault), tone: 'error', actions: [] });
    setDone(true);
    return setMessage(after(answer.value as readonly StoredObject[]));
  };

  const put = (changes: Spread['changes']): void => {
    const undo = (stored: readonly StoredObject[]): void => void store(
      changes.map(({ was }, index) => backTo(was, stored[index] as StoredObject)),
      () => ({ text: takenBackWords(changes.length), tone: 'done', actions: [] }),
    );
    void store(changes, (stored) => ({ text: spreadWords(name, changes.length), tone: 'done', actions: [{ label: 'Undo', run: (): void => undo(stored) }] }));
  };

  return { message, isBusy, isDone, put };
};

interface EverywhereDialogProps {
  readonly spread: Spread;
  /** The question is answered, or left. */
  readonly onClose: () => void;
}

/** Asked once when an asana that sheets show has changed. A printed handout and its sheet should agree, so Leave is chosen at the start. */
export const EverywhereDialog = ({ spread, onClose }: EverywhereDialogProps): JSX.Element => {
  const { asana: { name }, spreading, changes } = spread;
  const [choice, setChoice] = useState<SpreadChoice>('leave');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const { message, isBusy, isDone, put } = useSpreading(spread);
  const meant = choice === 'all' ? changes : changes.filter(({ was }) => choice === 'choose' && picked.has(was.id));
  const toggle = (id: string): void => setPicked(new Set(picked.has(id) ? [...picked].filter((one) => one !== id) : [...picked, id]));
  const go = (): void => (choice === 'leave' ? onClose() : put(meant));
  const command = isDone
    ? <Button kind="primary" onClick={onClose}>Done</Button>
    : <Button kind="primary" busy={isBusy} disabled={choice === 'choose' && meant.length === 0} onClick={go}>{goWords(choice, meant.length, spreading)}</Button>;
  return (
    <Dialog title={askTitle(changes.length)} onClose={onClose} commands={command}>
      {!isDone && (
        <>
          <p>{askWords(name, changes.length, spreading)}</p>
          <RadioList label="Sheets with this asana" choices={spreadChoices(changes.length, spreading)} chosen={choice} onChoose={setChoice} />
          {choice === 'choose' && (
            <div class="sheet-choice" role="group" aria-label="Which sheets">
              {changes.map(({ was: { id, name: sheet } }) => <Checkbox key={id} label={sheet} checked={picked.has(id)} onToggle={() => toggle(id)} />)}
            </div>
          )}
        </>
      )}
      <MessagePlace message={message} />
    </Dialog>
  );
};
