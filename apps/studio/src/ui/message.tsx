import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Button } from './button.js';
import { IconButton } from './icon-button.js';

export interface Message {
  /** Names the object: "Tuesday beginners is in Recently deleted." */
  readonly text: string;
  /** `done` reports a change, `decision` asks for one, `error` says what failed. */
  readonly tone: 'done' | 'decision' | 'error';
  /** What the teacher can do about it: Undo, Retry, Back up now. */
  readonly actions: readonly { readonly label: string; readonly run: () => void }[];
}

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

  // The pressed button goes away with its message. The focus stays here instead of falling to the top of the page.
  useEffect(() => {
    if (message === undefined && wasUsed.current) place.current?.focus();
    wasUsed.current = false;
  }, [message]);

  const use = (action: () => void) => (): void => {
    wasUsed.current = true;
    action();
  };

  const line = message && (
    <div class={`message message-${message.tone}`}>
      <p>{message.text}</p>
      {message.actions.map(({ label, run }) => (
        <Button key={label} kind="quiet" onClick={use(run)}>{label}</Button>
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
