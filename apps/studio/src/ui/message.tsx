import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Button } from './button.js';
import { IconButton } from './icon-button.js';
import { Icon, type IconName } from './icon.js';

interface MessageAction {
  /** For a command that stays the same one while its label changes, so that it keeps the focus. */
  readonly id?: string;
  readonly label: string;
  readonly run: () => void;
  /** For a moment it cannot be used, and it keeps its place meanwhile. */
  readonly busy?: boolean;
}

export interface Message {
  /** Names the object: "Tuesday beginners deleted" */
  readonly text: string;
  /** `done` reports a change, `decision` asks for one, `warning` says what is not right and stops nothing, `error` says what failed. */
  readonly tone: 'done' | 'decision' | 'warning' | 'error';
  /** What the teacher can do about it: Undo, Retry, Back up now. */
  readonly actions: readonly MessageAction[];
}

interface SignProps {
  readonly icon?: IconName;
}

/** What kind of message it is, before a word of it is read. A question needs none. */
const SIGNS: Readonly<Record<Message['tone'], SignProps>> = { done: { icon: 'check' }, decision: {}, warning: { icon: 'notice' }, error: { icon: 'notice' } };

const Sign = ({ icon }: SignProps): JSX.Element | null => (icon === undefined ? null : <Icon name={icon} />);

interface MessagePlaceProps {
  /** One at a time: the next message takes the place of the one before. */
  readonly message: Message | undefined;
  /** Without it the message has no Close and stays until its cause is gone. */
  readonly onDismiss?: () => void;
}

/**
 * The place of messages, next to what they are about. It is always on the page, because a screen reader announces only
 * what appears inside a region it knows. No clock takes a message away, so Undo is there for as long as it is needed.
 */
export const MessagePlace = ({ message, onDismiss }: MessagePlaceProps): JSX.Element => {
  const place = useRef<HTMLDivElement>(null);
  const wasUsed = useRef(false);

  // The pressed button goes away, at once or when its work is done. The focus stays here instead of falling to the top of the page.
  useEffect(() => {
    if (!wasUsed.current || place.current?.contains(document.activeElement)) return;
    wasUsed.current = false;
    if (document.activeElement === document.body) place.current?.focus();
  });

  const use = (action: () => void) => (): void => {
    wasUsed.current = true;
    action();
  };

  const line = message && (
    <div class={`message message-${message.tone}`}>
      <Sign {...SIGNS[message.tone]} />
      <p>{message.text}</p>
      {message.actions.map(({ label, run, id = label, busy = false }) => (
        <Button key={id} kind="quiet" busy={busy} onClick={use(run)}>{label}</Button>
      ))}
      {onDismiss && <IconButton icon="close" label="Close message" onClick={use(onDismiss)} />}
    </div>
  );
  const isError = message?.tone === 'error';

  return (
    <div ref={place} class="message-place" tabIndex={-1}>
      <div role="status">{!isError && line}</div>
      <div role="alert">{isError && line}</div>
    </div>
  );
};
