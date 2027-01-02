import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { goTo } from '../../router.js';
import type { StoreFault } from '../../store/faults.js';
import { answerFrom } from '../../store/follow.js';
import { Button } from '../../ui/button.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { viewOf } from '../object-route.js';
import { ArrivedCommands } from '../sheet/sheet-commands.js';
import { rememberArrived } from '../work/arrived.js';
import { edit } from '../work/way.js';
import { faultWords } from '../words.js';
import type { Arrived } from './load-received.js';
import type { Result } from './use-storing.js';
import { decisionWords, storedWords } from './words.js';

const openIt = ({ kind }: Arrived, id: string): Message['actions'] =>
  [{ label: 'Open it', run: () => goTo(viewOf({ kind, id })) }];

/** What the device has already under the same id, with the way to it. */
export const decisionMessage = (arrived: Arrived): Message | undefined => {
  const { id, decision } = arrived;
  if (decision.way === 'add') return undefined;
  const isBroken = 'object' in decision;
  return { text: decisionWords(arrived), tone: isBroken ? 'error' : 'done', actions: isBroken ? [] : openIt(arrived, id) };
};

/** What was done, with the way to what is in My work now. */
export const resultMessage = (arrived: Arrived, { outcome, stored }: Result): Message =>
  ({ text: storedWords(arrived, outcome), tone: 'done', actions: openIt(arrived, stored?.id ?? arrived.id) });

interface CommandsProps {
  readonly arrived: Arrived;
  readonly onKeep: () => void;
  readonly onPrint: () => void;
  readonly isBusy: boolean;
  /** Whether the store has it by now, or was told to leave it. */
  readonly isDone: boolean;
}

/** Opens what came without storing it. */
const EditArrived = ({ kind, incoming: { source, hash } }: Arrived): JSX.Element => {
  const [fault, setFault] = useState<StoreFault>();
  const open = async (): Promise<void> => {
    const answer = await answerFrom(() => Promise.resolve().then(() => rememberArrived(source, hash)));
    if ('fault' in answer) setFault(answer.fault);
    else edit({ kind, id: answer.value });
  };
  return (
    <>
      <Button kind="primary" onClick={() => void open()}>Edit</Button>
      <MessagePlace message={fault && { text: faultWords(fault), tone: 'error', actions: [] }} />
    </>
  );
};

/** Keep is there where nothing has to be asked first. Anything can be edited. */
export const Commands = ({ arrived, onKeep, onPrint, isBusy, isDone }: CommandsProps): JSX.Element => {
  const { shown, decision: { way } } = arrived;
  const canKeep = !isDone && (way === 'add' || way === 'add-beside');
  const keep = canKeep && <Button onClick={onKeep} busy={isBusy} busyLabel="Keeping">Keep</Button>;
  if ('sheet' in shown) return <ArrivedCommands sheet={shown.sheet} onPrint={onPrint} edit={<EditArrived {...arrived} />} keep={keep} />;
  return <><EditArrived {...arrived} />{keep}</>;
};
