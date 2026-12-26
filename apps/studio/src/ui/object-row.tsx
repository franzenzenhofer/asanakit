import type { ComponentChildren, JSX, RefObject } from 'preact';

interface ObjectRowProps {
  /** A figure in the place `thumb`, or nothing where there is none to show: its room stays. */
  readonly cover: ComponentChildren;
  /** The place of the cover, for a caller that looks for the figure only when the row is near the screen. */
  readonly coverPlace?: RefObject<HTMLSpanElement>;
  /** The name, as a link that opens the object or as the check box that picks it. Its hit area is the whole row. */
  readonly name: ComponentChildren;
  /** Facts below the name, a line each. A link among them keeps an area of its own. */
  readonly children: ComponentChildren;
  /** What stands at the right: an icon, or a command. */
  readonly end?: ComponentChildren;
}

/** One asana or sheet in a list. Put it into a `<ul class="object-rows">`. */
export const ObjectRow = ({ cover, coverPlace, name, children, end }: ObjectRowProps): JSX.Element => (
  <li class="object-row">
    <span ref={coverPlace ?? null} class="object-cover">{cover}</span>
    <div class="object-words">
      {name}
      {children}
    </div>
    {end}
  </li>
);
