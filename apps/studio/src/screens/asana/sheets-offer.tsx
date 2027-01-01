import type { JSX } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { ObjectStore } from '../../store/objects.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { useStored } from '../use-stored.js';
import { EverywhereDialog } from './everywhere.js';
import { offerLabel, offerWords } from './everywhere-words.js';
import { spreadOf, type Spread } from './spread.js';

/** Says which sheets do not show this asana as it is now, and changes none of them by itself. */
export const SheetsOffer = ({ id }: { readonly id: string }): JSX.Element => {
  const { answer } = useStored(useCallback((store: ObjectStore) => spreadOf(store, id), [id]));
  /** As it was when somebody asked: the answer changes with the sheets, and the dialog still has to say what was done. */
  const [asked, setAsked] = useState<Spread>();
  // What is wrong with the store is said by the page.
  const spread = answer && 'value' in answer ? answer.value : undefined;
  const offer: Message | undefined = spread && {
    text: offerWords(spread.changes.length, spread.spreading), tone: 'done',
    actions: [{ label: offerLabel(spread.changes.length, spread.spreading), run: () => setAsked(spread) }],
  };
  const wasAsked = useRef(false);
  // The dialog gives the focus back to the button that opened it, and that is gone when no sheet is left.
  useEffect(() => {
    if (wasAsked.current && asked === undefined && document.activeElement === document.body) document.querySelector<HTMLElement>('main h1')?.focus();
    wasAsked.current = asked !== undefined;
  }, [asked]);
  return (
    <>
      <MessagePlace message={offer} />
      {asked && <EverywhereDialog spread={asked} onClose={() => setAsked(undefined)} />}
    </>
  );
};
