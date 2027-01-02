import type { JSX } from 'preact';
import { IconButton } from './icon-button.js';

interface TaskBarProps {
  /** What is done here, or how far it is. A screen reader hears when it changes. */
  readonly title: string;
  readonly onClose: () => void;
}

/** The first line of a task: the way out, and its title. It takes the place of the bar with the logo. A `status` in the heading would take its name away. */
export const TaskBar = ({ title, onClose }: TaskBarProps): JSX.Element => (
  <div class="task-bar">
    <IconButton icon="close" label="Close" onClick={onClose} />
    <h1 tabIndex={-1} aria-live="polite">{title}</h1>
  </div>
);
