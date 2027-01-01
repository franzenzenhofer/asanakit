import { goTo, replaceRoute } from '../../router.js';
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
