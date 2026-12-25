import type { ComponentChildren, JSX } from 'preact';
import { Icon } from './icon.js';

interface DisclosureProps {
  readonly label: string;
  readonly open: boolean;
  /** Somebody opened or closed it: the caller turns `open` around. */
  readonly onToggle: () => void;
  readonly children: ComponentChildren;
}

/** The browser also reports a toggle when the page itself sets `open`, and that one is no news for the caller. */
export const Disclosure = ({ label, open, onToggle, children }: DisclosureProps): JSX.Element => (
  <details class="disclosure" open={open} onToggle={(event) => event.currentTarget.open !== open && onToggle()}>
    <summary>
      {label}
      <Icon name={open ? 'shut' : 'open'} />
    </summary>
    <div class="disclosure-content">{children}</div>
  </details>
);
