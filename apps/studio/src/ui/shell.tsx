import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { pageOf, type Place, type Route } from '../router.js';
import { nameWindow } from './name-window.js';
import { useReturn } from './return-place.js';
import { TabBar } from './tab-bar.js';
import { ShownRoute, TopBar } from './top-bar.js';
import { useClearFocus } from './use-clear-focus.js';
import { useWide } from './use-wide.js';

interface ShellProps {
  readonly route: Route;
  /** The place of the navigation that is marked. */
  readonly place: Place | undefined;
  /** What can be begun from the two places: between them on a phone, and in the first line on a laptop. */
  readonly newSheet: ComponentChildren;
  /** The screen of the route. Its `h1` takes the focus when the route changes, so it carries `tabIndex={-1}`. */
  readonly children: ComponentChildren;
}

/** The places themselves. What was opened from them has its own commands at the lower edge of a phone. */
const HAS_TABS: ReadonlySet<Route['page']> = new Set(['home', 'asanas']);

/** The frame around every screen. Title of the document and focus follow the route. A screen that knows a better title says it with `nameWindow`. */
export const Shell = ({ route, place, newSheet, children }: ShellProps): JSX.Element => {
  const main = useRef<HTMLElement>(null);
  const isWide = useWide();
  const shown = useMemo(() => ({ route, place }), [route, place]);
  useReturn(main, route);
  useClearFocus();

  // Before the effects of the screen, so that a better title of its own comes last.
  useLayoutEffect(() => {
    nameWindow(pageOf(route).title);
  }, [route]);

  const hasTabs = HAS_TABS.has(route.page);
  return (
    <ShownRoute.Provider value={shown}>
      <div class="shell">
        <header data-stays={hasTabs}><TopBar>{isWide && hasTabs && newSheet}</TopBar></header>
        <main ref={main}>{children}</main>
        {!isWide && hasTabs && <TabBar route={route} marked={place}>{newSheet}</TabBar>}
      </div>
    </ShownRoute.Provider>
  );
};
