import type { JSX } from 'preact';
import { pressed } from './button.js';
import { Icon, type IconName } from './icon.js';

interface RoundButtonProps {
  readonly icon: IconName;
  /** It stands below the disc, always. */
  readonly word: string;
  readonly onClick: () => void;
  /** Disabled, but still holding the focus. The screen says what is missing. */
  readonly atLimit?: boolean;
}

const roundButton = (look: 'round-button main-button' | 'round-button') => ({ icon, word, onClick, atLimit = false }: RoundButtonProps): JSX.Element => (
  <button type="button" class={look} aria-disabled={atLimit} onClick={pressed(() => { if (!atLimit) onClick(); })}>
    <span class="round-disc"><Icon name={icon} /></span>
    <span>{word}</span>
  </button>
);

/** The one thing to do now, red and round with its word. At most one on a screen. */
export const MainButton = roundButton('round-button main-button');

/** What can be done beside it, or at the foot of a page that has no one next thing. */
export const SideButton = roundButton('round-button');
