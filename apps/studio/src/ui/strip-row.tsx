import type { ComponentChildren, JSX, RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { scrollToShow } from './strip.js';

interface StripRowProps {
  readonly role: 'tablist' | 'radiogroup';
  readonly label: string;
  /** When it changes, the chosen item is scrolled into view. */
  readonly chosen: string | undefined;
  readonly onKeyDown: (event: JSX.TargetedKeyboardEvent<HTMLDivElement>) => void;
  /** The items, each with the class `strip-item`. */
  readonly children: ComponentChildren;
}

/** Scrolls the row itself, never the page around it. */
const showInRow = (row: HTMLElement, item: HTMLElement): void => {
  row.scrollLeft = scrollToShow(
    { start: row.scrollLeft, width: row.clientWidth },
    { start: item.offsetLeft, width: item.offsetWidth },
  );
};

/** Scrolls the chosen item of a row into view whenever it changes. */
export const useChosenInView = (row: RefObject<HTMLElement>, chosen: string | undefined): void => {
  useEffect(() => {
    const item = row.current?.querySelector<HTMLElement>(':is([aria-selected="true"], label:has(:checked))');
    if (row.current && item) showInRow(row.current, item);
  }, [chosen]);
};

/** The row that tabs and the segmented switch have in common. When its items need more room than there is, tabs scroll and a switch wraps. */
export const StripRow = ({ role, label, chosen, onKeyDown, children }: StripRowProps): JSX.Element => {
  const row = useRef<HTMLDivElement>(null);
  useChosenInView(row, chosen);
  return (
    <div class="strip">
      <div ref={row} class="strip-items" role={role} aria-label={label} onKeyDown={onKeyDown}>{children}</div>
    </div>
  );
};
