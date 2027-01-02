import type { JSX } from 'preact';
import { Icon, type IconName } from './icon.js';

interface MarkProps {
  /** "Mine", "Shared with you", "Your copy of Hatha Beginner Flow". */
  readonly words: string;
  readonly icon?: IconName;
  /** `soft` among the facts below a title. */
  readonly tone?: 'plain' | 'soft';
}

/** Whose something is, or what it was made from. */
export const Mark = ({ words, icon, tone = 'plain' }: MarkProps): JSX.Element => (
  <span class={`mark mark-${tone}`}>{icon !== undefined && <Icon name={icon} />}<span>{words}</span></span>
);
