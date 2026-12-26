import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { pageOf, type Place, type Route } from '../router.js';
import { nameWindow } from './name-window.js';
import { Navigation } from './navigation.js';
import { useReturn } from './return-place.js';
import { useClearFocus } from './use-clear-focus.js';

interface ShellProps {
  readonly route: Route;
  /** The place of the navigation that is marked. */
  readonly place: Place | undefined;
  /** The screen of the route. Its `h1` takes the focus when the route changes, so it carries `tabIndex={-1}`. */
  readonly children: ComponentChildren;
}

/** The frame around every screen. Title of the document and focus follow the route. A screen that knows a better title says it with `nameWindow`. */
export const Shell = ({ route, place, children }: ShellProps): JSX.Element => {
  const main = useRef<HTMLElement>(null);
  useReturn(main, route);
  useClearFocus();

  // Before the effects of the screen, so that a better title of its own comes last.
  useLayoutEffect(() => {
    nameWindow(pageOf(route).title);
  }, [route]);

  return (
    <div class="shell">
      <Navigation route={route} marked={place} />
      <main ref={main}>{children}</main>
    </div>
  );
};
