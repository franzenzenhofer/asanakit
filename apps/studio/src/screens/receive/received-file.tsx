import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { SeveralDocuments } from '../../engine/received-file.js';
import { outcomeOf } from '../../remix/import.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { useFollowed } from '../use-stored.js';
import { faultWords } from '../words.js';
import { draftsPlanWords, draftsResultWords, endWords, onlyNewWords } from './draft-words.js';
import { contentsLoader, type Contents } from './load-file.js';
import { keyOf, Plan, StoredRows, type Choices } from './rows.js';
import { useStoring, type Storing } from './use-storing.js';
import {
  fileTitle, leftInFileWords, planWords, problemWords, settingsPlanWords, settingsResultWords,
} from './words.js';

/** The summary, and what is new in My work. The first of it has the focus, because the button that was pressed is gone. */
const Finished = ({ results, settings, drafts }: Required<Pick<Storing, 'settings' | 'drafts'>> & { readonly results: NonNullable<Storing['results']> }): JSX.Element => {
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const first = place.current?.querySelector<HTMLElement>('a.object-name') ?? document.querySelector<HTMLElement>('main h1');
    first?.focus();
  }, []);
  return (
    <div ref={place}>
      <MessagePlace message={{ text: endWords(results.map(({ outcome }) => outcome), [...settingsResultWords(settings), ...draftsResultWords(drafts)]), tone: 'done', actions: [] }} />
      <StoredRows objects={results.flatMap(({ stored }) => stored ?? [])} />
    </div>
  );
};

/** That the file has more than the rows say. */
const Remarks = ({ file }: { readonly file: SeveralDocuments }): JSX.Element => (
  <>
    {file.unreadable.length > 0 && <p>{leftInFileWords(file.unreadable)}</p>}
    <MessagePlace message={file.problems.length === 0 ? undefined : { text: problemWords(file), tone: 'error', actions: [] }} />
  </>
);

/** What a backup brings that is no asana and no sheet. */
const BesideObjects = ({ contents: { settings, drafts } }: { readonly contents: Contents }): JSX.Element => (
  <>
    {settings !== undefined && <p>{settingsPlanWords(settings)}</p>}
    {draftsPlanWords(drafts).map((words) => <p key={words}>{words}</p>)}
  </>
);

interface DecisionsProps {
  readonly contents: Contents;
  readonly backupFrom: string | undefined;
  readonly onRetry: () => void;
}

const Decisions = ({ contents, backupFrom, onRetry }: DecisionsProps): JSX.Element => {
  const [choices, setChoices] = useState<Choices>(new Map());
  const { items, unopened, settings: plan, drafts: { comes } } = contents;
  const taken = plan?.way === 'take' ? plan.settings : undefined;
  const { store, isBusy, fault, results, settings, drafts } = useStoring(backupFrom === undefined ? undefined : { date: backupFrom, settings: taken, drafts: comes });
  if (results !== undefined) return <Finished results={results} settings={settings} drafts={drafts} />;
  const outcomes = items.map((item) => outcomeOf(item.decision, choices.get(keyOf(item))));
  const hasObjects = items.some(({ decision }) => decision.way !== 'skip');
  const hasMore = taken !== undefined || comes.length > 0;
  return (
    <>
      <Plan contents={contents} choices={choices} onChoose={setChoices} />
      <div class="import-end">
        <BesideObjects contents={contents} />
        <p role="status">{hasMore && !hasObjects ? onlyNewWords({ settings: taken !== undefined, drafts: comes.length > 0 }) : planWords(outcomes, unopened.length)}</p>
        <MessagePlace message={fault && { text: faultWords(fault), tone: 'error', actions: [] }} />
        {unopened.some((one) => one.fault.code === 'not-loaded') && <Button onClick={onRetry}>Load the drawings again</Button>}
        {(hasObjects || hasMore) && <Button kind="primary" onClick={() => store(items, (item) => choices.get(keyOf(item)))} busy={isBusy} busyLabel="Importing">Import</Button>}
      </div>
    </>
  );
};

interface ReceivedFileProps {
  /** Must be the same one as long as it is about the same file. */
  readonly file: SeveralDocuments;
  readonly children: ComponentChildren;
}

/** A file with several asanas and sheets: what is in it, and what happens to each. Nothing is stored before Import. */
export const ReceivedFile = ({ file, children }: ReceivedFileProps): JSX.Element => {
  const { answer, retry } = useFollowed(useMemo(() => contentsLoader(file), [file]));
  const title = fileTitle(file);
  useEffect(() => nameWindow(title), [title]);
  return (
    <div class="received-file">
      <h1 tabIndex={-1}>{title}</h1>
      <div>{children}</div>
      <Remarks file={file} />
      {answer === undefined && <p role="status">Reading the file</p>}
      {answer && 'fault' in answer && <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />}
      {answer && 'value' in answer && <Decisions contents={answer.value} backupFrom={file.backupFrom} onRetry={retry} />}
    </div>
  );
};
