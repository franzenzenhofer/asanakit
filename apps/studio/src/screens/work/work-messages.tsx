import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { DocumentKind } from '../../engine/documents.js';
import type { Session, SessionState } from '../../store/session.js';
import { MessagePlace, type Message } from '../../ui/message.js';
import { forgetCopy, untouchedCopy } from '../sheet/use-make-own.js';
import { madeWords, movedWords, unsavedWords } from './words.js';

interface Notice {
  readonly message: Message;
  readonly onDismiss?: () => void;
}

interface WorkMessagesProps<Kind extends DocumentKind> {
  readonly session: Session<Kind>;
  readonly state: SessionState<Kind>;
  /** What somebody has just done, with its Undo. */
  readonly deed?: Message | undefined;
  /** The move that somebody has read about. */
  readonly seenMove: unknown;
  readonly onSeenMove: () => void;
}

/** What is lost without help comes first, then what somebody has just done, then what happened by itself. */
const noticeOf = <Kind extends DocumentKind>({ session, state, deed, seenMove, onSeenMove }: WorkMessagesProps<Kind>): Notice | undefined => {
  const { document, fault, moved } = state;
  if (fault !== undefined) return { message: { text: unsavedWords(fault), tone: 'error', actions: [{ label: 'Retry', run: () => void session.save() }] } };
  if (deed !== undefined) return { message: deed };
  if (moved !== undefined && moved !== seenMove) return { message: { text: movedWords(moved, document), tone: 'done', actions: [] }, onDismiss: onSeenMove };
  if (untouchedCopy.value !== document.id) return undefined;
  return { message: { text: madeWords(document.kind), tone: 'done', actions: [] }, onDismiss: () => forgetCopy(document.id) };
};

/** What there is to say about the work, one thing at a time. */
export const WorkMessages = <Kind extends DocumentKind>(props: WorkMessagesProps<Kind>): JSX.Element => {
  const notice = noticeOf(props);
  return <MessagePlace message={notice?.message} {...(notice?.onDismiss === undefined ? {} : { onDismiss: notice.onDismiss })} />;
};

/** The same for a screen on which nothing is done that needs a message of its own. */
export const QuietMessages = <Kind extends DocumentKind>(props: Pick<WorkMessagesProps<Kind>, 'session' | 'state'>): JSX.Element => {
  const [seenMove, setSeenMove] = useState<unknown>();
  return <WorkMessages {...props} seenMove={seenMove} onSeenMove={() => setSeenMove(props.state.moved)} />;
};
