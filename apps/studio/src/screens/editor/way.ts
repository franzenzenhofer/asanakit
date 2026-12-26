import { goTo, replaceRoute } from '../../router.js';

/** What an entry of the history says when the page of an asana led to the editor: which asana that was. */
interface Entry {
  readonly behind?: string;
}

/** From the page of an asana, by its Edit. */
export const editAsana = (id: string): void => {
  goTo({ page: 'asana-editor', id });
  history.replaceState({ behind: id } satisfies Entry, '');
};

/** Done shows the asana. When its page is right behind the editor it goes back there, so that nobody meets it twice. */
export const showEdited = (id: string): void => {
  const { behind } = (history.state ?? {}) as Entry;
  if (behind === id) history.back();
  else replaceRoute({ page: 'asana', id });
};
