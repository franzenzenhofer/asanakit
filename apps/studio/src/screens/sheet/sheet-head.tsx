import type { JSX } from 'preact';
import type { SheetReading } from '../../engine/sheet-reading.js';
import { formatRoute, goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import type { Message } from '../../ui/message.js';
import { OwnerMark } from '../../ui/owner-mark.js';
import { EarlierLink } from '../origin/earlier-versions.js';
import { EditButton } from '../work/edit-button.js';
import type { OpenSheet } from './load-sheet.js';
import { ObjectHead } from './object-head.js';
import { hasPages, KeepScreenOn } from './sheet-commands.js';
import { useEditSeries } from './use-edit-series.js';

interface WhoseProps extends Pick<OpenSheet, 'origin'> {
  readonly name: string;
  readonly from: SheetReading['from'];
  /** The sheet, when this device has it. One that is not stored has no page for its trail. */
  readonly id?: string | undefined;
}

/** Whose it is, and what it was made from. That leads to the whole trail. */
export const Whose = ({ origin, name, from, id }: WhoseProps): JSX.Element => (
  <OwnerMark of={{ kind: 'sheet', origin, name, from: from?.name }} original={from === undefined || id === undefined ? undefined : formatRoute({ page: 'sheet-origin', id })} />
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
      facts={sheet && <><Whose origin={sheet.origin} name={sheet.reading.name} from={sheet.reading.from} id={id} /><EarlierLink kind="sheet" source={sheet.source} /></>}
      description={sheet?.reading.description}
      commands={sheet && <Commands sheet={sheet} id={id} onEditSeries={onEdit} />}
      {...(question === undefined ? { message } : { message: question, onDismiss, isAnswer: true })}
      parent={{ page: sheet?.origin === 'library' ? 'asanas' : 'home' }}
    />
  );
};
