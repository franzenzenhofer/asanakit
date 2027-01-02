import type { JSX } from 'preact';
import type { SheetReading } from '../../engine/sheet-reading.js';
import { formatRoute, goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import type { Message } from '../../ui/message.js';
import { EarlierLink } from '../origin/earlier-versions.js';
import { EditButton } from '../work/edit-button.js';
import type { OpenSheet } from './load-sheet.js';
import { ObjectHead } from './object-head.js';
import { hasPages, KeepScreenOn } from './sheet-commands.js';
import { useEditSeries } from './use-edit-series.js';

interface FactsProps extends Pick<OpenSheet, 'origin'> {
  readonly from: SheetReading['from'];
  /** The sheet, when this device has it. One that is not stored has no page for its trail. */
  readonly id?: string | undefined;
}

/** Whose it is, and what it was made from. That leads to the whole trail. */
export const Facts = ({ origin, from, id }: FactsProps): JSX.Element => (
  <>
    {origin === 'received' && <p class="sheet-fact">Shared with you</p>}
    {from !== undefined && (id === undefined
      ? <p class="sheet-fact">From {from.name}</p>
      : <a class="page-link" href={formatRoute({ page: 'sheet-origin', id })}>From {from.name}</a>)}
  </>
);

interface CommandsProps {
  readonly sheet: OpenSheet;
  readonly id: string;
  readonly onEditSeries: () => void;
}

const Commands = ({ sheet, id, onEditSeries }: CommandsProps): JSX.Element => (
  <>
    {sheet.origin === 'library' ? <Button kind="primary" onClick={onEditSeries}>Edit</Button> : <EditButton kind="sheet" id={id} />}
    {hasPages(sheet) && <Button onClick={() => goTo({ page: 'sheet-print', id })}>Print</Button>}
    <Button onClick={() => goTo({ page: 'sheet-share', id })}>Share</Button>
    <KeepScreenOn />
  </>
);

interface SheetHeadProps {
  readonly title: string;
  readonly sheet: OpenSheet | undefined;
  readonly id: string;
  /** Below the commands, with what can be done about it. */
  readonly message?: Message | undefined;
}

export const SheetHead = ({ title, sheet, id, message }: SheetHeadProps): JSX.Element => {
  const { onEdit, message: question, onDismiss } = useEditSeries(id);
  return (
    <ObjectHead
      title={title}
      facts={sheet && <><Facts origin={sheet.origin} from={sheet.reading.from} id={id} /><EarlierLink kind="sheet" source={sheet.source} /></>}
      description={sheet?.reading.description}
      commands={sheet && <Commands sheet={sheet} id={id} onEditSeries={onEdit} />}
      {...(question === undefined ? { message } : { message: question, onDismiss, isAnswer: true })}
      parent={{ page: sheet?.origin === 'library' ? 'asanas' : 'home' }}
    />
  );
};
