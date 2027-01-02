import { useEffect } from 'preact/hooks';
import { pageOf, parseRoute, replaceRoute, type KnownRoute, type Route } from '../../router.js';
import { nameWindow } from '../../ui/name-window.js';

/** The pages on which something is changed. */
const WORK_PAGES = [
  'asana-editor', 'asana-editor-save', 'sheet-asana', 'sheet-asana-save', 'sheet-builder', 'sheet-add', 'sheet-insert', 'sheet-edit-share',
  'collection-edit', 'collection-add',
] as const;

export type WorkRoute = Extract<KnownRoute, { readonly page: (typeof WORK_PAGES)[number] }>;

const isWork = (route: Route): route is WorkRoute => WORK_PAGES.some((page) => page === route.page);

/** The work that the address leads to at this moment, which can be ahead of what is drawn. */
const shownWork = (): WorkRoute | undefined => {
  const route = parseRoute(location.hash);
  return isWork(route) ? route : undefined;
};

/**
 * The address leads to `id`, and from here on to the same work under the id it has in the store. Whoever has gone elsewhere is
 * not called back: the answer says whether the address leads to the work now.
 */
export const follow = (id: string, storedAs: string): boolean => {
  const shown = shownWork();
  if (shown?.id === id && id !== storedAs) replaceRoute({ ...shown, id: storedAs });
  return shownWork()?.id === storedAs;
};

interface Addressed {
  /** Undefined until the work is open. */
  readonly name: string | undefined;
  /** The id in the store. Undefined as long as nothing of a copy is stored. */
  readonly storedAs: string | undefined;
  /** Whether the work that was drawn is still the open one. */
  readonly isOpen: () => boolean;
}

/** Names the window after the work, and keeps the address with it when it goes on under another id. */
export const useAddress = (route: WorkRoute, { name, storedAs, isOpen }: Addressed): void => {
  const page = pageOf(route).title;
  // Every change of the route names the window after its page first, so this follows the route and not only the names.
  useEffect(() => nameWindow(name === undefined ? page : `${name}, ${page.toLowerCase()}`), [name, route]);
  useEffect(() => {
    if (storedAs !== undefined && isOpen()) follow(route.id, storedAs);
  }, [storedAs, route]);
};
