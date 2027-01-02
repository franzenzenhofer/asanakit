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

const nameIn = (page: Page, label: string): Locator => page.getByLabel(label, { exact: true });

/** Of an asana: what is changed is a variation with the Save. */
const variationOn = async (page: Page): Promise<string> => {
  const name = nameIn(page, 'Name');
  const wanted = `${await name.inputValue()} 2`;
  await name.fill(wanted);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  return wanted;
};

/** Of a sheet: the first change makes the copy, and Undo takes only that change back. */
const sheetCopyOn = async (page: Page, isThere: (name: string) => Promise<void>): Promise<string> => {
  await firstChangeOn(page).waitFor();
  await page.getByRole('button', { name: 'Rename', exact: true }).click();
  const name = nameIn(page, 'Name of this sheet');
  const first = await name.inputValue();
  await name.fill(`${first} 2`);
  await isThere(`${first} 2`);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  return first;
};

/** What Edit makes of what is at this address, as it is stored. An asana has " 2" at the end of its name, a sheet says the same as its original. */
export const copyOn = async ({ page, store }: Tab, address: string): Promise<StoredObject> => {
  const known = new Set((await store.refs()).map(({ id }) => id));
  const copyNamed = async (wanted: string): Promise<StoredObject | undefined> => (await store.list()).objects.find(({ id, name }) => !known.has(id) && name === wanted);
  const isThere = async (name: string): Promise<void> => expect.poll(() => copyNamed(name)).toBeDefined();
  await page.goto(`${secureStudio()}/${address}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const name = await (address.startsWith('#/asana/') ? variationOn(page) : sheetCopyOn(page, isThere));
  await isThere(name);
  return await copyNamed(name) as StoredObject;
};
