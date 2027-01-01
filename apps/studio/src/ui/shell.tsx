import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { pageOf, type Place, type Route } from '../router.js';
import { nameWindow } from './name-window.js';
import { Navigation } from './navigation.js';
import { useReturn } from './return-place.js';
import { ShownRoute, TopBar } from './top-bar.js';
import { useClearFocus } from './use-clear-focus.js';
import { useWide } from './use-wide.js';

interface ShellProps {
  readonly route: Route;
  /** The place of the navigation that is marked. */
  readonly place: Place | undefined;
  /** The screen of the route. Its `h1` takes the focus when the route changes, so it carries `tabIndex={-1}`. */
  readonly children: ComponentChildren;
}

/** The places themselves. What was opened from them has its own commands at the lower edge of a phone. */
const HAS_DOCK: ReadonlySet<Route['page']> = new Set(['library', 'my-work']);

/** The frame around every screen. Title of the document and focus follow the route. A screen that knows a better title says it with `nameWindow`. */
export const Shell = ({ route, place, children }: ShellProps): JSX.Element => {
  const main = useRef<HTMLElement>(null);
  const isWide = useWide();
  const shown = useMemo(() => ({ route, place }), [route, place]);
  useReturn(main, route);
  useClearFocus();

  // Before the effects of the screen, so that a better title of its own comes last.
  useLayoutEffect(() => {
    nameWindow(pageOf(route).title);
  }, [route]);

  return (
    <ShownRoute.Provider value={shown}>
      <div class="shell">
        <header><TopBar /></header>
        <main ref={main}>{children}</main>
        {!isWide && HAS_DOCK.has(route.page) && <Navigation route={route} marked={place} />}
      </div>
    </ShownRoute.Provider>
  );
};
