import type { JSX } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { missingFigures } from '../../engine/sheet-reading.js';
import { pageOf } from '../../router.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { useWide } from '../../ui/use-wide.js';
import { NewerNotice } from '../origin/newer-notice.js';
import { ShareDialog } from '../share/share-dialog.js';
import { SheetPreview } from '../share/sheet-preview.js';
import { useCloseDialog } from '../use-close-dialog.js';
import { useFollowed } from '../use-stored.js';
import { noPagesWords, notLoadedWords } from '../words.js';
import { notLoadedIn, sheetLoader, type OpenSheet } from './load-sheet.js';
import { NoSteps } from './no-steps.js';
import { NotHere, NotOpened } from './not-opened.js';
import { ReadingList } from './reading-list.js';
import { SheetHead } from './sheet-head.js';
import { SheetPages } from './sheet-pages.js';

interface StepsProps {
  readonly sheet: OpenSheet;
  readonly id: string;
  readonly isWide: boolean;
  readonly onRetry: () => void;
}

/** One message at a time: as long as another try can help, that comes first. */
const missingMessage = ({ sheet: { reading }, isWide, onRetry }: Omit<StepsProps, 'id'>): Message | undefined => {
  const notLoaded = notLoadedIn(reading);
  if (notLoaded.length > 0) return { text: notLoadedWords(notLoaded), tone: 'error', actions: [{ label: 'Retry', run: onRetry }] };
  return isWide ? { text: noPagesWords(missingFigures(reading)), tone: 'error', actions: [] } : undefined;
};

/** On a phone a list to read, on a laptop the pages. A sheet that has no pages, because a figure is missing, is a list there too. */
export const Steps = ({ sheet, id, isWide, onRetry }: StepsProps): JSX.Element => {
  const { origin, reading } = sheet;
  const { sections, paper } = reading;
  if (sections.length === 0) return <NoSteps words="This sheet has no steps yet." origin={origin} id={id} />;
  if (isWide && paper !== undefined) return <SheetPages reading={reading} />;
  const message = missingMessage({ sheet, isWide, onRetry });
  return (
    <>
      {message !== undefined && <MessagePlace message={message} />}
      <ReadingList sections={sections} />
    </>
  );
};

interface BodyProps extends Omit<StepsProps, 'sheet'> {
  readonly answer: ReturnType<typeof useFollowed<OpenSheet | undefined>>['answer'];
}

const Body = ({ answer, onRetry, id, isWide }: BodyProps): JSX.Element | null => {
  // The empty desk keeps the place of the pages, so the title does not move when they come.
  if (answer === undefined) return isWide ? <SheetPages reading={undefined} /> : null;
  if ('fault' in answer) return <NotOpened fault={answer.fault} onRetry={onRetry} />;
  return answer.value === undefined ? <NotHere kind="sheet" /> : <Steps sheet={answer.value} id={id} isWide={isWide} onRetry={onRetry} />;
};

interface SheetViewProps {
  readonly id: string;
  /** Whether the share dialog is open over it. */
  readonly isSharing: boolean;
}

/** A sheet to practise from: one of the library, one of the teacher, or one that was received. */
export const SheetView = ({ id, isSharing }: SheetViewProps): JSX.Element => {
  const { answer, retry } = useFollowed(useMemo(() => sheetLoader(id), [id]));
  const isWide = useWide();
  const sheet = answer && 'value' in answer ? answer.value : undefined;
  const title = sheet?.reading.name ?? pageOf({ page: 'sheet', id }).title;
  useEffect(() => nameWindow(isSharing ? `Share ${title}` : title), [title, isSharing]);
  const closeShare = useCloseDialog({ isOpen: isSharing, parent: { page: 'sheet', id } });
  return (
    <div class="sheet-view">
      <SheetHead title={title} sheet={sheet} id={id} isWide={isWide} />
      <NewerNotice kind="sheet" id={id} />
      <Body answer={answer} onRetry={retry} id={id} isWide={isWide} />
      {isSharing && sheet && <ShareDialog name={title} source={sheet.source} onClose={closeShare}><SheetPreview reading={sheet.reading} /></ShareDialog>}
    </div>
  );
};
