import type { JSX } from 'preact';
import { formatRoute, pageOf, type Route } from '../router.js';
import { MessagePlace } from '../ui/message.js';
import type { AsanaRoute } from './asana/asana-dialog.js';
import { AsanaView } from './asana/asana-view.js';
import { isBuilder } from './builder/builder-route.js';
import { SheetBuilder } from './builder/sheet-builder.js';
import { AsanaEditor } from './editor/asana-editor.js';
import { Library } from './library/library.js';
import { MyWork } from './my-work/my-work.js';
import { RecentlyDeleted } from './my-work/recently-deleted.js';
import { OriginView } from './origin/origin-view.js';
import { PrintPreview } from './print/print-preview.js';
import { Import } from './receive/import.js';
import { ReceiveLink } from './receive/received.js';
import { SheetView } from './sheet/sheet-view.js';
import { OTHER_DRAWING } from './words.js';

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

const OtherDrawing = ({ id }: { readonly id: string }): JSX.Element => (
  <>
    <MessagePlace message={{ text: OTHER_DRAWING, tone: 'done', actions: [] }} />
    <AsanaView key={id} route={{ page: 'asana', id }} />
  </>
);

type SheetRoute = Extract<Route, { readonly page: 'sheet' | 'sheet-share' }>;

/** A page with a dialog over it is still that page. */
const isAsana = (route: Route): route is AsanaRoute => ['asana', 'asana-share', 'asana-export'].includes(route.page);
const isSheet = (route: Route): route is SheetRoute => ['sheet', 'sheet-share'].includes(route.page);

/** The pages about what an asana or a sheet was made from. */
const TrailScreen = ({ route }: { readonly route: Route }): JSX.Element => {
  if (route.page === 'asana-origin') return <OriginView key={`asana ${route.id}`} kind="pose" id={route.id} />;
  if (route.page === 'sheet-origin') return <OriginView key={`sheet ${route.id}`} kind="sheet" id={route.id} />;
  return <TitleOnly route={route} />;
};

/** The pages that are not about one object. */
const PLAIN_SCREENS: Partial<Record<Route['page'], () => JSX.Element>> = { library: Library, 'my-work': MyWork, deleted: RecentlyDeleted, import: Import };

/** The screen of a route. A screen that gets built has a folder of its own and its line here. */
export const Screen = ({ route }: { readonly route: Route }): JSX.Element => {
  const Plain = PLAIN_SCREENS[route.page];
  if (Plain !== undefined) return <Plain />;
  if (isAsana(route)) return <AsanaView key={route.id} route={route} />;
  if (route.page === 'asana-other') return <OtherDrawing id={route.id} />;
  // Another sheet is another screen: nothing of the one before stays, and the lock on the display goes with it.
  if (isSheet(route)) return <SheetView key={route.id} id={route.id} isSharing={route.page === 'sheet-share'} />;
  if (route.page === 'sheet-print') return <PrintPreview key={route.id} id={route.id} />;
  // These two go on when their work gets another id, so they look at the id themselves.
  if (route.page === 'asana-editor') return <AsanaEditor route={route} />;
  if (isBuilder(route)) return <SheetBuilder route={route} />;
  if (route.page === 'receive') return <ReceiveLink key={route.data} link={formatRoute(route)} />;
  return <TrailScreen route={route} />;
};
