import type { JSX } from 'preact';
import { formatRoute, pageOf, type Place, type Route } from '../router.js';
import { BrandMark } from './brand-mark.js';

const PLACES: readonly Place[] = ['library', 'my-work'];

/** `aria-current` of a place: "page" on its own page, "true" while something opened from it is shown. */
export const currentMark = (route: Route, place: Place): 'page' | 'true' | undefined => {
  if (route.page === place) return 'page';
  return pageOf(route).place === place ? 'true' : undefined;
};

/** The way between the two places: a dock at the bottom of a phone, a rail at the left of a laptop. */
export const Navigation = ({ route }: { readonly route: Route }): JSX.Element => (
  <nav class="navigation" aria-label="Main">
    <div class="wordmark">
      <BrandMark />
      asanakit Studio
    </div>
    {PLACES.map((place) => (
      <a key={place} href={formatRoute({ page: place })} aria-current={currentMark(route, place)}>
        {pageOf({ page: place }).title}
      </a>
    ))}
  </nav>
);
