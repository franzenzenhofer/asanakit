import type { ComponentChildren, JSX } from 'preact';
import { Icon, type IconName } from './icon.js';

interface ButtonProps {
  /** `primary` is the one filled command of a screen. `destructive` offers Undo afterwards. `link` stands among links. */
  readonly kind?: 'primary' | 'secondary' | 'quiet' | 'destructive' | 'link';
  readonly onClick: () => void;
  readonly children: ComponentChildren;
  /** Before the words, which say the same: an icon alone is an `IconButton`. */
  readonly icon?: IconName;
  /** Say next to the button what is missing. */
  readonly disabled?: boolean;
  /** Disabled, but still holding the focus: Undo reaches its end under the finger that taps it. */
  readonly atLimit?: boolean;
  /** What a longer command says while it runs, such as "Preparing PDF". The button keeps room for both texts. */
  readonly busyLabel?: string;
  readonly busy?: boolean;
}

/** Runs the command and takes the focus: Safari gives a clicked button none, and a dialog returns it to its opener. */
export const pressed = (command: () => void) => (event: JSX.TargetedMouseEvent<HTMLButtonElement>): void => {
  // What was pressed is in view.
  event.currentTarget.focus({ preventScroll: true });
  command();
};

/** A busy button, and one at its limit, keeps the focus and ignores a press, so it is not `disabled`. */
export const Button = (props: ButtonProps): JSX.Element => {
  const { kind = 'secondary', onClick, children, icon, disabled = false, atLimit = false, busyLabel, busy = false } = props;
  return (
    <button
      type="button"
      class={`button button-${kind}`}
      disabled={disabled}
      aria-busy={busy}
      aria-disabled={busy || atLimit}
      data-limit={atLimit}
      onClick={pressed(() => {
        if (!busy && !atLimit) onClick();
      })}
    >
      <span class="button-label" data-shown={!busy || busyLabel === undefined}>{icon !== undefined && <Icon name={icon} />}{children}</span>
      {busyLabel !== undefined && <span class="button-label" data-shown={busy}>{busyLabel}</span>}
    </button>
  );
};
