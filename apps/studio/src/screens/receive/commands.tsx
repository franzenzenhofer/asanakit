import type { JSX } from 'preact';
import { goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import type { Message } from '../../ui/message.js';
import { openVariation } from '../asana/asana-commands.js';
import { viewOf } from '../object-route.js';
import { ArrivedCommands, MakeOwn } from '../sheet/sheet-head.js';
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

/** Keep is there where nothing has to be asked first. Anything can be made one's own. */
export const Commands = ({ arrived, onKeep, onPrint, isBusy, isDone }: CommandsProps): JSX.Element => {
  const { shown, incoming: { source }, decision: { way } } = arrived;
  const canKeep = !isDone && (way === 'add' || way === 'add-beside');
  const keep = canKeep && <Button onClick={onKeep} busy={isBusy} busyLabel="Keeping">Keep</Button>;
  if ('sheet' in shown) return <ArrivedCommands sheet={shown.sheet} onPrint={onPrint} keep={keep} />;
  return <><MakeOwn kind="pose" source={source} open={openVariation} />{keep}</>;
};
