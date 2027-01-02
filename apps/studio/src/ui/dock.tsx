import type { ComponentChildren, JSX } from 'preact';

interface DockProps {
  /** Up to three round buttons, each with its word. */
  readonly children: ComponentChildren;
}

/** The commands of a page at the lower edge of the window, on a ground of their own. */
export const Dock = ({ children }: DockProps): JSX.Element => <div class="dock">{children}</div>;
