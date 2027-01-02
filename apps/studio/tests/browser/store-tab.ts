import type { BrowserContext, JSHandle, Page } from 'playwright';
import { StoreError, type StoreFault } from '../../src/store/faults.js';
import type { ObjectStore } from '../../src/store/objects.js';
import { secureStudio } from './studio.js';

/** What a call in the page came to. An error loses its data on the way out of a page, so the fault travels alone. */
interface Answer {
  readonly value?: unknown;
  readonly fault?: StoreFault;
  readonly error?: string;
}

const valueOf = ({ value, fault, error }: Answer): unknown => {
  if (fault !== undefined) throw new StoreError(fault);
  if (error !== undefined) throw new Error(`in the page: ${error}`);
  return value;
};

const call = async (store: JSHandle<ObjectStore>, method: keyof ObjectStore, args: readonly unknown[]): Promise<unknown> =>
  valueOf(await store.evaluate(async (inPage, [name, given]): Promise<Answer> => {
    try {
      return { value: await (inPage[name] as (...all: readonly unknown[]) => Promise<unknown>)(...given) };
    } catch (error) {
      return { fault: (error as StoreError).fault, error: String(error) };
    }
  }, [method, args] as const));

/** As text, because Vitest would turn an `import` in a function into one of its own, which no page knows. */
const OPEN = `import('/objects.js').then(({ openObjectStore }) => openObjectStore()).then(
  (store) => ({ store, answer: {} }), (error) => ({ answer: { fault: error.fault, error: String(error) } }))`;

/** Opens the store in a page of the Studio. The test calls it from here, and every call runs there. */
export const openStoreIn = async (page: Page): Promise<ObjectStore> => {
  const opened = await page.evaluateHandle(OPEN);
  valueOf(await (await opened.getProperty('answer')).jsonValue() as Answer);
  const store = await opened.getProperty('store') as JSHandle<ObjectStore>;
  return {
    list: () => call(store, 'list', []) as ReturnType<ObjectStore['list']>,
    read: (kind, id) => call(store, 'read', [kind, id]) as ReturnType<ObjectStore['read']>,
    versions: (kind, id) => call(store, 'versions', [kind, id]) as ReturnType<ObjectStore['versions']>,
    deleted: () => call(store, 'deleted', []) as ReturnType<ObjectStore['deleted']>,
    refs: () => call(store, 'refs', []) as ReturnType<ObjectStore['refs']>,
    restore: (numbers, whenTaken) => call(store, 'restore', [numbers, whenTaken]) as Promise<void>,
    drafts: () => call(store, 'drafts', []) as ReturnType<ObjectStore['drafts']>,
    draft: (id) => call(store, 'draft', [id]) as ReturnType<ObjectStore['draft']>,
    work: () => call(store, 'work', []) as ReturnType<ObjectStore['work']>,
    change: ((changes) => call(store, 'change', [changes])) as ObjectStore['change'],
  };
};

export interface StoreTab {
  readonly page: Page;
  readonly store: ObjectStore;
}

/** A new tab of this browser with the Studio and its store. */
export const openTab = async (context: BrowserContext): Promise<StoreTab> => {
  const page = await context.newPage();
  await page.goto(secureStudio());
  return { page, store: await openStoreIn(page) };
};

/** One request to the database past the store: to damage a record, or to see one as it is. The settings are one record, and it does not hold its own key. */
export const askDatabase = (
  page: Page, method: 'get' | 'put', argument: unknown, place: 'objects' | 'deleted' | 'settings' | 'recent' = 'objects',
): Promise<unknown> =>
  page.evaluate(async ([name, given, from]) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('asanakit-studio');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error(String(request.error)));
    });
    const transaction = database.transaction(from, 'readwrite');
    const objects = transaction.objectStore(from);
    const request = name === 'get' ? objects.get(given as IDBValidKey) : objects.put(given, from === 'settings' ? 'chosen' : undefined);
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(new Error(String(transaction.error)));
    });
    database.close();
    return request.result as unknown;
  }, [method, argument, place] as const);
