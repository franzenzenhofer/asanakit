import type { JSX } from 'preact';
import type { Source } from '../../engine/work.js';
import { formatRoute, goBack, goTo } from '../../router.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import { MessagePlace } from '../../ui/message.js';
import { Toolbar } from '../../ui/toolbar.js';
import { useScreenOn } from '../../ui/use-screen-on.js';
import { faultWords } from '../words.js';
import type { OpenSheet } from './load-sheet.js';
import { justMade, useMakeOwn } from './use-make-own.js';

/** Whose it is, and what it was made from. */
const Facts = ({ sheet: { origin, reading: { from }, hasParent } }: { readonly sheet: OpenSheet }): JSX.Element => (
  <>
    {origin === 'received' && <p class="sheet-fact">Shared with you</p>}
    {from !== undefined && (hasParent
      ? <a class="page-link" href={formatRoute({ page: 'sheet', id: from.id })}>From {from.name}</a>
      : <p class="sheet-fact">From {from.name}</p>)}
  </>
);

const MakeOwn = ({ source }: { readonly source: Source }): JSX.Element => {
  const { make, isBusy, fault } = useMakeOwn(source);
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

interface CommandsProps {
  readonly sheet: OpenSheet;
  readonly id: string;
}

/** A sheet without steps, or without one of its figures, has no pages to print. */
const Commands = ({ sheet: { origin, source, reading: { sections, paper } }, id }: CommandsProps): JSX.Element => (
  <>
    {origin !== 'made-here' && <MakeOwn source={source} />}
    {sections.length > 0 && paper !== undefined && <Button onClick={() => goTo({ page: 'sheet-print', id })}>Print</Button>}
    <KeepScreenOn />
  </>
);

interface SheetHeadProps {
  /** One heading for as long as the page is shown, because it has the focus. */
  readonly title: string;
  readonly sheet: OpenSheet | undefined;
  readonly id: string;
  readonly isWide: boolean;
}

const MADE = 'This sheet is yours now, and you find it in My work. The original stays as it is.';

/** Title, source and commands of a sheet: a toolbar on a laptop, and lines that scroll away on a phone. */
export const SheetHead = ({ title, sheet, id, isWide }: SheetHeadProps): JSX.Element => {
  const lead = <><h1 tabIndex={-1}>{title}</h1>{sheet && <Facts sheet={sheet} />}</>;
  const commands = sheet && <Commands sheet={sheet} id={id} />;
  const description = sheet?.reading.description;
  return (
    <header class="sheet-head">
      {isWide
        ? <Toolbar onBack={() => goBack({ page: sheet?.origin === 'library' ? 'library' : 'my-work' })} lead={lead}>{commands}</Toolbar>
        : <>{lead}{description !== undefined && <p class="sheet-description">{description}</p>}<div class="sheet-commands">{commands}</div></>}
      {/* It comes with the sheet and after its place, because a screen reader announces only what appears in a place it knows. */}
      <MessagePlace
        message={sheet && justMade.value === id ? { text: MADE, tone: 'done', actions: [] } : undefined}
        onDismiss={() => { justMade.value = undefined; }}
      />
    </header>
  );
};
