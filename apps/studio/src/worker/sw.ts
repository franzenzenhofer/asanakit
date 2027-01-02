/**
 * The worker between the Studio and the network. It keeps every file of the app on the device, so that the Studio opens
 * without a connection. Its address, /sw.js, must never change: a browser looks there for the next version.
 *
 * A new version takes over at once, and no open page notices. It gets the files it was started with from here for as long as it
 * is open, also those the site no longer has. Every page that is loaded from then on is of the new version. So a reload is always
 * enough to leave a broken version, and only the teacher reloads.
 */
/** Makes this file a module, so that its names are its own. */
export {};

declare const self: ServiceWorkerGlobalScope & {
  /** Every file of this build, written in by `vite-plugin-offline.ts`. */
  readonly __WB_MANIFEST: readonly BuiltFile[];
};

interface BuiltFile {
  readonly url: string;
  /** What tells two versions of a file apart. Null when its address does so already. */
  readonly revision: string | null;
}

const APP = 'studio-app';

/** Versions of asanas from the site. Only those that somebody opened, because there are more with every year. */
const DRAWINGS = 'studio-drawings';

const PAGE = 'index.html';

const files = self.__WB_MANIFEST;

/** Under which key a file of this version is kept. A file that did not change has the same key in the next version, and is not loaded again. */
const keyOf = ({ url, revision }: BuiltFile): string => (revision === null ? `/${url}` : `/${url}?${revision}`);

const keys: ReadonlyMap<string, string> = new Map(files.map((file) => [`/${file.url}`, keyOf(file)]));

const typeOf = (response: Response): string => response.headers.get('content-type') ?? '';

/**
 * During a deploy the site may still answer with the page of the version before, which asks for other files, or with one that
 * says to come back later. Only a page that starts a script of this version, and asks for nothing of another one, is the app.
 */
const checkPage = async (page: Response): Promise<void> => {
  const named = (await page.text()).match(/\/assets\/[\w.-]+/g) ?? [];
  const foreign = named.find((path) => !keys.has(path));
  if (foreign !== undefined) throw new Error(`asanakit Studio: the page is not of this version, it names ${foreign}`);
  if (!named.some((path) => path.endsWith('.js'))) throw new Error('asanakit Studio: the page is not the app, it names no script of it');
};

/** What a site says a file is, by its ending. A build with another kind of file needs a line here, or no version of it is ever kept. */
const TYPES: Readonly<Record<string, RegExp>> = {
  html: /^text\/html\b/, js: /^(text|application)\/javascript\b/, css: /^text\/css\b/, json: /^application\/json\b/,
  woff2: /^font\/woff2\b/, ttf: /^font\/ttf\b/, svg: /^image\/svg\+xml\b/, png: /^image\/png\b/, webp: /^image\/webp\b/, webmanifest: /^application\/manifest\+json\b/,
};

/**
 * A server or a network may answer a request for any file with "200" and a page, a text or nothing. Kept as a script or as a font, that
 * would break the app until the next version. So a file has to be what its ending says.
 */
const isUsable = async (response: Response, url: string): Promise<boolean> => {
  const type = TYPES[url.slice(url.lastIndexOf('.') + 1)];
  if (!response.ok || type?.test(typeOf(response)) !== true) return false;
  return (await response.clone().arrayBuffer()).byteLength > 0;
};

/** What the page has just loaded is taken from the browser. But the browser may hold a wrong answer too, so then the site itself is asked. */
const loadHashed = async (url: string): Promise<Response> => {
  const known = await fetch(`/${url}`);
  return await isUsable(known, url) ? known : fetch(`/${url}`, { cache: 'reload' });
};

const load = async ({ url, revision }: BuiltFile): Promise<Response> => {
  // The site leads from /index.html to /, and a browser refuses an answer with such a detour as a page.
  const response = await (revision === null ? loadHashed(url) : fetch(url === PAGE ? '/' : `/${url}`, { cache: 'no-cache' }));
  if (!await isUsable(response, url)) throw new Error(`asanakit Studio: no usable answer for ${url}`);
  if (url === PAGE) await checkPage(response.clone());
  return response;
};

/** All or nothing: when one file cannot be had, the version before stays, and the browser tries again later. */
const install = async (): Promise<void> => {
  const app = await caches.open(APP);
  await Promise.all(files.map(async (file) => {
    if (await app.match(keyOf(file)) === undefined) await app.put(keyOf(file), await load(file));
  }));
  await self.skipWaiting();
};

/** Removes what no page needs any more. An open page of an earlier version needs its files, and so does a version that is on its way. */
const sweep = async (): Promise<void> => {
  const app = await caches.open(APP);
  const kept = await app.keys();
  const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (tabs.length > 1 || self.registration.installing !== null) return;
  const wanted = new Set([...keys.values()].map((key) => new URL(key, self.location.origin).href));
  const others = (await caches.keys()).filter((name) => name !== APP && name !== DRAWINGS);
  await Promise.all([
    ...kept.filter(({ url }) => !wanted.has(url)).map((request) => app.delete(request)),
    ...others.map((name) => caches.delete(name)),
  ]);
};

/** Where the answer of the site for this address is kept. Only for addresses that never mean anything else: they have a hash in them. */
const cacheFor = (path: string): string | undefined => {
  if (path.startsWith('/revisions/')) return DRAWINGS;
  return path.startsWith('/assets/') && keys.has(path) ? APP : undefined;
};

const answer = async (event: FetchEvent, path: string): Promise<Response> => {
  const cache = cacheFor(path);
  // The page has found that what is kept here is not what it asked for. Only the page can tell: a drawing by its hash, a font by reading it.
  const isWrong = cache !== undefined && event.request.cache === 'reload';
  const kept = isWrong ? undefined : await caches.match(keys.get(path) ?? path);
  if (kept !== undefined) return kept;
  const response = await fetch(event.request);
  if (cache !== undefined && await isUsable(response, path)) {
    const copy = response.clone();
    event.waitUntil(caches.open(cache).then((files) => files.put(path, copy)));
  }
  return response;
};

self.addEventListener('install', (event) => event.waitUntil(install()));

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { method, mode, url } = event.request;
  const { origin, pathname } = new URL(url);
  if (method !== 'GET' || origin !== self.location.origin) return;
  // The app has one page. Any other, such as a schema somebody opens in the browser, is the site's own.
  if (mode !== 'navigate') event.respondWith(answer(event, pathname));
  else if (pathname === '/') event.respondWith(answer(event, `/${PAGE}`));
});

/** A page names the files it was started with and learns whether it is of this version. */
self.addEventListener('message', (event) => {
  const isCurrent = (event.data as readonly string[]).every((path) => keys.has(path));
  event.ports[0]?.postMessage(isCurrent);
  if (isCurrent) event.waitUntil(sweep());
});
