import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { goTo } from '../../router.js';
import type { StoreFault } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import { objectStore } from '../../store/opened.js';
import { Button } from '../../ui/button.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { shownTab } from '../my-work/panel.js';
import { ArrivedCommands, MakeOwn } from '../sheet/sheet-head.js';
import { faultWords, kindWord, unreadableWords } from '../words.js';
import type { Arrived } from './load-received.js';
import { knownWords } from './words.js';

/** Stores what came as it came. What it is then, the page says by itself: it follows the store. */
const Keep = ({ source: { text, base, bases } }: Pick<Arrived, 'source'>): JSX.Element => {
  const [fault, setFault] = useState<StoreFault>();
  const [isBusy, setBusy] = useState(false);
  const keep = async (): Promise<void> => {
    setBusy(true);
    const draft = { text, origin: 'received' as const, ...(base === undefined ? {} : { base }), ...(bases === undefined ? {} : { bases }) };
    const answer = await answerFrom(async () => (await objectStore()).change([{ do: 'add', ...draft }]));
    setBusy(false);
    setFault('fault' in answer ? answer.fault : undefined);
    // The button goes away. The focus would fall out of the page with it.
    if ('value' in answer) document.querySelector<HTMLElement>('main h1')?.focus();
  };
  return (
    <>
      <Button onClick={() => void keep()} busy={isBusy} busyLabel="Keeping">Keep</Button>
      <MessagePlace message={fault && { text: faultWords(fault), tone: 'error', actions: [] }} />
    </>
  );
};

/** What the device has already under the same id, with the way to it. */
export const knownMessage = ({ known, kind, id, shown }: Arrived): Message | undefined => {
  if (known === undefined) return undefined;
  if ('why' in known) return { text: unreadableWords(known), tone: 'error', actions: [] };
  const text = knownWords(known, kindWord(kind));
  // An asana has no page of its own yet, so its message only says where it is.
  if (!('sheet' in shown)) return { text, tone: 'done', actions: [] };
  return { text, tone: 'done', actions: [{ label: 'Open it', run: () => goTo({ page: 'sheet', id }) }] };
};

/** The list of My work begins with what was made last. */
const openAsanas = (): void => {
  shownTab.value = 'asanas';
  goTo({ page: 'my-work' });
};

/** Only what is new here can be kept. Anything can be made one's own. */
export const Commands = ({ arrived }: { readonly arrived: Arrived }): JSX.Element => {
  const { shown, source, known } = arrived;
  const keep = known === undefined && <Keep source={source} />;
  if ('sheet' in shown) return <ArrivedCommands source={source} keep={keep} />;
  return <><MakeOwn kind="pose" source={source} open={openAsanas} />{keep}</>;
};
