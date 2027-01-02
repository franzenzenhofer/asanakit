import type { ComponentChildren, JSX } from 'preact';
import { formatRoute, pageOf, type Place, type Route } from '../router.js';
import { Icon } from './icon.js';
import { currentMark } from './navigation.js';

interface TabBarProps {
  readonly route: Route;
  /** The place that the route belongs to, from `placeOf`. */
  readonly marked: Place | undefined;
  /** The main button, in the middle. */
  readonly children: ComponentChildren;
}

const Tab = ({ place, route, marked }: Omit<TabBarProps, 'children'> & { readonly place: Place }): JSX.Element => (
  <a class="tab" href={formatRoute({ page: place })} aria-current={currentMark(route, place, marked)}>
    <Icon name={place} />
    <span>{pageOf({ page: place }).title}</span>
  </a>
);

/** At the lower edge of a phone: the two places, and what can be begun from both. */
export const TabBar = ({ children, ...shown }: TabBarProps): JSX.Element => (
  <nav class="tab-bar" aria-label="Main">
    <Tab place="home" {...shown} />
    {children}
    <Tab place="asanas" {...shown} />
  </nav>
);
