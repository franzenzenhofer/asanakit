import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { FigureView } from '../../engine/render.js';
import { firstTicks, ticksAfter, type SaveList, type Ticks } from '../../remix/save-list.js';
import type { Origin } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { Figure } from '../../ui/figure.js';
import { Ground } from '../../ui/ground.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { faultWords, OWNER_WORDS } from '../words.js';
import { SaveRows } from './save-rows.js';
import type { Saving } from './use-saving.js';

interface Ticked {
  readonly list: SaveList;
  readonly ticks: Ticks;
}

/** The ticks of somebody stay when a sheet is changed elsewhere and the list is read again. */
const useTicks = (list: SaveList | undefined): { readonly ticks: Ticks; readonly toggle: (key: string) => void } => {
  const [held, setHeld] = useState<Ticked>();
  if (list === undefined) return { ticks: new Set(), toggle: () => undefined };
  const ticks = held === undefined ? firstTicks(list) : ticksAfter(held.list, list, held.ticks);
  const toggle = (key: string): void => setHeld({ list, ticks: new Set(ticks.has(key) ? [...ticks].filter((one) => one !== key) : [...ticks, key]) });
  return { ticks, toggle };
};

interface SaveToProps {
  readonly view: FigureView;
  readonly origin: Origin | 'library';
  readonly saving: Saving;
  readonly onClose: () => void;
}

/** What is saved here. */
const Asana = ({ view, origin }: Pick<SaveToProps, 'view' | 'origin'>): JSX.Element => {
  const { name, sanskrit } = view.pose;
  return (
    <div class="save-asana">
      <Figure view={view} place="sample" caption="beside" />
      <div>
        <h3>{name}</h3>
        {origin !== 'library' && <p>{OWNER_WORDS[origin]}</p>}
        {origin === 'library' && sanskrit !== undefined && <p class="asana-sanskrit" lang="sa-Latn">{sanskrit}</p>}
      </div>
      <Ground />
    </div>
  );
};

const troubleOf = ({ offer, message, retry }: Saving): Message | undefined => {
  if (message?.tone === 'error') return message;
  if (offer === undefined) return undefined;
  if ('fault' in offer) return { text: faultWords(offer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] };
  const { refused } = offer.value;
  return refused && { text: faultWords(refused), tone: 'warning', actions: [] };
};

/** The list "Save to": a tick says that exactly this asana is in the sheet, or will be. Nothing is stored before Save. */
export const SaveTo = ({ view, origin, saving, onClose }: SaveToProps): JSX.Element => {
  const { offer, step, saveTicks, forgetFault } = saving;
  const list = offer && 'value' in offer ? offer.value.list : undefined;
  const { ticks, toggle } = useTicks(list);
  // Back takes the list away without its Close.
  useEffect(() => forgetFault, []);
  const save = async (): Promise<void> => {
    if (list !== undefined && await saveTicks(list, ticks)) onClose();
  };
  const command = <Button kind="primary" disabled={list === undefined} busy={step === 'busy'} busyLabel="Saving..." onClick={() => void save()}>{step === 'failed' ? 'Try again' : 'Save'}</Button>;
  return (
    <Dialog title="Save to" onClose={onClose} commands={command}>
      <Asana view={view} origin={origin} />
      <div class="save-sheets">{list?.sheets.map((sheet) => <SaveRows key={sheet.id} sheet={sheet} ticks={ticks} onToggle={toggle} />)}</div>
      <MessagePlace message={troubleOf(saving)} />
    </Dialog>
  );
};
