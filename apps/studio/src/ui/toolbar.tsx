import type { ComponentChildren, JSX } from 'preact';
import { IconButton } from './icon-button.js';

interface ToolbarProps {
  readonly onBack: () => void;
  /** What stands beside the arrow on a laptop: the title of the object, and where it comes from. */
  readonly lead?: ComponentChildren;
  /** The commands of the object, at the right. */
  readonly children?: ComponentChildren;
}

/** The first line of a page that was opened from an object. On a phone its title follows below. */
export const Toolbar = ({ onBack, lead, children }: ToolbarProps): JSX.Element => (
  <div class="toolbar">
    <IconButton icon="back" label="Back" onClick={onBack} />
    {lead !== undefined && <div class="toolbar-lead">{lead}</div>}
    <div class="toolbar-commands">{children}</div>
  </div>
);
