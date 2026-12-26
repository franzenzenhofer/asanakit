import type { JSX } from 'preact';
import { goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import type { Message } from '../../ui/message.js';
import { shownTab } from '../my-work/panel.js';
import { ArrivedCommands, MakeOwn } from '../sheet/sheet-head.js';
import type { Arrived } from './load-received.js';
import type { Result } from './use-storing.js';
import { decisionWords, storedWords } from './words.js';

/** An asana has no page of its own yet, so its message only says where it is. */
const openSheet = ({ kind }: Arrived, id: string): Message['actions'] =>
  (kind === 'sheet' ? [{ label: 'Open it', run: () => goTo({ page: 'sheet', id }) }] : []);

/** What the device has already under the same id, with the way to it. */
export const decisionMessage = (arrived: Arrived): Message | undefined => {
  const { id, decision } = arrived;
  if (decision.way === 'add') return undefined;
  const isBroken = 'object' in decision;
  return { text: decisionWords(arrived), tone: isBroken ? 'error' : 'done', actions: isBroken ? [] : openSheet(arrived, id) };
};

/** What was done, with the way to what is in My work now. */
export const resultMessage = (arrived: Arrived, { outcome, stored }: Result): Message =>
  ({ text: storedWords(arrived, outcome), tone: 'done', actions: openSheet(arrived, stored?.id ?? arrived.id) });

/** The list of My work begins with what was made last. */
const openAsanas = (): void => {
  shownTab.value = 'asanas';
  goTo({ page: 'my-work' });
};

interface CommandsProps {
  readonly arrived: Arrived;
  readonly onKeep: () => void;
  readonly isBusy: boolean;
  /** Whether the store has it by now, or was told to leave it. */
  readonly isDone: boolean;
}

/** Keep is there where nothing has to be asked first. Anything can be made one's own. */
export const Commands = ({ arrived, onKeep, isBusy, isDone }: CommandsProps): JSX.Element => {
  const { shown, incoming: { source }, decision: { way } } = arrived;
  const canKeep = !isDone && (way === 'add' || way === 'add-beside');
  const keep = canKeep && <Button onClick={onKeep} busy={isBusy} busyLabel="Keeping">Keep</Button>;
  if ('sheet' in shown) return <ArrivedCommands source={source} keep={keep} />;
  return <><MakeOwn kind="pose" source={source} open={openAsanas} />{keep}</>;
};
