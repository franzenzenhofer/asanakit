import { useEffect } from 'preact/hooks';
import { goTo, pageOf, parseRoute, replaceRoute, type KnownRoute } from '../../router.js';
import { nameWindow } from '../../ui/name-window.js';
import type { OpenWork, Workbench } from './workbench.js';

export type BuilderRoute = Extract<KnownRoute, { readonly page: 'sheet-builder' | 'sheet-add' }>;

/** The page of the builder that the address leads to at this moment, which can be ahead of what is drawn. */
const shownRoute = (): BuilderRoute | undefined => {
  const route = parseRoute(location.hash);
  return route.page === 'sheet-builder' || route.page === 'sheet-add' ? route : undefined;
};

/** The address leads to `id`, and from here on to the same work under the id it has in the store. */
const follow = (id: string, storedAs: string): void => {
  const shown = shownRoute();
  if (shown?.id === id && id !== storedAs) replaceRoute({ page: shown.page, id: storedAs });
};

/** Names the window after the sheet, and keeps the address with it when the work goes on under another id. */
export const useAddress = (route: BuilderRoute, work: OpenWork | undefined, holds: (bench: Workbench) => boolean): void => {
  const name = work?.state.document.name;
  const page = pageOf(route).title;
  const storedAs = work?.state.stored?.id;
  // Every change of the route names the window after its page first, so this follows the route and not only the names.
  useEffect(() => nameWindow(name === undefined ? page : `${name}, ${page.toLowerCase()}`), [name, route]);
  useEffect(() => {
    if (work !== undefined && storedAs !== undefined && holds(work.bench)) follow(route.id, storedAs);
  }, [storedAs, route]);
};

/**
 * Opens the pages of the sheet at the address `id`. They come from the store, so the last change goes there first. When that
 * fails the builder stays and says why. A copy that nobody has changed is stored nowhere: its pages are those of its original.
 */
export const showPages = async (bench: Workbench, id: string): Promise<void> => {
  const { saving, stored } = await bench.save();
  if (saving === 'failed') return;
  const storedAs = stored?.id ?? id;
  follow(id, storedAs);
  // Somebody may have gone elsewhere meanwhile.
  if (shownRoute()?.id === storedAs) goTo({ page: 'sheet-print', id: storedAs });
};
