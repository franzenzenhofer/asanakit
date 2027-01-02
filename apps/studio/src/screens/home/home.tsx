import type { ComponentChildren, JSX } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { allSeries } from '../../engine/series.js';
import { pageOf } from '../../router.js';
import type { BackupState } from '../../store/backup-age.js';
import { isInTab } from '../../store/first-object.js';
import { MessagePlace } from '../../ui/message.js';
import { Section } from '../../ui/section.js';
import { useWide } from '../../ui/use-wide.js';
import { BackupLine } from '../my-work/backup-line.js';
import { NewSheet } from '../my-work/new-sheet.js';
import { Unreadable } from '../my-work/unreadable.js';
import { useChanges } from '../my-work/use-changes.js';
import { useStored } from '../use-stored.js';
import { faultWords } from '../words.js';
import { loadHome, type FirstCard, type HomeWork } from './load-home.js';
import { OwnSheets } from './own-sheets.js';
import painting from './painting.webp';
import { SelectSheets } from './select-sheets.js';
import { DraftCard, OwnSheet, SeriesCard, SeriesCards } from './sheet-cards.js';

/** Only a reminder has a place here. Once it is shown it stays, so that it can say what became of the backup. */
const Reminder = ({ state }: { readonly state: BackupState }): JSX.Element | null => {
  const isShown = useRef(false);
  isShown.current ||= state.isDue || (state.days === undefined && isInTab());
  return isShown.current ? <BackupLine state={state} /> : null;
};

/** What was touched last, or the series to begin with. It is the button of this screen, so there is no other one in it. */
const First = ({ first }: { readonly first: FirstCard | undefined }): JSX.Element | null => {
  if (first !== undefined) return 'work' in first ? <OwnSheet work={first.work} look="start" /> : <DraftCard draft={first.draft} look="start" />;
  const [begin] = allSeries();
  return begin === undefined ? null : <SeriesCard series={begin} look="start" />;
};

/** All own sheets, the one in the first card as well. */
const sheetsOf = ({ first, sheets }: HomeWork): HomeWork['sheets'] => (first !== undefined && 'work' in first ? [first.work, ...sheets] : sheets);

interface BelowProps {
  readonly work: HomeWork | undefined;
  readonly onSelect: () => void;
}

/** What waits below the first card, each only when it has something. */
const Below = ({ work, onSelect }: BelowProps): JSX.Element => (
  <>
    {work !== undefined && work.drafts.length > 0 && (
      <Section title="Not finished"><ul class="cards">{work.drafts.map((draft) => <li key={draft.id}><DraftCard draft={draft} /></li>)}</ul></Section>
    )}
    {work !== undefined && work.sheets.length > 0 && <OwnSheets sheets={work.sheets} total={sheetsOf(work).length} onSelect={onSelect} />}
    <Section title="Series"><SeriesCards without={work?.first === undefined ? allSeries()[0] : undefined} /></Section>
  </>
);

interface StartProps extends BelowProps {
  /** Whether the store has answered. Until then the card is missing, and its room is there. */
  readonly isKnown: boolean;
  /** Messages about the work, directly below the card. */
  readonly notices: ComponentChildren;
}

const Start = ({ isKnown, notices, ...below }: StartProps): JSX.Element => {
  const isWide = useWide();
  return (
    <div class="home">
      <h1 class="visually-hidden" tabIndex={-1}>{pageOf({ page: 'home' }).title}</h1>
      <div class="home-first">
        <img class="painting" src={painting} alt="" width="800" height="1200" />
        <div class="home-card">{isKnown && <First first={below.work?.first} />}</div>
      </div>
      <div class="home-below">
        {notices}
        {isKnown && <Below {...below} />}
        {isWide && <NewSheet />}
      </div>
    </div>
  );
};

/** Whether the sheets are to be ticked. It ends by itself when there is none left. */
const useSelecting = (sheets: number): { readonly isSelecting: boolean; readonly select: () => void; readonly leave: () => void } => {
  const [isSelecting, setSelecting] = useState(false);
  useEffect(() => { if (sheets === 0) setSelecting(false); }, [sheets]);
  return { isSelecting, select: () => setSelecting(true), leave: useCallback(() => setSelecting(false), []) };
};

/** Where the Studio opens: a painting, one card that goes on with what was last, and below it everything else there is. */
export const Home = (): JSX.Element => {
  const { answer, retry } = useStored(loadHome);
  const changes = useChanges();
  const work = answer !== undefined && 'value' in answer ? answer.value : undefined;
  const sheets = work === undefined ? [] : sheetsOf(work);
  const { isSelecting, select, leave } = useSelecting(sheets.length);
  const notices = (
    <>
      {answer && 'fault' in answer && <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Try again', run: retry }] }} />}
      {work !== undefined && <Unreadable objects={work.unreadable} onDelete={changes.remove} />}
      {work?.backup !== undefined && <Reminder state={work.backup} />}
    </>
  );
  return (
    <>
      {isSelecting
        ? <SelectSheets sheets={sheets} onClose={leave} onDelete={(chosen) => { changes.remove(chosen); leave(); }} />
        : <Start work={work} isKnown={answer !== undefined} onSelect={select} notices={notices} />}
      <div class="toast-place"><MessagePlace message={changes.message} onDismiss={changes.dismiss} /></div>
    </>
  );
};
