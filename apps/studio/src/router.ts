import { signal, type ReadonlySignal } from '@preact/signals';

/** The two places of the navigation. Every other page is opened from an object or from one of them. */
export type Place = 'library' | 'my-work';

interface Page {
  readonly path: string;
  readonly title: string;
  readonly place: Place;
}

const PLAIN_PAGES = {
  library: { path: 'library', title: 'Library', place: 'library' },
  'my-work': { path: 'my-work', title: 'My work', place: 'my-work' },
  deleted: { path: 'my-work/deleted', title: 'Recently deleted', place: 'my-work' },
  settings: { path: 'settings', title: 'Settings', place: 'my-work' },
  import: { path: 'import', title: 'Import', place: 'my-work' },
} as const satisfies Record<string, Page>;

/** Pages of one asana, sheet or collection. `:id` stands for its id. */
const OBJECT_PAGES = {
  asana: { path: 'asana/:id', title: 'Asana', place: 'library' },
  'asana-editor': { path: 'asana/:id/edit', title: 'Edit asana', place: 'my-work' },
  'asana-origin': { path: 'asana/:id/origin', title: 'Origin', place: 'my-work' },
  /** The page Origin too, from its earlier versions on. */
  'asana-versions': { path: 'asana/:id/versions', title: 'Earlier versions', place: 'my-work' },
  'asana-review': { path: 'asana/:id/review', title: 'Newer drawing', place: 'my-work' },
  'asana-other': { path: 'asana/:id/other-drawing', title: 'Asana', place: 'library' },
  'asana-share': { path: 'asana/:id/share', title: 'Share', place: 'library' },
  'asana-export': { path: 'asana/:id/export', title: 'Export', place: 'library' },
  sheet: { path: 'sheet/:id', title: 'Sheet', place: 'library' },
  'sheet-builder': { path: 'sheet/:id/edit', title: 'Edit sheet', place: 'my-work' },
  'sheet-add': { path: 'sheet/:id/edit/add', title: 'Add asanas', place: 'my-work' },
  /** An asana that is changed inside the sheet, by the step that shows it. */
  'sheet-asana': { path: 'sheet/:id/edit/asana/:step', title: 'Change an asana', place: 'my-work' },
  'sheet-insert': { path: 'sheet/:id/edit/insert', title: 'Insert from a sheet', place: 'my-work' },
  'sheet-edit-share': { path: 'sheet/:id/edit/share', title: 'Share', place: 'my-work' },
  'sheet-origin': { path: 'sheet/:id/origin', title: 'Origin', place: 'my-work' },
  'sheet-versions': { path: 'sheet/:id/versions', title: 'Earlier versions', place: 'my-work' },
  'sheet-review': { path: 'sheet/:id/review', title: 'Newer drawings', place: 'my-work' },
  'sheet-share': { path: 'sheet/:id/share', title: 'Share', place: 'library' },
  'sheet-print': { path: 'sheet/:id/print', title: 'Print preview', place: 'library' },
  collection: { path: 'collection/:id', title: 'Collection', place: 'my-work' },
  'collection-edit': { path: 'collection/:id/edit', title: 'Edit collection', place: 'my-work' },
  'collection-add': { path: 'collection/:id/edit/add', title: 'Add sheets and asanas', place: 'my-work' },
  'collection-share': { path: 'collection/:id/share', title: 'Share', place: 'my-work' },
} as const satisfies Record<string, Page>;

/** The tabs of My work, as its address names them. */
const WORK_TABS = ['sheets', 'asanas', 'collections'] as const;

export type WorkTab = typeof WORK_TABS[number];

/** Without a tab nobody has chosen one yet. */
interface WorkRoute {
  readonly page: 'my-work';
  readonly tab?: WorkTab;
}

type PlainPage = keyof typeof PLAIN_PAGES;
type ObjectPage = keyof typeof OBJECT_PAGES;

/** What a shared link opens. Its data stays as it came: only the codec can say what is wrong with it. */
const RECEIVE = '#/i/';

/** The numbers are indexes, counted from 0. In the address both begin with 1, as on paper. */
interface StepRoute {
  readonly page: 'sheet-asana';
  readonly id: string;
  readonly section: number;
  readonly step: number;
}

type WholeObjectPage = Exclude<ObjectPage, StepRoute['page']>;

export type KnownRoute =
  | { [P in Exclude<PlainPage, WorkRoute['page']>]: { readonly page: P } }[Exclude<PlainPage, WorkRoute['page']>]
  | WorkRoute
  | { [P in WholeObjectPage]: { readonly page: P; readonly id: string } }[WholeObjectPage]
  | StepRoute
  | { readonly page: 'receive'; readonly data: string };

export type Route = KnownRoute | { readonly page: 'unknown'; readonly address: string };

const plainPages = Object.keys(PLAIN_PAGES) as PlainPage[];
const objectPages = (Object.keys(OBJECT_PAGES) as ObjectPage[]).filter((page) => page !== 'sheet-asana');

/** Undefined when the text is empty or no valid percent encoding. */
const decodeId = (text: string): string | undefined => {
  try {
    return decodeURIComponent(text) || undefined;
  } catch {
    return undefined;
  }
};

const parseObjectPage = (path: string): KnownRoute | undefined => {
  const [kind, encoded = '', ...rest] = path.split('/');
  const pattern = [kind, ':id', ...rest].join('/');
  const page = objectPages.find((name) => OBJECT_PAGES[name].path === pattern);
  const id = decodeId(encoded);
  return page === undefined || id === undefined ? undefined : { page, id };
};

const STEP_ADDRESS = /^sheet\/([^/]+)\/edit\/asana\/([1-9]\d*)-([1-9]\d*)$/;

const parseStepPage = (path: string): KnownRoute | undefined => {
  const [, encoded = '', section, step] = STEP_ADDRESS.exec(path) ?? [];
  const id = decodeId(encoded);
  return id === undefined ? undefined : { page: 'sheet-asana', id, section: Number(section) - 1, step: Number(step) - 1 };
};

/** The route of an address (`location.hash`). An address no page has is a result of its own, never another page. */
export const parseRoute = (address: string): Route => {
  if (['', '#', '#/'].includes(address)) return { page: 'library' };
  if (address.startsWith(RECEIVE) && address !== RECEIVE) return { page: 'receive', data: address.slice(RECEIVE.length) };
  const path = address.startsWith('#/') ? address.slice(2) : '';
  const plain = plainPages.find((name) => PLAIN_PAGES[name].path === path);
  if (plain !== undefined) return { page: plain };
  const tab = WORK_TABS.find((name) => path === `${PLAIN_PAGES['my-work'].path}/${name}`);
  if (tab !== undefined) return { page: 'my-work', tab };
  return parseObjectPage(path) ?? parseStepPage(path) ?? { page: 'unknown', address };
};

/** The address of a route, for the `href` of a link. */
export const formatRoute = (route: KnownRoute): string => {
  if (route.page === 'receive') return `${RECEIVE}${route.data}`;
  if ('id' in route) {
    const path = OBJECT_PAGES[route.page].path.replace(':id', () => encodeURIComponent(route.id));
    return `#/${route.page === 'sheet-asana' ? path.replace(':step', `${route.section + 1}-${route.step + 1}`) : path}`;
  }
  const tab = 'tab' in route ? `/${route.tab}` : '';
  return `#/${PLAIN_PAGES[route.page].path}${tab}`;
};

/** The title of a page, and the place it belongs to when its object is one of the library. A received link and an unknown address belong to neither. */
export const pageOf = (route: Route): { readonly title: string; readonly place?: Place } => {
  if (route.page === 'receive') return { title: 'Shared with you' };
  if (route.page === 'unknown') return { title: 'Page not found' };
  return 'id' in route ? OBJECT_PAGES[route.page] : PLAIN_PAGES[route.page];
};

/** The object a page is about, by the names of the store. */
const objectOf = (route: Route): { readonly kind: string; readonly id: string } | undefined => {
  if (!('id' in route)) return undefined;
  const [word] = OBJECT_PAGES[route.page].path.split('/');
  return { kind: word === 'asana' ? 'pose' : String(word), id: route.id };
};

/**
 * The place a page is marked under. An address does not say whose object it shows, so the caller does: `isOwn` comes from
 * the store. Without it nobody knows yet, and a page that could belong to both is marked under neither.
 */
export const placeOf = (route: Route, isOwn: ((object: { readonly kind: string; readonly id: string }) => boolean) | undefined): Place | undefined => {
  const { place } = pageOf(route);
  const object = objectOf(route);
  if (place !== 'library' || object === undefined) return place;
  if (isOwn === undefined) return undefined;
  return isOwn(object) ? 'my-work' : 'library';
};

/** Opens a page from a command. What is a link has the address in its `href`. */
export const goTo = (route: KnownRoute): void => {
  location.hash = formatRoute(route);
};

/** Another address for what is shown already. It stays the same entry of the history, so Back does not lead to the old address and the place on the page is kept. */
export const replaceRoute = (route: KnownRoute): void => {
  history.replaceState(history.state, '', formatRoute(route));
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};

/** What Back does. A page that was opened by its address alone has nothing behind it, and leads to `parent`. */
export const goBack = (parent: KnownRoute): void => {
  if (history.length > 1) history.back();
  else goTo(parent);
};

/** The route of this window. Links, back and forward change the address, and the address changes the route. */
export const watchRoute = (): ReadonlySignal<Route> => {
  const route = signal(parseRoute(location.hash));
  window.addEventListener('hashchange', () => {
    route.value = parseRoute(location.hash);
  });
  return route;
};
