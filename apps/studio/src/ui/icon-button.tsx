import type { JSX } from 'preact';
import { pressed } from './button.js';
import { Icon, type IconName } from './icon.js';

interface IconButtonProps {
  readonly icon: IconName;
  /** The name a screen reader says. */
  readonly label: string;
  readonly onClick: () => void;
  /** Disabled, but still holding the focus: a stepper reaches its limit under the finger that taps it. */
  readonly atLimit?: boolean;
}

export const IconButton = ({ icon, label, onClick, atLimit = false }: IconButtonProps): JSX.Element => (
  <button
    type="button"
    class="icon-button"
    aria-label={label}
    aria-disabled={atLimit}
    onClick={pressed(() => {
      if (!atLimit) onClick();
    })}
  >
    <Icon name={icon} />
  </button>
);
