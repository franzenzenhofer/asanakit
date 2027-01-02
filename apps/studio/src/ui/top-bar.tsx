import { createContext, type ComponentChildren, type JSX } from 'preact';
import { useContext } from 'preact/hooks';
import { formatRoute, goBack, type KnownRoute, type Place, type Route } from '../router.js';
import { BrandMark } from './brand-mark.js';
import { IconButton } from './icon-button.js';
import { Icon } from './icon.js';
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

/** Where Back leads from a page that has it in this line, when nothing is behind it. The others have it in their own head until they are built anew. */
const parentOf = ({ route: { page } }: Shown): KnownRoute | undefined =>
  (['asana', 'asana-save', 'asana-share', 'asana-export'].includes(page) ? { page: 'asanas' } : undefined);

/** The first line of every screen. The logo leads Home, the icon at the right to the settings, and a laptop has the two places between them. */
export const TopBar = ({ children }: { readonly children?: ComponentChildren }): JSX.Element => {
  const shown = useContext(ShownRoute);
  const isWide = useWide();
  const parent = shown && parentOf(shown);
  return (
    <div class="top-bar">
      {parent !== undefined && <IconButton icon="back" label="Back" onClick={() => goBack(parent)} />}
      <a class="logo" href={formatRoute({ page: 'home' })}>
        <BrandMark />
        <span class="wordmark">asanakit</span>
      </a>
      {isWide && shown !== undefined && <Navigation route={shown.route} marked={shown.place} />}
      {children}
      <a class="settings-link" href={formatRoute({ page: 'settings' })} aria-label="Settings" aria-current={shown?.route.page === 'settings' ? 'page' : undefined}>
        <Icon name="settings" />
      </a>
    </div>
  );
};
