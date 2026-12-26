import type { JSX, RefObject } from 'preact';
import { Button } from './button.js';

interface SkipProps {
  readonly label: string;
  /** What takes the focus. It carries `tabIndex={-1}`. */
  readonly to: RefObject<HTMLElement>;
}

/**
 * The way past a long list for whoever goes with the Tab key. It is in view only while it has the focus. The address says which page
 * is open, so this is no link with a `#` of its own.
 */
export const Skip = ({ label, to }: SkipProps): JSX.Element => (
  <div class="skip"><Button kind="link" onClick={() => to.current?.focus()}>{label}</Button></div>
);
