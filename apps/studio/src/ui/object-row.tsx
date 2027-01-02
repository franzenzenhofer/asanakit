import type { ComponentChildren, JSX, RefObject } from 'preact';

interface ObjectRowProps {
  /** What stands at the left of the cover: a handle to drag the row by. */
  readonly start?: ComponentChildren;
  /** A figure in the place `thumb`, or `sample` in a list with the class `step-rows`, or nothing where there is none to show: its room stays. */
  readonly cover: ComponentChildren;
  /** The place of the cover, for a caller that looks for the figure only when the row is near the screen. */
  readonly coverPlace?: RefObject<HTMLSpanElement>;
  /** The name, as a link or a button that opens the object or as the check box that picks it. Its hit area is the whole row. */
  readonly name: ComponentChildren;
  /** Facts below the name, a line each. A link among them keeps an area of its own. */
  readonly children: ComponentChildren;
  /** What stands at the right: an icon, or a command. */
  readonly end?: ComponentChildren;
  /** What the name opens in the row itself, as wide as the row. */
  readonly below?: ComponentChildren;
}

/**
 * One asana or sheet in a list. The cover stands before the name and is heard after it, because the first figure of a sheet has
 * the name of an asana. Put it into a `<ul class="object-rows">`.
 */
export const ObjectRow = ({ start, cover, coverPlace, name, children, end, below }: ObjectRowProps): JSX.Element => (
  <li class="card object-row">
    {start}
    <div class="object-words">
      {name}
      {children}
    </div>
    <span ref={coverPlace ?? null} class="object-cover">{cover}</span>
    {end}
    {below !== undefined && <div class="object-below">{below}</div>}
  </li>
);
