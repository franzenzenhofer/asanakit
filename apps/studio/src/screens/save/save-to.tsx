import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { FigureView } from '../../engine/render.js';
import { isGeneral } from '../../remix/general.js';
import type { SaveSheet } from '../../remix/save-list.js';
import type { Origin } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { Figure } from '../../ui/figure.js';
import { Ground } from '../../ui/ground.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { faultWords, OWNER_WORDS } from '../words.js';
import type { Offer } from './load-offer.js';
import { NewSheetRow } from './new-sheet-row.js';
import { SaveRows } from './save-rows.js';
import { SheetList } from './sheet-list.js';
import type { Saving } from './use-saving.js';
import { useTicks, type UsedTicks } from './use-ticks.js';
import { NAME_IT } from './words.js';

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

interface ListProps {
  readonly offer: Offer;
  readonly used: UsedTicks;
  readonly error: string | undefined;
}

/** General and a copy of the series, then a new sheet, then the sheets that are there. */
const List = ({ offer: { list: { sheets }, refused }, used, error }: ListProps): JSX.Element => {
  const isFirst = ({ id, was }: SaveSheet): boolean => was === undefined || isGeneral({ kind: 'sheet', id });
  return (
    <div class="save-sheets">
      {sheets.filter(isFirst).map((sheet) => <SaveRows key={sheet.id} sheet={sheet} ticks={used.ticks} onToggle={used.toggle} />)}
      {refused === undefined && <NewSheetRow {...used} error={error} />}
      <SheetList sheets={sheets.filter((sheet) => !isFirst(sheet))} {...used} />
    </div>
  );
};

/** The list "Save to": a tick says that exactly this asana is in the sheet, or will be. Nothing is stored before Save. */
export const SaveTo = ({ view, origin, saving, onClose }: SaveToProps): JSX.Element => {
  const { offer, step, saveTicks, forgetFault } = saving;
  const known = offer && 'value' in offer ? offer.value : undefined;
  const used = useTicks(known?.list);
  const { ticks, fresh: { name, isTicked } } = used;
  const [isAsked, setAsked] = useState(false);
  const isNameless = isTicked && name.trim() === '';
  // It begins without the fault of a tap on the page before. Back takes it away without its Close.
  useEffect(() => {
    forgetFault();
    return forgetFault;
  }, []);
  const close = (): void => {
    used.forget();
    onClose();
  };
  const save = async (): Promise<void> => {
    setAsked(isNameless);
    if (known === undefined || isNameless) return;
    if (await saveTicks({ list: known.list, ticks, ...(isTicked ? { newName: name.trim() } : {}) })) close();
  };
  const command = <Button kind="primary" disabled={known === undefined} busy={step === 'busy'} busyLabel="Saving..." onClick={() => void save()}>{step === 'failed' ? 'Try again' : 'Save'}</Button>;
  return (
    <Dialog title="Save to" onClose={close} commands={command}>
      <Asana view={view} origin={origin} />
      <MessagePlace message={troubleOf(saving)} />
      {known !== undefined && <List offer={known} used={used} error={isAsked && isNameless ? NAME_IT : undefined} />}
    </Dialog>
  );
};
