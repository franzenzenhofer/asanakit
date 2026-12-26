import type { JSX } from 'preact';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { PaperPages } from '../../engine/paper-pages.js';
import type { PrintedSheet } from '../../engine/print-choices.js';
import { missingFigures } from '../../engine/sheet-reading.js';
import { goBack, goTo, pageOf } from '../../router.js';
import type { SessionState } from '../../store/session.js';
import { Button } from '../../ui/button.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { PaperDesk } from '../../ui/paper-desk.js';
import { Toolbar } from '../../ui/toolbar.js';
import { sheetLoader, type OpenSheet } from '../sheet/load-sheet.js';
import { NoSteps } from '../sheet/no-steps.js';
import { NotHere, NotOpened } from '../sheet/not-opened.js';
import { useFollowed } from '../use-stored.js';
import { cannotFitWords, faultWords, movedPrintWords, noPagesWords, onlyThisPrintWords } from '../words.js';
import { PrintTools } from './print-tools.js';
import { usePrint } from './use-print.js';
import { usePrintChoices } from './use-print-choices.js';

/** What became of the choices, when it is not simply that they are stored. */
const savingMessage = (saving: SessionState<'sheet'> | undefined, retry: () => void): Message | undefined => {
  if (saving?.fault !== undefined) return { text: faultWords(saving.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] };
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
  readonly open: OpenSheet;
  readonly paper: PrintedSheet;
  /** From the first choice on the sheet on this screen is the one that counts, and not what is stored. */
  readonly onChoice: () => void;
}

const Pages = ({ open, paper, onChoice }: Omit<PagesProps, 'id'>): JSX.Element => {
  const { sheet, choose, saving, retry } = usePrintChoices(open, paper);
  const { laid, print } = usePrint(sheet);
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
        {open.origin !== 'made-here' && <p class="print-note">{onlyThisPrintWords(open.origin)}</p>}
        <MessagePlace message={savingMessage(saving, retry)} />
      </div>
      <div class="print-bar">
        <Button kind="primary" onClick={print} disabled={laid === undefined || laid.tooMany !== undefined}>Print</Button>
      </div>
    </>
  );
};

const Opened = ({ id, open, onChoice }: Omit<PagesProps, 'paper'>): JSX.Element => {
  const { sections, paper } = open.reading;
  if (sections.length === 0) return <NoSteps words="Nothing to print yet." origin={open.origin} id={id} />;
  if (paper === undefined) return <MessagePlace message={{ text: noPagesWords(missingFigures(open.reading)), tone: 'error', actions: [] }} />;
  return <Pages open={open} paper={paper} onChoice={onChoice} />;
};

/** Follows the store like every screen, until something is chosen. */
const useSheet = (id: string): ReturnType<typeof useFollowed<OpenSheet | undefined>> & { readonly hold: () => void } => {
  const isHeld = useRef(false);
  const load = useMemo(() => {
    const find = sheetLoader(id);
    let last: OpenSheet | undefined;
    return async (): Promise<OpenSheet | undefined> => {
      const found = isHeld.current ? last : await find();
      // The first choice may have come while the store was asked.
      if (!isHeld.current) last = found;
      return last;
    };
  }, [id]);
  return { ...useFollowed(load), hold: (): void => { isHeld.current = true; } };
};

/** The pages as they come out of the printer, and everything that can be chosen about them. */
export const PrintPreview = ({ id }: { readonly id: string }): JSX.Element => {
  const { answer, retry, hold } = useSheet(id);
  const open = answer && 'value' in answer ? answer.value : undefined;
  const { title } = pageOf({ page: 'sheet-print', id });
  const name = open?.reading.name;
  useEffect(() => nameWindow(name === undefined ? title : `${name}, ${title.toLowerCase()}`), [name]);
  return (
    <div class="print-view">
      <Toolbar onBack={() => goBack({ page: 'sheet', id })} lead={<h1 tabIndex={-1}>{title}</h1>} />
      {answer && 'fault' in answer && <NotOpened fault={answer.fault} onRetry={retry} />}
      {answer && 'value' in answer && open === undefined && <NotHere />}
      {open && <Opened id={id} open={open} onChoice={hold} />}
    </div>
  );
};
