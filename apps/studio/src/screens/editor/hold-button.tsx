import type { JSX } from 'preact';

interface HoldButtonProps {
  readonly isHeld: boolean;
  readonly onHold: () => void;
  readonly onRelease: () => void;
}

type Handlers = JSX.HTMLAttributes<HTMLButtonElement>;

/** A finger or the mouse. */
const byPointer = ({ onHold, onRelease }: HoldButtonProps): Handlers => ({
  onPointerDown: ({ button, currentTarget, pointerId }): void => {
    if (button !== 0) return;
    // Then the end is told here, wherever the finger is by then.
    currentTarget.setPointerCapture(pointerId);
    onHold();
  },
  onPointerUp: onRelease,
  onPointerCancel: onRelease,
  // A long press opens a menu on Android, and the finger would be lost to it.
  onContextMenu: (event) => event.preventDefault(),
});

/** The space bar holds. Enter, and a screen reader, which cannot hold anything, switch with one press. */
const byKey = ({ isHeld, onHold, onRelease }: HoldButtonProps): Handlers => ({
  onKeyDown: ({ key }): void => {
    if (key === ' ') onHold();
  },
  onKeyUp: (event): void => {
    if (event.key !== ' ') return;
    // The browser would make a click of it.
    event.preventDefault();
    onRelease();
  },
  onClick: ({ detail }): void => {
    // Only a click that no pointer made has no count.
    if (detail !== 0) return;
    if (isHeld) onRelease();
    else onHold();
  },
});

/** Shows the original for as long as it is held. */
export const HoldButton = (props: HoldButtonProps): JSX.Element => (
  <button type="button" class="button button-secondary hold" aria-pressed={props.isHeld} onBlur={props.onRelease} {...byPointer(props)} {...byKey(props)}>
    Hold to see original
  </button>
);
