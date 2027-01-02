import { signal, type ReadonlySignal } from '@preact/signals';

/** The two places of the navigation. Every other page is opened from an object or from one of them. */
export type Place = 'home' | 'asanas';

interface Page {
  readonly path: string;
  readonly title: string;
  readonly place: Place;
}

const PLAIN_PAGES = {
  home: { path: 'home', title: 'Home', place: 'home' },
  asanas: { path: 'asanas', title: 'Asanas', place: 'asanas' },
  deleted: { path: 'home/deleted', title: 'Recently deleted', place: 'home' },
  settings: { path: 'settings', title: 'Settings', place: 'home' },
  import: { path: 'import', title: 'Import', place: 'home' },
} as const satisfies Record<string, Page>;

/** Pages of one asana, sheet or collection. `:id` stands for its id. */
const OBJECT_PAGES = {
  asana: { path: 'asana/:id', title: 'Asana', place: 'asanas' },
  'asana-editor': { path: 'asana/:id/edit', title: 'Edit asana', place: 'home' },
  'asana-editor-save': { path: 'asana/:id/edit/save', title: 'Save to', place: 'home' },
  'asana-origin': { path: 'asana/:id/origin', title: 'Origin', place: 'home' },
  /** The page Origin too, from its earlier versions on. */
  'asana-versions': { path: 'asana/:id/versions', title: 'Earlier versions', place: 'home' },
  'asana-review': { path: 'asana/:id/review', title: 'Newer drawing', place: 'home' },
  'asana-other': { path: 'asana/:id/other-drawing', title: 'Asana', place: 'asanas' },
  'asana-save': { path: 'asana/:id/save', title: 'Save to', place: 'asanas' },
  'asana-share': { path: 'asana/:id/share', title: 'Share', place: 'asanas' },
  'asana-export': { path: 'asana/:id/export', title: 'Download', place: 'asanas' },
  sheet: { path: 'sheet/:id', title: 'Sheet', place: 'asanas' },
  /** The asana of a step, as the sheet shows it. */
  'sheet-step': { path: 'sheet/:id/asana/:step', title: 'Asana', place: 'asanas' },
  'sheet-builder': { path: 'sheet/:id/edit', title: 'Edit sheet', place: 'home' },
  'sheet-add': { path: 'sheet/:id/edit/add', title: 'Add asanas', place: 'home' },
  /** The asana of a step, open for changes. */
  'sheet-asana': { path: 'sheet/:id/edit/asana/:step', title: 'Edit asana', place: 'home' },
  'sheet-asana-save': { path: 'sheet/:id/edit/asana/:step/save', title: 'Save to', place: 'home' },
  'sheet-insert': { path: 'sheet/:id/edit/insert', title: 'Insert from a sheet', place: 'home' },
  'sheet-edit-share': { path: 'sheet/:id/edit/share', title: 'Share', place: 'home' },
  'sheet-origin': { path: 'sheet/:id/origin', title: 'Origin', place: 'home' },
  'sheet-versions': { path: 'sheet/:id/versions', title: 'Earlier versions', place: 'home' },
  'sheet-review': { path: 'sheet/:id/review', title: 'Newer drawings', place: 'home' },
  'sheet-share': { path: 'sheet/:id/share', title: 'Share', place: 'asanas' },
  'sheet-print': { path: 'sheet/:id/print', title: 'Print preview', place: 'asanas' },
  collection: { path: 'collection/:id', title: 'Collection', place: 'home' },
  'collection-edit': { path: 'collection/:id/edit', title: 'Edit collection', place: 'home' },
  'collection-add': { path: 'collection/:id/edit/add', title: 'Add sheets and asanas', place: 'home' },
  'collection-share': { path: 'collection/:id/share', title: 'Share', place: 'home' },
} as const satisfies Record<string, Page>;

/** The lists of everything the teacher has, as their addresses name them. */
const WORK_TABS = ['sheets', 'asanas', 'collections'] as const;

export type WorkTab = typeof WORK_TABS[number];

interface WorkRoute {
  readonly page: 'my-work';
  readonly tab: WorkTab;
}

const WORK_PAGE: Page = { path: 'home', title: 'My work', place: 'home' };

type PlainPage = keyof typeof PLAIN_PAGES;
type ObjectPage = keyof typeof OBJECT_PAGES;

/** What a shared link opens. Its data stays as it came: only the codec can say what is wrong with it. */
const RECEIVE = '#/i/';

/** The pages of one step of a sheet. */
const STEP_PAGES = ['sheet-step', 'sheet-asana', 'sheet-asana-save'] as const satisfies readonly ObjectPage[];

type StepPage = typeof STEP_PAGES[number];

/** The numbers are indexes, counted from 0. In the address both begin with 1, as on paper. */
interface StepRoute<Page extends StepPage> {
  readonly page: Page;
  readonly id: string;
  readonly section: number;
  readonly step: number;
}

type WholeObjectPage = Exclude<ObjectPage, StepPage>;

export type KnownRoute =
  | { [P in PlainPage]: { readonly page: P } }[PlainPage]
  | WorkRoute
  | { [P in WholeObjectPage]: { readonly page: P; readonly id: string } }[WholeObjectPage]
  | { [P in StepPage]: StepRoute<P> }[StepPage]
  | { readonly page: 'receive'; readonly data: string };

export type Route = KnownRoute | { readonly page: 'unknown'; readonly address: string };

const plainPages = Object.keys(PLAIN_PAGES) as PlainPage[];
const isStepPage = (page: ObjectPage): page is StepPage => (STEP_PAGES as readonly ObjectPage[]).includes(page);
const objectPages = (Object.keys(OBJECT_PAGES) as ObjectPage[]).filter((page): page is WholeObjectPage => !isStepPage(page));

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

/** What follows the address of a step says what is done with it. */
const STEP_ADDRESS = /^sheet\/([^/]+)\/(?:asana\/([1-9]\d*-[1-9]\d*)|edit\/asana\/([1-9]\d*-[1-9]\d*)(\/save)?)$/;

const parseStepPage = (path: string): KnownRoute | undefined => {
  const [, encoded = '', shown, edited = '', save] = STEP_ADDRESS.exec(path) ?? [];
  const id = decodeId(encoded);
  if (id === undefined) return undefined;
  const [section = 0, step = 0] = (shown ?? edited).split('-').map(Number);
  const page = shown !== undefined ? 'sheet-step' : save === undefined ? 'sheet-asana' : 'sheet-asana-save';
  return { page, id, section: section - 1, step: step - 1 };
};

/** The route of an address (`location.hash`). An address no page has is a result of its own, never another page. */
export const parseRoute = (address: string): Route => {
  if (['', '#', '#/'].includes(address)) return { page: 'home' };
  if (address.startsWith(RECEIVE) && address !== RECEIVE) return { page: 'receive', data: address.slice(RECEIVE.length) };
  const path = address.startsWith('#/') ? address.slice(2) : '';
  const plain = plainPages.find((name) => PLAIN_PAGES[name].path === path);
  if (plain !== undefined) return { page: plain };
  const tab = WORK_TABS.find((name) => path === `${WORK_PAGE.path}/${name}`);
  if (tab !== undefined) return { page: 'my-work', tab };
  return parseObjectPage(path) ?? parseStepPage(path) ?? { page: 'unknown', address };
};

/** The address of a route, for the `href` of a link. */
export const formatRoute = (route: KnownRoute): string => {
  if (route.page === 'receive') return `${RECEIVE}${route.data}`;
  if ('id' in route) {
    const path = OBJECT_PAGES[route.page].path.replace(':id', () => encodeURIComponent(route.id));
    return `#/${'step' in route ? path.replace(':step', `${route.section + 1}-${route.step + 1}`) : path}`;
  }
  return `#/${route.page === 'my-work' ? `${WORK_PAGE.path}/${route.tab}` : PLAIN_PAGES[route.page].path}`;
};

/** The title of a page, and the place it belongs to when its object is one of the library. A received link and an unknown address belong to neither. */
export const pageOf = (route: Route): { readonly title: string; readonly place?: Place } => {
  if (route.page === 'receive') return { title: 'Shared with you' };
  if (route.page === 'unknown') return { title: 'Page not found' };
  if (route.page === 'my-work') return WORK_PAGE;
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
  if (place !== 'asanas' || object === undefined) return place;
  if (isOwn === undefined) return undefined;
  return isOwn(object) ? 'home' : 'asanas';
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

/** What an entry of the history remembers. It stays when the page is loaded again, and when somebody comes back to it. */
interface Entry {
  /** The address that led to it. */
  readonly from?: string;
  /** How many pages of the Studio are behind it. What was open in the tab before is none. */
  readonly depth?: number;
}

const entryNow = (): Entry => (history.state ?? {}) as Entry;

const isOfOneObject = (one: Route, other: Route): boolean => {
  const [a, b] = [objectOf(one), objectOf(other)];
  return a !== undefined && a.kind === b?.kind && a.id === b.id;
};

/** What Back does. A page that was opened by its address alone, such as a link that somebody sent, has nothing of the Studio behind it and leads to `parent`. */
export const goBack = (parent: KnownRoute): void => {
  if ((entryNow().depth ?? 0) > 0) history.back();
  else goTo(parent);
};

/** Only a new entry is noted, and not one that somebody comes back to. A dialog over a page was opened from where that page was opened from. */
const noteOrigin = (oldAddress: string, left: Entry): void => {
  const state = entryNow();
  if (state.depth !== undefined) return;
  const old = new URL(oldAddress).hash;
  const from = isOfOneObject(parseRoute(old), parseRoute(location.hash)) ? left.from : old;
  history.replaceState({ ...state, depth: (left.depth ?? 0) + 1, ...(from === undefined ? {} : { from }) }, '');
};

/** The page from which this one was opened. Undefined for one that was opened by its address. */
export const openedFrom = (): Route | undefined => {
  const { from } = entryNow();
  return from === undefined ? undefined : parseRoute(from);
};

/** The route of this window. Links, back and forward change the address, and the address changes the route. */
export const watchRoute = (): ReadonlySignal<Route> => {
  const route = signal(parseRoute(location.hash));
  if (entryNow().depth === undefined) history.replaceState({ ...entryNow(), depth: 0 }, '');
  let shown = entryNow();
  window.addEventListener('hashchange', ({ oldURL }) => {
    if (oldURL !== '') noteOrigin(oldURL, shown);
    shown = entryNow();
    route.value = parseRoute(location.hash);
  });
  return route;
};
