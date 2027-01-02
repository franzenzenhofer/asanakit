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
  /** What a screen reader says after the word. */
  readonly more?: string | undefined;
}

const Words = ({ word, more }: Pick<RoundButtonProps, 'word' | 'more'>): JSX.Element => <span>{word}{more !== undefined && <span class="visually-hidden">{more}</span>}</span>;

interface PlainButtonProps extends RoundButtonProps {
  readonly look: string;
}

const PlainButton = ({ look, icon, word, onClick, atLimit = false, more }: PlainButtonProps): JSX.Element => (
  <button type="button" class={look} aria-disabled={atLimit} onClick={pressed(() => { if (!atLimit) onClick(); })}>
    <span class="round-disc"><Icon name={icon} /></span>
    <Words word={word} more={more} />
  </button>
);

interface MainButtonProps extends RoundButtonProps {
  /** What it does is done: it is white, with the icon in red. It is the same button all the time, so it keeps the focus. */
  readonly isDone?: boolean;
}

/** The one thing to do now, red and round with its word. At most one on a screen. */
export const MainButton = ({ isDone = false, ...button }: MainButtonProps): JSX.Element => (
  <PlainButton {...button} look={isDone ? 'round-button main-button done-button' : 'round-button main-button'} />
);

/** What can be done beside it, or at the foot of a page that has no one next thing. */
export const SideButton = (button: RoundButtonProps): JSX.Element => <PlainButton {...button} look="round-button" />;

interface SwitchButtonProps extends RoundButtonProps {
  readonly isOn: boolean;
}

/** One way to look at what is on the screen, on or off. */
export const SwitchButton = ({ icon, word, more, isOn, atLimit = false, onClick }: SwitchButtonProps): JSX.Element => (
  <button type="button" class="round-button switch-button" aria-pressed={isOn} aria-disabled={atLimit} onClick={pressed(() => { if (!atLimit) onClick(); })}>
    <span class="round-disc"><Icon name={icon} /></span>
    <Words word={word} more={more} />
  </button>
);
