import type { ComponentChildren, JSX } from 'preact';

interface CommandBarProps {
  /** While a command runs. */
  readonly isBusy?: boolean;
  /** Buttons, and the places of their messages, which stand above them. */
  readonly children: ComponentChildren;
}

/** The commands of a page at the lower edge of the window. They stay in reach however far somebody has scrolled. */
export const CommandBar = ({ isBusy = false, children }: CommandBarProps): JSX.Element => <div class="command-bar" aria-busy={isBusy}>{children}</div>;
