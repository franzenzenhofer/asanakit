import type { ComponentChildren, JSX } from 'preact';

interface DockProps {
  /** What belongs to the commands and stands above them: how the last one ended. */
  readonly above?: ComponentChildren;
  /** Up to three round buttons, each with its word. */
  readonly children: ComponentChildren;
}

/** The commands of a page at the lower edge of the window, on a ground of their own. */
export const Dock = ({ above, children }: DockProps): JSX.Element => (
  <div class="dock">
    {above}
    <div class="dock-row">{children}</div>
  </div>
);
