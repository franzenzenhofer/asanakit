import type { JSX } from 'preact';
import { formatRoute, pageOf, type Route } from '../router.js';
import { BrandMark } from '../ui/brand-mark.js';
import { MyWork } from './my-work/my-work.js';
import { RecentlyDeleted } from './my-work/recently-deleted.js';

const UnknownPage = (): JSX.Element => (
  <p>
    Studio has no page at this address. The link may be incomplete. <a href={formatRoute({ page: 'library' })}>Open the Library</a>
  </p>
);

/** A page whose screen is not built yet shows its title and nothing else. */
const TitleOnly = ({ route }: { readonly route: Route }): JSX.Element => (
  <>
    <header class="title-row">
      <h1 tabIndex={-1}>{pageOf(route).title}</h1>
      {route.page === 'library' && <BrandMark />}
    </header>
    {route.page === 'unknown' && <UnknownPage />}
  </>
);

/** The screen of a route. A screen that gets built has a folder of its own and its line here. */
export const Screen = ({ route }: { readonly route: Route }): JSX.Element => {
  if (route.page === 'my-work') return <MyWork />;
  if (route.page === 'deleted') return <RecentlyDeleted />;
  return <TitleOnly route={route} />;
};
