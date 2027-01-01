import type { JSHandle, Page } from 'playwright';
import type { ObjectStore } from '../../src/store/objects.js';
import type { Draftable, DraftSession, DraftState, openDraft } from '../../src/store/draft-session.js';

interface Modules {
  readonly store: ObjectStore;
  readonly openDraft: typeof openDraft;
}

/** As text, because Vitest would turn an `import` in a function into one of its own, which no page knows. */
const LOAD = `(async () => {
  const [{ openObjectStore }, { openDraft }] = await Promise.all([import('/objects.js'), import('/draft-session.js')]);
  return { store: await openObjectStore(), openDraft };
})()`;

/** The code of the editor, loaded but with nothing open. After this the page needs no connection. */
export const loadDrafts = (page: Page): Promise<JSHandle<Modules>> => page.evaluateHandle(LOAD);

/** Opens an asana to be changed, as its editor does. */
export const openDraftIn = (modules: JSHandle<Modules>, asana: Draftable): Promise<JSHandle<DraftSession>> =>
  modules.evaluateHandle((loaded, given) => loaded.openDraft(loaded.store, given), asana);

/** One call without arguments. The answer is the state after it. */
export const tellDraft = (session: JSHandle<DraftSession>, call: 'undo' | 'redo' | 'save' | 'keepMine' | 'close' | 'beginGesture' | 'endGesture'): Promise<DraftState> =>
  session.evaluate(async (inPage, name) => {
    await inPage[name]();
    return inPage.state;
  }, call);

/** Everything that the database has, store by store, with its keys: to see that nothing at all was changed. */
export const everythingIn = (page: Page): Promise<Readonly<Record<string, unknown>>> => page.evaluate(async () => {
  const answer = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
    request.onsuccess = (): void => resolve(request.result);
    request.onerror = (): void => reject(new Error(String(request.error)));
  });
  const database = await answer(indexedDB.open('asanakit-studio'));
  const names = [...database.objectStoreNames];
  const transaction = database.transaction(names, 'readonly');
  const stores = await Promise.all(names.map(async (name) => {
    const store = transaction.objectStore(name);
    const [keys, records] = await Promise.all([answer(store.getAllKeys()), answer(store.getAll())]);
    return [name, { keys, records }] as const;
  }));
  database.close();
  return Object.fromEntries(stores);
});
