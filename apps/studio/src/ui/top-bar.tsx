import { createContext, type JSX } from 'preact';
import { useContext } from 'preact/hooks';
import { formatRoute, type Place, type Route } from '../router.js';
import { BrandMark } from './brand-mark.js';
import { Navigation } from './navigation.js';
import { useWide } from './use-wide.js';

/** What is on the screen, for the bars around it. */
export interface Shown {
  readonly route: Route;
  /** The place that the route belongs to, from `placeOf`. */
  readonly place: Place | undefined;
}

/** From the shell: a dialog lies over the page with its bar, so it has one of its own. */
export const ShownRoute = createContext<Shown | undefined>(undefined);

/** The first line of every screen. The logo leads Home, and a laptop has the two places beside it. */
export const TopBar = (): JSX.Element => {
  const shown = useContext(ShownRoute);
  const isWide = useWide();
  return (
    <div class="top-bar">
      <a class="logo" href={formatRoute({ page: 'my-work' })}>
        <BrandMark />
        <span class="wordmark">asanakit</span>
      </a>
      {isWide && shown !== undefined && <Navigation route={shown.route} marked={shown.place} />}
    </div>
  );
};
