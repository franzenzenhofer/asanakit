import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { SeveralDocuments } from '../../engine/received-file.js';
import { outcomeOf } from '../../remix/import.js';
import type { Answer } from '../../store/follow.js';
import { Button } from '../../ui/button.js';
import { MessagePlace } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { useFollowed } from '../use-stored.js';
import { faultWords } from '../words.js';
import { contentsLoader, type Contents } from './load-file.js';
import { keyOf, Plan, StoredRows, type Choices } from './rows.js';
import { useStoring, type Result } from './use-storing.js';
import {
  fileTitle, leftInFileWords, ONLY_SETTINGS, planWords, problemWords, resultWords, settingsPlanWords, settingsResultWords,
} from './words.js';

/** The summary, and what is new in My work. The first of it has the focus, because the button that was pressed is gone. */
const Finished = ({ results, settings }: { readonly results: readonly Result[]; readonly settings: Answer<boolean> | undefined }): JSX.Element => {
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const first = place.current?.querySelector<HTMLElement>('a.object-name') ?? document.querySelector<HTMLElement>('main h1');
    first?.focus();
  }, []);
  return (
    <div ref={place}>
      <MessagePlace message={{ text: [resultWords(results.map(({ outcome }) => outcome)), ...settingsResultWords(settings)].join(' '), tone: 'done', actions: [] }} />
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

interface DecisionsProps {
  readonly contents: Contents;
  readonly backupFrom: string | undefined;
  readonly onRetry: () => void;
}

const Decisions = ({ contents, backupFrom, onRetry }: DecisionsProps): JSX.Element => {
  const [choices, setChoices] = useState<Choices>(new Map());
  const { items, unopened, settings: plan } = contents;
  const taken = plan?.way === 'take' ? plan.settings : undefined;
  const { store, isBusy, fault, results, settings } = useStoring(backupFrom === undefined ? undefined : { date: backupFrom, settings: taken });
  if (results !== undefined) return <Finished results={results} settings={settings} />;
  const outcomes = items.map((item) => outcomeOf(item.decision, choices.get(keyOf(item))));
  const hasObjects = items.some(({ decision }) => decision.way !== 'skip');
  return (
    <>
      <Plan contents={contents} choices={choices} onChoose={setChoices} />
      <div class="import-end">
        {plan !== undefined && <p>{settingsPlanWords(plan)}</p>}
        <p role="status">{taken !== undefined && !hasObjects ? ONLY_SETTINGS : planWords(outcomes, unopened.length)}</p>
        <MessagePlace message={fault && { text: faultWords(fault), tone: 'error', actions: [] }} />
        {unopened.some((one) => one.fault.code === 'not-loaded') && <Button onClick={onRetry}>Load the drawings again</Button>}
        {(hasObjects || taken !== undefined) && <Button kind="primary" onClick={() => store(items, (item) => choices.get(keyOf(item)))} busy={isBusy} busyLabel="Importing">Import</Button>}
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
