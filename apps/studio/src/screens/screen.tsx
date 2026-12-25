import type { JSX } from 'preact';
import { formatRoute, pageOf, type Route } from '../router.js';
import { BrandMark } from '../ui/brand-mark.js';

const UnknownPage = (): JSX.Element => (
  <p>
    Studio has no page at this address. The link may be incomplete. <a href={formatRoute({ page: 'library' })}>Open the Library</a>
  </p>
);

/** The screen of a route: for now its title. A screen that gets built replaces the title here with its own folder. */
export const Screen = ({ route }: { readonly route: Route }): JSX.Element => (
  <>
    <header class="title-row">
      <h1 tabIndex={-1}>{pageOf(route).title}</h1>
      {route.page === 'library' && <BrandMark />}
    </header>
    {route.page === 'unknown' && <UnknownPage />}
  </>
);
