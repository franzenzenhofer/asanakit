import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { PaperPages } from '../../engine/paper-pages.js';
import type { PrintedSheet } from '../../engine/print-choices.js';
import { missingFigures } from '../../engine/sheet-reading.js';
import { goBack } from '../../go-back.js';
import { goTo, pageOf } from '../../router.js';
import type { SessionState } from '../../store/session.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { PaperDesk } from '../../ui/paper-desk.js';
import { Toolbar } from '../../ui/toolbar.js';
import { NoSteps } from '../sheet/no-steps.js';
import { NotHere, NotOpened } from '../sheet/not-opened.js';
import { useFollowed } from '../use-stored.js';
import { unsavedWords } from '../work/words.js';
import { cannotFitWords, movedPrintWords, noPagesWords, onlyThisPrintWords } from '../words.js';
import { printLoader, type OpenPrint } from './open-print.js';
import { PrintBar } from './print-bar.js';
import { PrintTools } from './print-tools.js';
import { usePrint } from './use-print.js';
import { usePrintChoices } from './use-print-choices.js';

/** What became of the choices, when it is not simply that they are stored. */
const savingMessage = (saving: SessionState<'sheet'> | undefined, retry: () => void): Message | undefined => {
  if (saving?.fault !== undefined) return { text: unsavedWords(saving.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] };
  const { moved, stored } = saving ?? {};
  if (moved === undefined || stored === undefined) return undefined;
  return { text: movedPrintWords(stored.name), tone: 'done', actions: [{ label: 'Open the copy', run: () => goTo({ page: 'sheet', id: stored.id }) }] };
};

const Fit = ({ laid, onFree }: { readonly laid: PaperPages | undefined; readonly onFree: () => void }): JSX.Element => (
  <MessagePlace
    message={laid?.tooMany && { text: cannotFitWords(laid.tooMany), tone: 'decision', actions: [{ label: 'Free', run: onFree }] }}
  />
);

interface PagesProps {
  readonly id: string;
  readonly print: OpenPrint;
  readonly paper: PrintedSheet;
  /** From the first choice on the sheet on this screen is the one that counts, and not what is stored. */
  readonly onChoice: () => void;
}

const Pages = ({ print: opened, paper, onChoice }: Omit<PagesProps, 'id'>): JSX.Element => {
  const { sheet, choose, saving, retry, saved } = usePrintChoices(opened, paper);
  const { laid, print, pagesNow } = usePrint(sheet);
  const { origin } = opened.open;
  const decide: typeof choose = (edit) => {
    onChoice();
    choose(edit);
  };
  const inRow = laid?.columns ?? 0;
  return (
    <>
      <PaperDesk pages={laid?.pages ?? []} />
      <div class="print-side">
        <Fit laid={laid} onFree={() => decide({ columns: inRow })} />
        <PrintTools sheet={sheet} inRow={inRow} choose={decide} />
        {origin !== 'made-here' && <p class="print-note">{onlyThisPrintWords(origin)}</p>}
      </div>
      <PrintBar name={sheet.name} laid={laid} print={print} pagesNow={pagesNow} saved={saved} saving={savingMessage(saving, retry)} />
    </>
  );
};

/** Any sheet that is open, also one that no record holds. */
export const PrintedPages = ({ id, print, onChoice }: Omit<PagesProps, 'paper'>): JSX.Element => {
  const { origin, reading } = print.open;
  if (reading.sections.length === 0) return <NoSteps words="Nothing to print yet." origin={origin} id={id} />;
  if (reading.paper === undefined) return <MessagePlace message={{ text: noPagesWords(missingFigures(reading)), tone: 'error', actions: [] }} />;
  return <Pages print={print} paper={reading.paper} onChoice={onChoice} />;
};

interface PrintPageProps {
  /** Of the sheet, once it is known. */
  readonly name: string | undefined;
  readonly onBack: () => void;
  readonly children: ComponentChildren;
}

const { title: TITLE } = pageOf({ page: 'sheet-print', id: '' });

export const PrintPage = ({ name, onBack, children }: PrintPageProps): JSX.Element => {
  useEffect(() => nameWindow(name === undefined ? TITLE : `${name}, ${TITLE.toLowerCase()}`), [name]);
  return (
    <div class="print-view">
      <Toolbar onBack={onBack} lead={<h1 tabIndex={-1}>{TITLE}</h1>} />
      {children}
    </div>
  );
};

/** The pages as they come out of the printer, and everything that can be chosen about them. */
export const PrintPreview = ({ id }: { readonly id: string }): JSX.Element => {
  const isHeld = useRef(false);
  const { answer, retry } = useFollowed(useMemo(() => printLoader(id, () => isHeld.current), [id]));
  const print = answer && 'value' in answer ? answer.value : undefined;
  return (
    <PrintPage name={print?.open.reading.name} onBack={() => goBack({ page: 'sheet', id })}>
      {answer && 'fault' in answer && <NotOpened fault={answer.fault} onRetry={retry} />}
      {answer && 'value' in answer && print === undefined && <NotHere kind="sheet" />}
      {print && <PrintedPages id={id} print={print} onChoice={() => { isHeld.current = true; }} />}
    </PrintPage>
  );
};
