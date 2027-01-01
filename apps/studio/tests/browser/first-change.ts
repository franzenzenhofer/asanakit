/** What the tests of every screen with an Edit need: what the editor says before the first change, and what is there after it. */
import type { Locator, Page } from 'playwright';
import { expect } from 'vitest';
import type { ObjectStore } from '../../src/store/objects.js';
import type { StoredObject } from '../../src/store/record.js';
import { secureStudio } from './studio.js';

/** What an editor says about a copy that nobody has changed yet. */
export const firstChangeOn = (page: Page): Locator => page.getByText('Your first change makes your own copy. The original stays.', { exact: true });

/** Opens Choose, with the variations, the props and the parts to borrow. */
export const openChooseOn = async (page: Page): Promise<void> => {
  await page.getByRole('tab', { name: 'Choose' }).click();
  await page.getByRole('button', { name: 'Mirror left and right' }).waitFor();
};

interface Tab {
  readonly page: Page;
  readonly store: ObjectStore;
}

/**
 * A copy of what is at this address that says the same: the first change makes it, and Undo takes only that change back. The answer is
 * what is stored.
 */
export const copyOn = async ({ page, store }: Tab, address: string): Promise<StoredObject> => {
  const known = new Set((await store.refs()).map(({ id }) => id));
  const copyNamed = async (wanted: string): Promise<StoredObject | undefined> => (await store.list()).objects.find(({ id, name }) => !known.has(id) && name === wanted);
  const press = (name: string): Promise<void> => page.getByRole('button', { name, exact: true }).click();
  const isAsana = address.startsWith('#/asana/');
  await page.goto(`${secureStudio()}/${address}`);
  await press('Edit');
  await firstChangeOn(page).waitFor();
  await (isAsana ? page.getByRole('tab', { name: 'Details' }).click() : press('Rename'));
  const name = page.getByLabel(`Name of this ${isAsana ? 'asana' : 'sheet'}`, { exact: true });
  const first = await name.inputValue();
  await name.fill(`${first} 2`);
  await expect.poll(() => copyNamed(`${first} 2`)).toBeDefined();
  await press('Undo');
  await expect.poll(() => copyNamed(first)).toBeDefined();
  return await copyNamed(first) as StoredObject;
};
