import { formatRoute, goTo, replaceRoute } from '../../router.js';
import { editorOf, viewOf, type Addressed } from '../object-route.js';

/** What an entry of the history says when the page of an object led to its editor: which object that was. */
interface Entry {
  readonly behind?: string;
}

/** The id of the object whose page is right behind this editor. Undefined when something else led here. */
export const pageBehind = (): string | undefined => ((history.state ?? {}) as Entry).behind;

/** From the page of an object, by its Edit. */
export const edit = (object: Addressed): void => {
  goTo(editorOf(object));
  history.replaceState({ behind: object.id } satisfies Entry, '');
};

/** Shows what was changed. When its page is right behind the editor it goes back there, so that nobody meets it twice. */
export const showEdited = (object: Addressed): void => {
  if (pageBehind() === object.id) history.back();
  else replaceRoute(viewOf(object));
};

/** After a Save in the list over the editor. The list leaves the history, and then the asana is shown as after every edit. */
export const showSaved = (object: Addressed, { isOverEditor }: { readonly isOverEditor: boolean }): void => {
  if (!isOverEditor) return replaceRoute(viewOf(object));
  window.addEventListener('popstate', () => showEdited(object), { once: true });
  return history.back();
};

/**
 * After the first change Back of the browser would lead to the original, which looks as if nothing had happened. This shows the copy in
 * its place. Only a page that was open before has an entry with a name, see `return-place.tsx`, so a link to the original still leads there.
 */
export const showCopyBehind = (behind: string, { kind, id }: Addressed, { state }: PopStateEvent): void => {
  const wasOpen = (state as { readonly entry?: string } | null)?.entry !== undefined;
  if (behind !== id && wasOpen && location.hash === formatRoute(viewOf({ kind, id: behind }))) replaceRoute(viewOf({ kind, id }));
};
