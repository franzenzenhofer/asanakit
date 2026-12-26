import type { ComponentChildren, JSX } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import type { HashedPose } from '../../engine/library.js';
import type { Choice } from '../../remix/import.js';
import type { LinkReading } from '../../share/codec.js';
import { formatRoute, pageOf } from '../../router.js';
import { Button } from '../../ui/button.js';
import { Figure } from '../../ui/figure.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { usePageOver } from '../../ui/use-page-over.js';
import { useWide } from '../../ui/use-wide.js';
import { Facts, ObjectHead } from '../sheet/sheet-head.js';
import { Steps } from '../sheet/sheet-view.js';
import { useFollowed } from '../use-stored.js';
import { faultWords } from '../words.js';
import { ArrivedPrint } from './arrived-print.js';
import { Commands, decisionMessage, resultMessage } from './commands.js';
import { isAsked, Question } from './conflicts.js';
import { arrivalLoader, type Arrival, type Arrived } from './load-received.js';
import { useStoring } from './use-storing.js';
import { refusalWords, type Refusal } from './words.js';
import { withLibrary } from './with-library.js';

const WAITING = pageOf({ page: 'receive', data: '' }).title;

const Asana = ({ asana: { pose, hash } }: { readonly asana: HashedPose }): JSX.Element => (
  <div class="received-asana">
    <Figure view={{ pose, hash }} place="stage" caption="beside" sideKey />
    {pose.sanskrit !== undefined && <p class="asana-sanskrit" lang="sa-Latn">{pose.sanskrit}</p>}
    {pose.cues.map((cue) => <p key={cue}>{cue}</p>)}
  </div>
);

const refusalActions = ({ code }: Refusal, onRetry: () => void): Message['actions'] => {
  if (code === 'not-loaded') return [{ label: 'Retry', run: onRetry }];
  return code === 'newer' ? [{ label: 'Load again', run: () => location.reload() }] : [];
};

const Refused = ({ fault, onRetry }: { readonly fault: Refusal; readonly onRetry: () => void }): JSX.Element => (
  <>
    <MessagePlace message={{ text: refusalWords(fault), tone: 'error', actions: refusalActions(fault, onRetry) }} />
    {fault.code === 'damaged' && <p><a class="page-link" href={formatRoute({ page: 'import' })}>Paste the link</a></p>}
  </>
);

interface BodyProps {
  readonly arrival: Arrival;
  readonly isWide: boolean;
  readonly onRetry: () => void;
}

const Body = ({ arrival, isWide, onRetry }: BodyProps): JSX.Element => {
  if ('refused' in arrival) return <Refused fault={arrival.refused} onRetry={onRetry} />;
  const { shown } = arrival;
  return 'sheet' in shown ? <Steps sheet={shown.sheet} id={arrival.id} isWide={isWide} onRetry={onRetry} /> : <Asana asana={shown.asana} />;
};

interface ReceivedProps {
  /** Must be the same function as long as it is about the same thing. */
  readonly read: () => Promise<LinkReading>;
  /** What stands after the facts, such as the way back to another choice. */
  readonly children?: ComponentChildren;
}

type Storing = ReturnType<typeof useStoring>;

interface HeadProps {
  readonly arrived: Arrived | undefined;
  readonly storing: Storing;
  readonly onPrint: () => void;
  readonly title: string;
  readonly isWide: boolean;
  readonly children: ComponentChildren;
}

/** The last thing that happened, or else what is here already. */
const messageOf = (arrived: Arrived, { fault, results: [result] = [] }: Storing): Message | undefined => {
  if (fault !== undefined) return { text: faultWords(fault), tone: 'error', actions: [] };
  return result === undefined ? decisionMessage(arrived) : resultMessage(arrived, result);
};

const Head = ({ arrived, storing, onPrint, title, isWide, children }: HeadProps): JSX.Element => {
  const sheet = arrived && 'sheet' in arrived.shown ? arrived.shown.sheet : undefined;
  const facts = sheet === undefined ? arrived && <p class="sheet-fact">{WAITING}</p> : <Facts origin={sheet.origin} from={sheet.reading.from} />;
  return (
    <ObjectHead
      title={title}
      facts={<>{facts}{children}</>}
      description={sheet?.reading.description}
      commands={arrived && <Commands arrived={arrived} onKeep={() => storing.store([arrived])} onPrint={onPrint} isBusy={storing.isBusy} isDone={storing.results !== undefined} />}
      message={arrived && messageOf(arrived, storing)}
      isWide={isWide}
      parent={{ page: 'my-work' }}
    />
  );
};

/** What to do with this one, when that is not clear by itself. */
const Decide = ({ arrived, storing: { store, isBusy } }: { readonly arrived: Arrived; readonly storing: Storing }): JSX.Element | null => {
  const [choice, setChoice] = useState<Choice>();
  if (!isAsked(arrived)) return null;
  return (
    <div class="decide">
      <Question item={arrived} choice={choice} onChoose={setChoice} />
      <Button onClick={() => store([arrived], () => choice)} busy={isBusy} busyLabel="Importing">Import</Button>
    </div>
  );
};

const arrivedIn = (arrival: Arrival | undefined): Arrived | undefined => (arrival && 'shown' in arrival ? arrival : undefined);

const printed = (arrived: Arrived | undefined, { isOpen, close }: ReturnType<typeof usePageOver>): JSX.Element | undefined =>
  (isOpen && arrived && 'sheet' in arrived.shown ? <ArrivedPrint id={arrived.id} sheet={arrived.shown.sheet} onBack={close} /> : undefined);

/** Something that somebody sent, shown at once. Nothing on the device changes before a command is tapped. */
export const Received = ({ read, children }: ReceivedProps): JSX.Element => {
  const { answer, retry } = useFollowed(useMemo(() => arrivalLoader(read), [read]));
  const isWide = useWide();
  const storing = useStoring();
  const arrival = answer && 'value' in answer ? answer.value : undefined;
  const arrived = arrivedIn(arrival);
  const title = arrived?.name ?? WAITING;
  const printing = usePageOver();
  // The preview has a name of its own.
  useEffect(() => { if (!printing.isOpen) nameWindow(title); }, [title, printing.isOpen]);
  // The pressed button goes away. The focus would fall out of the page with it.
  useEffect(() => {
    if (storing.results !== undefined) document.querySelector<HTMLElement>('main h1')?.focus();
  }, [storing.results]);
  return printed(arrived, printing) ?? (
    <div class="sheet-view">
      <Head arrived={arrived} storing={storing} onPrint={printing.open} title={title} isWide={isWide}>{children}</Head>
      {answer && 'fault' in answer && <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />}
      {arrived !== undefined && storing.results === undefined && <Decide arrived={arrived} storing={storing} />}
      {arrival && <Body arrival={arrival} isWide={isWide} onRetry={retry} />}
    </div>
  );
};

/** What a shared link opens. */
export const ReceiveLink = ({ link }: { readonly link: string }): JSX.Element => {
  const read = useCallback(async () => (await withLibrary(() => import('../../share/codec.js'))).readLink(link), [link]);
  return <Received read={read} />;
};
