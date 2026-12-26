import type { JSX } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import type { SheetReading } from '../../engine/sheet-reading.js';
import { formatRoute, pageOf } from '../../router.js';
import type { StoreFault } from '../../store/faults.js';
import { MessagePlace } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { useWide } from '../../ui/use-wide.js';
import { useFollowed } from '../use-stored.js';
import { faultWords, noPagesWords, unreadableWords } from '../words.js';
import { sheetLoader, type OpenSheet } from './load-sheet.js';
import { ReadingList } from './reading-list.js';
import { SheetHead } from './sheet-head.js';
import { SheetPages } from './sheet-pages.js';

const NotHere = (): JSX.Element => (
  <>
    <p>This sheet is not on this device.</p>
    <p><a class="page-link" href={formatRoute({ page: 'library' })}>Open the Library</a></p>
    <p><a class="page-link" href={formatRoute({ page: 'deleted' })}>Look in Recently deleted</a></p>
  </>
);

const NotOpened = ({ fault, onRetry }: { readonly fault: StoreFault; readonly onRetry: () => void }): JSX.Element => {
  if (fault.code !== 'unreadable') return <MessagePlace message={{ text: faultWords(fault), tone: 'error', actions: [{ label: 'Retry', run: onRetry }] }} />;
  return (
    <>
      <MessagePlace message={{ text: unreadableWords(fault.object), tone: 'error', actions: [] }} />
      <p><a class="page-link" href={formatRoute({ page: 'my-work' })}>Open My work</a></p>
    </>
  );
};

const missingIn = ({ sections }: SheetReading): number =>
  sections.flatMap(({ steps }) => steps).filter(({ figure }) => 'missing' in figure).length;

/** On a phone a list to read, on a laptop the pages. A sheet that has no pages, because a figure is missing, is a list there too. */
const Steps = ({ reading, isWide }: { readonly reading: SheetReading; readonly isWide: boolean }): JSX.Element => {
  const { sections, paper } = reading;
  if (sections.length === 0) return <p>This sheet has no steps yet.</p>;
  if (isWide && paper !== undefined) return <SheetPages paper={paper} />;
  return (
    <>
      {isWide && <MessagePlace message={{ text: noPagesWords(missingIn(reading)), tone: 'error', actions: [] }} />}
      <ReadingList sections={sections} />
    </>
  );
};

interface BodyProps {
  readonly answer: ReturnType<typeof useFollowed<OpenSheet | undefined>>['answer'];
  readonly onRetry: () => void;
  readonly isWide: boolean;
}

const Body = ({ answer, onRetry, isWide }: BodyProps): JSX.Element | null => {
  // The empty desk keeps the place of the pages, so the title does not move when they come.
  if (answer === undefined) return isWide ? <SheetPages paper={undefined} /> : null;
  if ('fault' in answer) return <NotOpened fault={answer.fault} onRetry={onRetry} />;
  return answer.value === undefined ? <NotHere /> : <Steps reading={answer.value.reading} isWide={isWide} />;
};

/** A sheet to practise from: one of the library, one of the teacher, or one that was received. */
export const SheetView = ({ id }: { readonly id: string }): JSX.Element => {
  const { answer, retry } = useFollowed(useMemo(() => sheetLoader(id), [id]));
  const isWide = useWide();
  const sheet = answer && 'value' in answer ? answer.value : undefined;
  const title = sheet?.reading.name ?? pageOf({ page: 'sheet', id }).title;
  useEffect(() => nameWindow(title), [title]);
  return (
    <div class="sheet-view">
      <SheetHead title={title} sheet={sheet} id={id} isWide={isWide} />
      <Body answer={answer} onRetry={retry} isWide={isWide} />
    </div>
  );
};
