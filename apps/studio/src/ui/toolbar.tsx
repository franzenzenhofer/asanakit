import type { ComponentChildren, JSX } from 'preact';
import { IconButton } from './icon-button.js';

interface ToolbarProps {
  readonly onBack: () => void;
  /** The commands of the object, at the right. */
  readonly children?: ComponentChildren;
}

/** The first line of a page that was opened from an object. Its title follows below. */
export const Toolbar = ({ onBack, children }: ToolbarProps): JSX.Element => (
  <div class="toolbar">
    <IconButton icon="back" label="Back" onClick={onBack} />
    <div class="toolbar-commands">{children}</div>
  </div>
);
