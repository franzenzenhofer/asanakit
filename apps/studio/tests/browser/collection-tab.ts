/** What the tests of a collection need together, beside the tab of the builder. */
import { readFile } from 'node:fs/promises';
import type { Locator } from 'playwright';
import type { CollectionItem } from '../../src/engine/collection-edits.js';
import { checkedCollection } from '../../src/engine/documents.js';
import { button, open, page, store, title } from './builder-tab.js';

/** Each item as `pose tree`. */
export const collectionText = (id: string, name: string, items: readonly string[]): string =>
  `asanakit: 4\nkind: collection\nid: ${id}\nname: ${name}\nitems: [${items.map((item) => `{ kind: ${item.split(' ').join(', id: ')} }`).join(', ')}]\n`;

export const openCollection = async (id: string, name: string): Promise<void> => {
  await open(`#/collection/${id}`);
  await title(name).waitFor();
};

/** The same, open for changes. */
export const editCollection = async (id: string, name: string): Promise<void> => {
  await open(`#/collection/${id}/edit`);
  await title(name).waitFor();
  await button('Rename').waitFor();
};

/** The names of the rows, whether they are links, plain words or check boxes. */
export const names = (): Promise<string[]> =>
  page.locator('.collection-items :is(.object-name, .check-row)').allTextContents();

export const namesAre = async (...wanted: readonly string[]): Promise<void> => {
  for (let tries = 0; tries < 100; tries += 1) {
    if (JSON.stringify(await names()) === JSON.stringify(wanted)) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`the rows never were ${wanted.join(', ')}, but ${(await names()).join(', ')}`);
};

export const row = (name: string): Locator => page.locator('.collection-items .object-row').filter({ hasText: name });

export const box = (name: string): Locator => page.getByRole('checkbox', { name, exact: true });

/** By its row, which is the hit area and lies above the box itself. */
export const tick = async (name: string): Promise<void> => {
  await page.locator('.check-row').filter({ has: box(name) }).click();
  await page.getByRole('checkbox', { name, exact: true, checked: true }).waitFor();
};

/** Waits until the store has the collection under this name. */
export const nameIs = async (id: string, name: string): Promise<void> => {
  for (let tries = 0; tries < 100; tries += 1) {
    if ((await store.read('collection', id))?.name === name) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`"${id}" was never called ${name}`);
};

/** Waits until the store has the items in this order. */
export const itemsAre = async (id: string, wanted: string): Promise<readonly CollectionItem[]> => {
  let found: readonly CollectionItem[] = [];
  for (let tries = 0; tries < 100; tries += 1) {
    const object = await store.read('collection', id);
    found = object === undefined ? [] : checkedCollection(object.text).items;
    if (object !== undefined && found.map((item) => item.id).join(' ') === wanted) return found;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`"${id}" never had ${wanted}, but ${JSON.stringify(found)}`);
};

/** The file that the share dialog saves. */
export const downloaded = async (): Promise<{ readonly name: string; readonly text: string }> => {
  const [download] = await Promise.all([page.waitForEvent('download'), button('Download file').click()]);
  return { name: download.suggestedFilename(), text: await readFile(await download.path(), 'utf8') };
};
