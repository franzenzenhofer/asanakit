import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { FigureView } from '../../engine/render.js';
import { isGeneral } from '../../remix/general.js';
import type { SaveSheet } from '../../remix/save-list.js';
import type { DraftSource } from '../../store/draft-record.js';
import type { Origin } from '../../store/record.js';
import { Button } from '../../ui/button.js';
import { Dialog } from '../../ui/dialog.js';
import { Figure } from '../../ui/figure.js';
import { Ground } from '../../ui/ground.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { faultWords } from '../words.js';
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
  /** The step of an own sheet that it was opened from. */
  readonly at?: DraftSource['at'];
  readonly onClose: () => void;
  /** With the id that it was saved with. */
  readonly onSaved: (id: string) => void;
}

/** What is saved here. */
const Asana = ({ view, origin }: Pick<SaveToProps, 'view' | 'origin'>): JSX.Element => {
  const { name, sanskrit } = view.pose;
  return (
    <div class="save-asana">
      <Figure view={view} place="sample" caption="beside" />
      <div>
        <h3>{name}</h3>
        <OwnerMark of={{ kind: 'pose', origin, name }} />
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

interface SaveCommandProps {
  readonly step: Saving['step'];
  readonly isReady: boolean;
  readonly onClick: () => void;
}

const SaveCommand = ({ step, isReady, onClick }: SaveCommandProps): JSX.Element => (
  <Button kind="primary" disabled={!isReady} busy={step === 'busy'} busyLabel="Saving..." onClick={onClick}>{step === 'failed' ? 'Try again' : 'Save'}</Button>
);

/** The list begins without the fault of a tap on the page before. Back takes it away without its Close. */
const useNoOldFault = (forgetFault: () => void): void => {
  useEffect(() => {
    forgetFault();
    return forgetFault;
  }, []);
};

/** The list "Save to": a tick says that exactly this asana is in the sheet, or will be. Nothing is stored before Save. */
export const SaveTo = ({ view, origin, saving, at, onClose, onSaved }: SaveToProps): JSX.Element => {
  const { offer, step, saveTicks, forgetFault } = saving;
  const known = offer && 'value' in offer ? offer.value : undefined;
  const used = useTicks(known?.list, at);
  const { ticks, fresh: { name, isTicked } } = used;
  const [isAsked, setAsked] = useState(false);
  const isNameless = isTicked && name.trim() === '';
  useNoOldFault(forgetFault);
  const close = (): void => {
    used.forget();
    onClose();
  };
  const save = async (): Promise<void> => {
    setAsked(isNameless);
    if (known === undefined || isNameless) return;
    const savedAs = await saveTicks({ list: known.list, ticks, ...(isTicked ? { newName: name.trim() } : {}) });
    if (savedAs === undefined) return;
    used.forget();
    onSaved(savedAs);
  };
  return (
    <Dialog title="Save to" onClose={close} commands={<SaveCommand step={step} isReady={known !== undefined} onClick={() => void save()} />}>
      <Asana view={view} origin={origin} />
      <MessagePlace message={troubleOf(saving)} />
      {known !== undefined && <List offer={known} used={used} error={isAsked && isNameless ? NAME_IT : undefined} />}
    </Dialog>
  );
};
