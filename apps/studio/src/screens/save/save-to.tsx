import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { findWork, listWork } from '../../engine/listed-work.js';
import { isGeneral } from '../../remix/general.js';
import type { SaveSheet } from '../../remix/save-list.js';
import { goTo } from '../../router.js';
import type { DraftSource } from '../../store/draft-record.js';
import { BottomSheet } from '../../ui/bottom-sheet.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { MainButton } from '../../ui/round-button.js';
import { SearchField } from '../../ui/search-field.js';
import { faultWords } from '../words.js';
import type { Offer } from './load-offer.js';
import { NewSheetRow } from './new-sheet-row.js';
import { SaveRows } from './save-rows.js';
import type { Saving } from './use-saving.js';
import { useTicks, type UsedTicks } from './use-ticks.js';
import { twinWords } from './words.js';

interface SaveToProps {
  readonly saving: Saving;
  /** The step of an own sheet that it was opened from. */
  readonly at?: DraftSource['at'];
  readonly onClose: () => void;
  /** With the id that it was saved with. */
  readonly onSaved: (id: string) => void;
}

/** From so many own sheets on somebody rather types than looks. */
const MANY = 8;

const troubleOf = ({ offer, message, retry }: Saving): Message | undefined => {
  if (message?.tone === 'error') return message;
  if (offer === undefined) return undefined;
  if ('fault' in offer) return { text: faultWords(offer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] };
  const { refused } = offer.value;
  return refused && { text: faultWords(refused), tone: 'warning', actions: [{ label: 'Open Settings', run: () => goTo({ page: 'settings' }) }] };
};

/** General and a copy of the series. They come before the new sheet. */
const isFirst = ({ id, was }: SaveSheet): boolean => was === undefined || isGeneral({ kind: 'sheet', id });

const found = (query: string, sheets: readonly SaveSheet[]): readonly SaveSheet[] =>
  (query.trim() === '' ? sheets : findWork(query, sheets.map((sheet) => listWork({ ...sheet.source, sheet }))).map(({ object }) => object.sheet));

interface ListProps {
  readonly offer: Offer;
  readonly used: UsedTicks;
  readonly onDone: () => void;
}

/** General and a copy of the series, then a new sheet, then the own ones, with a search when there are many. What a search hides keeps its tick. */
const List = ({ offer: { list: { sheets }, refused }, used: { ticks, toggle, ...fresh }, onDone }: ListProps): JSX.Element => {
  const [query, setQuery] = useState('');
  const own = sheets.filter((sheet) => !isFirst(sheet));
  const shown = found(query, own);
  return (
    <>
      {own.length >= MANY && <SearchField label="Search your sheets" hint="Search" value={query} onInput={setQuery} />}
      <div class="card save-sheets">
        {sheets.filter(isFirst).map((sheet) => <SaveRows key={sheet.id} sheet={sheet} ticks={ticks} onToggle={toggle} />)}
        {refused === undefined && <NewSheetRow {...fresh} onDone={onDone} />}
        {shown.map((sheet) => <SaveRows key={sheet.id} sheet={sheet} twin={twinWords(sheet, own, new Date())} ticks={ticks} onToggle={toggle} />)}
      </div>
      <p class="save-nothing" role="status">{shown.length === 0 && query.trim() !== '' ? 'No sheet of this name' : ''}</p>
    </>
  );
};

const WORDS: Readonly<Partial<Record<Saving['step'], string>>> = { busy: 'Saving', failed: 'Try again' };

/** The list begins without the fault of a tap on the page before. Back takes it away without its Close. */
const useNoOldFault = (forgetFault: () => void): void => {
  useEffect(() => {
    forgetFault();
    return forgetFault;
  }, []);
};

/** The list "Save to": a tick says that exactly this asana is in the sheet, or will be. Nothing is stored before Save. */
export const SaveTo = ({ saving, at, onClose, onSaved }: SaveToProps): JSX.Element => {
  const { offer, step, saveTicks, forgetFault } = saving;
  const known = offer && 'value' in offer ? offer.value : undefined;
  const used = useTicks(known?.list, at);
  useNoOldFault(forgetFault);
  const close = (): void => {
    used.forget();
    onClose();
  };
  const save = async (): Promise<void> => {
    if (known === undefined || step === 'busy') return;
    const { ticks, fresh: { name, isTicked } } = used;
    const savedAs = await saveTicks({ list: known.list, ticks, ...(isTicked ? { newName: name.trim() } : {}) });
    if (savedAs === undefined) return;
    used.forget();
    onSaved(savedAs);
  };
  const foot = (
    <>
      <MessagePlace message={troubleOf(saving)} />
      <MainButton icon="save" word={WORDS[step] ?? 'Save'} atLimit={known === undefined} onClick={() => void save()} />
    </>
  );
  return (
    <BottomSheet title="Save to" onClose={close} foot={foot}>
      {known !== undefined && <List offer={known} used={used} onDone={() => void save()} />}
    </BottomSheet>
  );
};
