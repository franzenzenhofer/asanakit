import type { ComponentChildren, JSX } from 'preact';
import { MessagePlace, type Message } from '../../ui/message.js';
import { justMade } from '../sheet/use-make-own.js';
import type { Deed } from './use-sections.js';
import { MADE, movedWords, unsavedWords } from './words.js';
import type { OpenWork } from './workbench.js';

interface Notice {
  readonly message: Message;
  readonly onDismiss?: () => void;
}

interface NoticesProps {
  readonly work: OpenWork;
  readonly deed: Deed | undefined;
  /** The move that somebody has read about. */
  readonly seenMove: unknown;
  readonly onSeenMove: () => void;
}

/** What is lost without help comes first, then what somebody has just done, then what happened by itself. */
const noticeOf = ({ work: { bench: { session }, state }, deed, seenMove, onSeenMove }: NoticesProps): Notice | undefined => {
  const { document, fault, moved } = state;
  if (fault !== undefined) return { message: { text: unsavedWords(fault), tone: 'error', actions: [{ label: 'Retry', run: () => void session.save() }] } };
  if (deed?.document === document) {
    return { message: { text: deed.text, tone: 'done', actions: [{ label: 'Undo', run: () => session.undo() }] } };
  }
  if (moved !== undefined && moved !== seenMove) return { message: { text: movedWords(moved, document.name), tone: 'done', actions: [] }, onDismiss: onSeenMove };
  if (justMade.value !== document.id) return undefined;
  return { message: { text: MADE, tone: 'done', actions: [] }, onDismiss: (): void => { justMade.value = undefined; } };
};

/** Always in view at the end of the list: what there is to say about the sheet, and the command that adds to it. */
export const BuilderBar = ({ children, ...notices }: NoticesProps & { readonly children?: ComponentChildren }): JSX.Element => {
  const notice = noticeOf(notices);
  return (
    <div class="builder-bar">
      <MessagePlace message={notice?.message} {...(notice?.onDismiss === undefined ? {} : { onDismiss: notice.onDismiss })} />
      {children}
    </div>
  );
};
