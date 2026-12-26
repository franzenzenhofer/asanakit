import { expect, it } from 'vitest';
import { add, button, field, fillDevice, openForEachTest, openOnSmallDevice, page, said, store } from '../../../tests/browser/builder-tab.js';
import { limitStorage } from '../../../tests/browser/studio.js';
import { libraryHash, mine } from '../../../tests/store-documents.js';

openForEachTest();

const FOOTER = 'Bring a blanket and a bottle of water, we begin at seven. '.repeat(20).trim();

const NOT_STORED = 'Your last changes are only on this page, not in My work. This device has no room left for Studio.';

const monday = async (): Promise<string> =>
  'asanakit: 3\nkind: sheet\nid: monday\nname: Monday\nsections: [{ name: Practice, steps: [{ pose: tadasana }] }]\n'
  + `poses: [{ id: tadasana, hash: ${await libraryHash('tadasana')} }]\n`;

const goTo = (address: string): Promise<void> => page.evaluate((hash) => { location.hash = hash; }, address);

/** The preview of an own sheet on a device without room, left right after a choice. */
const leaveUnstored = async (): Promise<void> => {
  await openOnSmallDevice(1_000_000);
  await add(await monday());
  await fillDevice();
  await goTo('#/sheet/monday');
  await button('Print').click();
  await field('Footer').fill(FOOTER);
  await button('Back').click();
};

it('a choice that finds no room brings the preview back, which shows it, says why, and stores it after room was made', async () => {
  await leaveUnstored();
  await said(NOT_STORED);
  expect(new URL(page.url()).hash).toBe('#/sheet/monday/print');
  // On a phone the choices are longer than the window, and nobody has scrolled.
  const bottom = await button('Retry').evaluate((retry) => window.innerHeight - retry.getBoundingClientRect().bottom);
  expect(bottom).toBeGreaterThanOrEqual(0);
  expect(await field('Footer').inputValue()).toBe(FOOTER);
  await page.locator('.paper-picture', { hasText: 'Bring a blanket' }).waitFor();
  await limitStorage(page, 100_000_000);
  await button('Retry').click();
  await page.locator('.message').waitFor({ state: 'detached' });
  expect((await store.read('sheet', 'monday'))?.text).toContain('Bring a blanket');
  await button('Back').click();
  await button('Edit').waitFor();
}, 60_000);

it('a choice that finds no room is not lost when somebody leaves again and again', async () => {
  await leaveUnstored();
  await said(NOT_STORED);
  await goTo('#/library');
  await said(NOT_STORED);
  expect(await field('Footer').inputValue()).toBe(FOOTER);
  // What another tab stores meanwhile does not take the place of the work on this page.
  await limitStorage(page, 100_000_000);
  await add(mine('asanakit: 3\nkind: sheet\nid: other\nname: Other\n').text);
  expect(await field('Footer').inputValue()).toBe(FOOTER);
  await goTo('#/library');
  await expect.poll(async () => (await store.read('sheet', 'monday'))?.text).toContain('Bring a blanket');
}, 60_000);
