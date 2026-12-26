import type { ComponentChildren, JSX } from 'preact';
import { useCallback, useEffect, useMemo } from 'preact/hooks';
import type { HashedPose } from '../../engine/library.js';
import type { LinkReading } from '../../share/codec.js';
import { formatRoute, pageOf } from '../../router.js';
import { Figure } from '../../ui/figure.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { nameWindow } from '../../ui/name-window.js';
import { useWide } from '../../ui/use-wide.js';
import { Facts, ObjectHead } from '../sheet/sheet-head.js';
import { Steps } from '../sheet/sheet-view.js';
import { useFollowed } from '../use-stored.js';
import { faultWords } from '../words.js';
import { Commands, knownMessage } from './commands.js';
import { arrivalLoader, type Arrival, type Arrived } from './load-received.js';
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

interface HeadProps {
  readonly arrived: Arrived | undefined;
  readonly title: string;
  readonly isWide: boolean;
  readonly children: ComponentChildren;
}

const Head = ({ arrived, title, isWide, children }: HeadProps): JSX.Element => {
  const sheet = arrived && 'sheet' in arrived.shown ? arrived.shown.sheet : undefined;
  const facts = sheet === undefined ? arrived && <p class="sheet-fact">{WAITING}</p> : <Facts origin={sheet.origin} from={sheet.reading.from} hasParent={sheet.hasParent} />;
  return (
    <ObjectHead
      title={title}
      facts={<>{facts}{children}</>}
      description={sheet?.reading.description}
      commands={arrived && <Commands arrived={arrived} />}
      message={arrived && knownMessage(arrived)}
      isWide={isWide}
      parent={{ page: 'my-work' }}
    />
  );
};

/** Something that somebody sent, shown at once. Nothing on the device changes before Keep or Make my own is tapped. */
export const Received = ({ read, children }: ReceivedProps): JSX.Element => {
  const { answer, retry } = useFollowed(useMemo(() => arrivalLoader(read), [read]));
  const isWide = useWide();
  const arrival = answer && 'value' in answer ? answer.value : undefined;
  const arrived = arrival && 'shown' in arrival ? arrival : undefined;
  const title = arrived?.name ?? WAITING;
  useEffect(() => nameWindow(title), [title]);
  return (
    <div class="sheet-view">
      <Head arrived={arrived} title={title} isWide={isWide}>{children}</Head>
      {answer && 'fault' in answer && <MessagePlace message={{ text: faultWords(answer.fault), tone: 'error', actions: [{ label: 'Retry', run: retry }] }} />}
      {arrival && <Body arrival={arrival} isWide={isWide} onRetry={retry} />}
    </div>
  );
};

/** What a shared link opens. */
export const ReceiveLink = ({ link }: { readonly link: string }): JSX.Element => {
  const read = useCallback(async () => (await withLibrary(() => import('../../share/codec.js'))).readLink(link), [link]);
  return <Received read={read} />;
};
