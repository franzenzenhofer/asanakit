import type { JSX } from 'preact';
import type { SheetReading } from '../../engine/sheet-reading.js';
import { formatRoute, goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import { Mark } from '../../ui/mark.js';
import type { Message } from '../../ui/message.js';
import { EarlierLink } from '../origin/earlier-versions.js';
import { EditButton } from '../work/edit-button.js';
import type { OpenSheet } from './load-sheet.js';
import { ObjectHead } from './object-head.js';
import { hasPages, KeepScreenOn } from './sheet-commands.js';

interface FactsProps extends Pick<OpenSheet, 'origin'> {
  readonly from: SheetReading['from'];
  /** The sheet, when this device has it. One that is not stored has no page for its trail. */
  readonly id?: string | undefined;
}

/** Whose it is, and what it was made from. That leads to the whole trail. */
export const Facts = ({ origin, from, id }: FactsProps): JSX.Element => (
  <>
    {origin === 'received' && <Mark words="Shared with you" tone="soft" />}
    {from !== undefined && (id === undefined
      ? <Mark words={`From ${from.name}`} tone="soft" />
      : <a class="page-link" href={formatRoute({ page: 'sheet-origin', id })}>From {from.name}</a>)}
  </>
);

interface CommandsProps {
  readonly sheet: OpenSheet;
  readonly id: string;
}

const Commands = ({ sheet, id }: CommandsProps): JSX.Element => (
  <>
    <EditButton kind="sheet" id={id} />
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

export const SheetHead = ({ title, sheet, id, message }: SheetHeadProps): JSX.Element => (
  <ObjectHead
    title={title}
    facts={sheet && <><Facts origin={sheet.origin} from={sheet.reading.from} id={id} /><EarlierLink kind="sheet" source={sheet.source} /></>}
    description={sheet?.reading.description}
    commands={sheet && <Commands sheet={sheet} id={id} />}
    message={message}
    parent={{ page: sheet?.origin === 'library' ? 'asanas' : 'home' }}
  />
);
