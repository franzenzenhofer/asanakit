import type { ComponentChildren, JSX } from 'preact';
import type { DocumentKind } from '../../engine/documents.js';
import type { SheetReading } from '../../engine/sheet-reading.js';
import type { Source } from '../../engine/work.js';
import { formatRoute, goBack, goTo, type KnownRoute } from '../../router.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { Toolbar } from '../../ui/toolbar.js';
import { useScreenOn } from '../../ui/use-screen-on.js';
import { EarlierLink } from '../origin/earlier-versions.js';
import { faultWords } from '../words.js';
import type { OpenSheet } from './load-sheet.js';
import { openCopy, useMakeOwn } from './use-make-own.js';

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

interface MakeOwnProps {
  readonly kind: DocumentKind;
  readonly source: Source;
  readonly open: (id: string) => void;
}

export const MakeOwn = (original: MakeOwnProps): JSX.Element => {
  const { make, isBusy, fault } = useMakeOwn(original);
  return (
    <>
      <Button kind="primary" onClick={make} busy={isBusy} busyLabel="Making a copy">Make my own</Button>
      <MessagePlace message={fault && { text: faultWords(fault), tone: 'error', actions: [] }} />
    </>
  );
};

/** Nothing at all where the browser cannot do it. */
const KeepScreenOn = (): JSX.Element | null => {
  const screen = useScreenOn();
  if (screen === undefined) return null;
  const { isOn, refusal, toggle } = screen;
  return (
    <>
      <Checkbox label="Keep screen on" checked={isOn} onToggle={toggle} />
      <MessagePlace
        message={refusal === undefined ? undefined : { text: `The screen may turn off by itself: the browser does not keep it on. It says: ${refusal}`, tone: 'error', actions: [] }}
      />
    </>
  );
};

/** A sheet without steps, or without one of its figures, has no pages to print. */
const hasPages = ({ reading: { sections, paper } }: OpenSheet): boolean => sections.length > 0 && paper !== undefined;

interface ArrivedCommandsProps {
  readonly sheet: OpenSheet;
  readonly onPrint: () => void;
  /** The command that stores the sheet as it came. It goes when the device has the sheet. */
  readonly keep: ComponentChildren;
}

/** For a sheet that is not stored. Share has an address with the id of a stored one. */
export const ArrivedCommands = ({ sheet, onPrint, keep }: ArrivedCommandsProps): JSX.Element => (
  <>
    <MakeOwn kind="sheet" source={sheet.source} open={openCopy} />
    {keep}
    {hasPages(sheet) && <Button onClick={onPrint}>Print</Button>}
    <KeepScreenOn />
  </>
);

interface CommandsProps {
  readonly sheet: OpenSheet;
  readonly id: string;
}

const Commands = ({ sheet, sheet: { origin, source }, id }: CommandsProps): JSX.Element => (
  <>
    {origin === 'made-here'
      ? <Button kind="primary" onClick={() => goTo({ page: 'sheet-builder', id })}>Edit</Button>
      : <MakeOwn kind="sheet" source={source} open={openCopy} />}
    {hasPages(sheet) && <Button onClick={() => goTo({ page: 'sheet-print', id })}>Print</Button>}
    <KeepScreenOn />
    <Button onClick={() => goTo({ page: 'sheet-share', id })}>Share</Button>
  </>
);

interface ObjectHeadProps {
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  readonly facts: ComponentChildren;
  readonly description?: string | undefined;
  readonly commands: ComponentChildren;
  readonly message: Message | undefined;
  readonly isWide: boolean;
  /** Where Back leads when nothing is behind this page. */
  readonly parent: KnownRoute;
}

/** Title, source and commands of a sheet or an asana: a toolbar on a laptop, and lines that scroll away on a phone. */
export const ObjectHead = ({ title, facts, description, commands, isWide, parent, ...messages }: ObjectHeadProps): JSX.Element => {
  const lead = <><h1 tabIndex={-1}>{title}</h1>{facts}</>;
  return (
    <header class="sheet-head">
      {isWide
        ? <Toolbar onBack={() => goBack(parent)} lead={lead}>{commands}</Toolbar>
        : <>{lead}{description !== undefined && <p class="sheet-description">{description}</p>}<div class="sheet-commands">{commands}</div></>}
      {/* It comes with the sheet and after its place, because a screen reader announces only what appears in a place it knows. */}
      <MessagePlace {...messages} />
    </header>
  );
};

interface SheetHeadProps {
  readonly title: string;
  readonly sheet: OpenSheet | undefined;
  readonly id: string;
  readonly isWide: boolean;
}

export const SheetHead = ({ title, sheet, id, isWide }: SheetHeadProps): JSX.Element => (
  <ObjectHead
    title={title}
    facts={sheet && <><Facts origin={sheet.origin} from={sheet.reading.from} id={id} /><EarlierLink kind="sheet" source={sheet.source} /></>}
    description={sheet?.reading.description}
    commands={sheet && <Commands sheet={sheet} id={id} />}
    message={undefined}
    isWide={isWide}
    parent={{ page: sheet?.origin === 'library' ? 'library' : 'my-work' }}
  />
);
