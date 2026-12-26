import type { JSX } from 'preact';
import { formatRoute, pageOf, type Route } from '../router.js';
import { AsanaView } from './asana/asana-view.js';
import { SheetBuilder } from './builder/sheet-builder.js';
import { Library } from './library/library.js';
import { MyWork } from './my-work/my-work.js';
import { RecentlyDeleted } from './my-work/recently-deleted.js';
import { PrintPreview } from './print/print-preview.js';
import { Import } from './receive/import.js';
import { ReceiveLink } from './receive/received.js';
import { SheetView } from './sheet/sheet-view.js';

const UnknownPage = (): JSX.Element => (
  <p>
    Studio has no page at this address. The link may be incomplete. <a href={formatRoute({ page: 'library' })}>Open the Library</a>
  </p>
);

/** A page whose screen is not built yet shows its title and nothing else. */
const TitleOnly = ({ route }: { readonly route: Route }): JSX.Element => (
  <>
    <h1 tabIndex={-1}>{pageOf(route).title}</h1>
    {route.page === 'unknown' && <UnknownPage />}
  </>
);

/** The screen of a route. A screen that gets built has a folder of its own and its line here. */
export const Screen = ({ route }: { readonly route: Route }): JSX.Element => {
  if (route.page === 'library') return <Library />;
  if (route.page === 'asana') return <AsanaView key={route.id} id={route.id} />;
  if (route.page === 'my-work') return <MyWork />;
  if (route.page === 'deleted') return <RecentlyDeleted />;
  // Another sheet is another screen: nothing of the one before stays, and the lock on the display goes with it.
  if (route.page === 'sheet' || route.page === 'sheet-share') return <SheetView key={route.id} id={route.id} isSharing={route.page === 'sheet-share'} />;
  if (route.page === 'sheet-print') return <PrintPreview key={route.id} id={route.id} />;
  // It goes on when its sheet gets another id, so it looks at the id itself.
  if (route.page === 'sheet-builder' || route.page === 'sheet-add') return <SheetBuilder route={route} />;
  if (route.page === 'receive') return <ReceiveLink key={route.data} link={formatRoute(route)} />;
  if (route.page === 'import') return <Import />;
  return <TitleOnly route={route} />;
};
