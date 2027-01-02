import type { JSX } from 'preact';
import { MessagePlace, type Message } from '../../ui/message.js';
import { UNDONE } from '../save/words.js';
import type { EditedAsana } from './panel.js';
import type { DraftSaving } from './use-draft-saving.js';
import { draftFaultWords, TEXT_NOT_FINISHED } from './words.js';

interface DraftMessagesProps extends EditedAsana {
  readonly saving: DraftSaving;
  /** Takes "Discard changes" back. Undefined when nothing was discarded. */
  readonly undoDiscard: (() => void) | undefined;
  /** The message about the discarded changes goes. */
  readonly onSeen: () => void;
}

interface Notice {
  readonly message: Message;
  readonly onDismiss?: () => void;
}

/** Another tab has changed or ended the draft, so writing it again and again does not help. */
const IN_ANOTHER_TAB: ReadonlySet<string> = new Set(['changed-elsewhere', 'gone', 'taken']);

const faultOf = ({ session, state: { fault } }: EditedAsana): Notice | undefined => {
  if (fault === undefined) return undefined;
  const way = IN_ANOTHER_TAB.has(fault.code)
    ? { label: 'Keep this one', run: (): void => void session.keepMine() } : { label: 'Retry', run: (): void => void session.save() };
  return { message: { text: draftFaultWords(fault), tone: 'error', actions: [way] } };
};

/** What is lost without help comes first, then what somebody has just done. */
const noticeOf = (props: DraftMessagesProps): Notice | undefined => {
  const { state: { isChanged }, saving: { now, isHeldByText, forgetHold }, undoDiscard, onSeen } = props;
  const fault = faultOf(props);
  if (fault !== undefined) return fault;
  if (isHeldByText) return { message: { text: TEXT_NOT_FINISHED, tone: 'warning', actions: [] }, onDismiss: forgetHold };
  // What was saved before a change says nothing about the draft, but an Undo of a Save brings the draft back and says so.
  if (isChanged) return now.message?.text === UNDONE ? { message: now.message, onDismiss: now.dismiss } : undefined;
  // A Save after "Discard changes" is the later of the two: the discard has taken every earlier message away.
  if (now.message !== undefined) return { message: now.message, onDismiss: now.dismiss };
  if (undoDiscard !== undefined) {
    const undo = (): void => { undoDiscard(); onSeen(); };
    return { message: { text: 'Changes discarded.', tone: 'done', actions: [{ label: 'Undo', run: undo }] }, onDismiss: onSeen };
  }
  return undefined;
};

/** What there is to say about the draft, one thing at a time. */
export const DraftMessages = (props: DraftMessagesProps): JSX.Element => {
  const notice = noticeOf(props);
  return <MessagePlace message={notice?.message} {...(notice?.onDismiss === undefined ? {} : { onDismiss: notice.onDismiss })} />;
};
