import type { JSX } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { pageOf } from '../../router.js';
import { MessagePlace } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { NewerNotice } from '../origin/newer-notice.js';
import { ShareDialog } from '../share/share-dialog.js';
import { SheetPreview } from '../share/sheet-preview.js';
import { useCloseDialog } from '../use-close-dialog.js';
import { useFollowed } from '../use-stored.js';
import { notLoadedWords } from '../words.js';
import { notLoadedIn, sheetLoader, type OpenSheet } from './load-sheet.js';
import { NoSteps } from './no-steps.js';
import { NotHere, NotOpened } from './not-opened.js';
import { ReadingList } from './reading-list.js';
import { SheetHead } from './sheet-head.js';

interface StepsProps {
  readonly sheet: OpenSheet;
  readonly id: string;
  readonly onRetry: () => void;
}

/** A sheet with everything it is practised from, and what of it could not be loaded. */
export const Steps = ({ sheet: { origin, reading }, id, onRetry }: StepsProps): JSX.Element => {
  const { sections } = reading;
  if (sections.length === 0) return <NoSteps words="This sheet has no steps yet." origin={origin} id={id} />;
  const notLoaded = notLoadedIn(reading);
  return (
    <>
      {notLoaded.length > 0 && <MessagePlace message={{ text: notLoadedWords(notLoaded), tone: 'error', actions: [{ label: 'Retry', run: onRetry }] }} />}
      <ReadingList sections={sections} origin={origin} />
    </>
  );
};

interface BodyProps extends Omit<StepsProps, 'sheet'> {
  readonly answer: ReturnType<typeof useFollowed<OpenSheet | undefined>>['answer'];
}

const Body = ({ answer, onRetry, id }: BodyProps): JSX.Element | null => {
  if (answer === undefined) return null;
  if ('fault' in answer) return <NotOpened fault={answer.fault} onRetry={onRetry} />;
  return answer.value === undefined ? <NotHere kind="sheet" /> : <Steps sheet={answer.value} id={id} onRetry={onRetry} />;
};

interface SheetViewProps {
  readonly id: string;
  /** Whether the share dialog is open over it. */
  readonly isSharing: boolean;
}

/** A sheet to practise from: one of the library, one of the teacher, or one that was received. */
export const SheetView = ({ id, isSharing }: SheetViewProps): JSX.Element => {
  const { answer, retry } = useFollowed(useMemo(() => sheetLoader(id), [id]));
  const sheet = answer && 'value' in answer ? answer.value : undefined;
  const title = sheet?.reading.name ?? pageOf({ page: 'sheet', id }).title;
  useEffect(() => nameWindow(isSharing ? `Share ${title}` : title), [title, isSharing]);
  const closeShare = useCloseDialog({ isOpen: isSharing, parent: { page: 'sheet', id } });
  return (
    <div class="sheet-view">
      <SheetHead title={title} sheet={sheet} id={id} />
      <NewerNotice kind="sheet" id={id} />
      <Body answer={answer} onRetry={retry} id={id} />
      {isSharing && sheet && <ShareDialog name={title} source={sheet.source} onClose={closeShare}><SheetPreview reading={sheet.reading} /></ShareDialog>}
    </div>
  );
};
