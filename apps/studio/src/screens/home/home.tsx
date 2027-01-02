import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import type { DocumentKind } from '../../engine/documents.js';
import { formatRoute, pageOf, type WorkTab } from '../../router.js';
import type { BackupState } from '../../store/backup-age.js';
import { isInTab } from '../../store/first-object.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { Section } from '../../ui/section.js';
import { BackupLine } from '../my-work/backup-line.js';
import { makeSheet } from '../my-work/make-sheet.js';
import { Unreadable } from '../my-work/unreadable.js';
import { useChanges, type Changes } from '../my-work/use-changes.js';
import { useStored } from '../use-stored.js';
import { faultWords } from '../words.js';
import { DraftRow, SheetRow } from './continue-row.js';
import { loadHome, type HomeWork } from './load-home.js';
import { SeriesList } from './series-list.js';

const LISTS: readonly { readonly kind: DocumentKind; readonly tab: WorkTab; readonly words: string }[] = [
  { kind: 'sheet', tab: 'sheets', words: 'All sheets' },
  { kind: 'pose', tab: 'asanas', words: 'Your asanas' },
  { kind: 'collection', tab: 'collections', words: 'Your collections' },
];

const Continue = ({ work: { sheets, drafts } }: { readonly work: HomeWork }): JSX.Element => (
  <Section title="Continue" size="large">
    <ul class="continue">
      {sheets.map((work) => <SheetRow key={work.object.id} work={work} />)}
      {drafts.map((draft) => <DraftRow key={`draft ${draft.id}`} draft={draft} />)}
    </ul>
  </Section>
);

interface StartProps {
  readonly work: HomeWork | undefined;
  readonly onNewSheet: () => void;
}

const Start = ({ work, onNewSheet }: StartProps): JSX.Element => (
  <div class="home-start">
    <Button kind="primary" onClick={onNewSheet}>New sheet</Button>
    {LISTS.filter(({ kind }) => work?.kinds.has(kind)).map(({ tab, words }) => <a key={tab} class="page-link" href={formatRoute({ page: 'my-work', tab })}>{words}</a>)}
  </div>
);

/** Only a reminder has a place here. Once it is shown it stays, so that it can say what became of the backup. */
const Reminder = ({ state }: { readonly state: BackupState }): JSX.Element | null => {
  const isShown = useRef(false);
  isShown.current ||= state.isDue || (state.days === undefined && isInTab());
  return isShown.current ? <BackupLine state={state} /> : null;
};

const Ready = ({ work, changes }: { readonly work: HomeWork | undefined; readonly changes: Changes }): JSX.Element => {
  const isContinuing = work !== undefined && work.sheets.length + work.drafts.length > 0;
  return (
    <>
      {work !== undefined && <Unreadable objects={work.unreadable} onDelete={changes.remove} />}
      {isContinuing && <Continue work={work} />}
      <Section title={isContinuing ? undefined : 'Start your own'} size="large">
        <Start work={work} onNewSheet={() => changes.run(makeSheet)} />
      </Section>
      {work?.backup !== undefined && <Reminder state={work.backup} />}
      <Section title={isContinuing ? 'Series' : 'Or begin with a series'} size="large">
        <SeriesList />
      </Section>
      <div class="home-more">
        <a class="page-link" href={formatRoute({ page: 'import' })}>Import</a>
        <a class="page-link" href={formatRoute({ page: 'deleted' })}>Recently deleted</a>
      </div>
    </>
  );
};

/** Where the Studio opens: what the teacher worked on last, a new sheet, and the series. */
export const Home = (): JSX.Element => {
  const { answer, retry } = useStored(loadHome);
  const changes = useChanges();
  return (
    <div class="home">
      <h1 class="visually-hidden" tabIndex={-1}>{pageOf({ page: 'home' }).title}</h1>
      <MessagePlace message={changes.message} onDismiss={changes.dismiss} />
      {answer && 'fault' in answer && <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />}
      {answer !== undefined && <Ready work={'value' in answer ? answer.value : undefined} changes={changes} />}
    </div>
  );
};
