/** Nobody takes a variation for the original: whoever goes through the Studio reads on each screen whose the asana or the sheet is. */
import type { Locator } from 'playwright';
import { expect, it } from 'vitest';
import { addDay, addDraft, addFlow, addShort } from '../../tests/browser/access/fixtures.js';
import { LAPTOP, newSection, open, openForEachTest, page, title } from '../../tests/browser/builder-tab.js';

openForEachTest();

const marks = (place: Locator): Promise<string[]> => place.locator('.owner-words').allTextContents();

/** Of the row, the tile or the head that has this name. */
const markAt = async (place: string, name: string): Promise<string[]> => {
  const one = page.locator(place, { hasText: name }).first();
  await one.waitFor();
  return marks(one);
};

const original = (place = 'body'): Locator => page.locator(place).getByRole('link', { name: 'View original', exact: true });

const SIZES = [{ width: 390, height: 844 }, { width: 320, height: 640 }, LAPTOP];

it.each(SIZES)('from Home to the list "Save to", at $width', async (size) => {
  await page.setViewportSize(size);
  await addFlow();
  await addShort();
  await addDay('received');
  await addDraft();

  await open('#/home');
  expect(await markAt('.continue .card', 'Tuesday beginners')).toEqual(['Your copy of Hatha Beginner Flow']);
  expect(await markAt('.continue .card', 'Day')).toEqual(['Shared with you']);
  expect(await markAt('.continue .card', 'Tree Pose')).toEqual(['Draft']);
  expect(await marks(page.locator('.series-list'))).toEqual([]);

  await open('#/home/asanas');
  expect(await markAt('.object-row', 'Short stance')).toEqual(['Your variation']);
  expect(await original('.object-row').getAttribute('href')).toBe('#/asana/short/origin');

  await open('#/asanas');
  await page.getByRole('searchbox').fill('stance');
  await expect.poll(() => markAt('.index-card', 'Short stance')).toEqual(['Yours']);
  await page.getByRole('searchbox').fill('tree pose');
  await expect.poll(() => markAt('.index-card', 'Tree Pose')).toEqual([]);

  await open('#/sheet/flow');
  expect(await markAt('.page-head', 'Tuesday beginners')).toEqual(['Your copy of Hatha Beginner Flow']);
  expect(await original('.page-head').getAttribute('href')).toBe('#/sheet/flow/origin');
  expect(await markAt('.step', 'My tree')).toEqual(['Your variation']);
  expect(await marks(page.locator('.reading-list'))).toEqual(['Your variation']);

  await open('#/sheet/flow/edit');
  expect(await markAt('.sheet-head', 'Tuesday beginners')).toEqual(['Your copy of Hatha Beginner Flow']);
  expect(await markAt('.object-row', 'My tree')).toEqual(['Yours']);

  await open('#/asana/short');
  expect(await markAt('.asana-head', 'Short stance')).toEqual(['Your variation']);
  await original('.asana-head').click();
  await page.getByText('Where it comes from').waitFor();

  await open('#/asana/short/edit');
  await page.locator('.editor-head .owner-words').waitFor();
  expect(await marks(page.locator('.editor-head'))).toEqual(['Your variation']);
  // A new name takes nothing away.
  await page.getByLabel('Name', { exact: true }).fill('For Anna');
  await expect.poll(() => marks(page.locator('.editor-head'))).toEqual(['Draft']);
  expect(await original('.editor-head').getAttribute('href')).toBe('#/asana/short/origin');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  expect(await markAt('[role="dialog"], dialog', 'For Anna')).toEqual(['Your variation']);
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await title('For Anna').waitFor();
  expect(await markAt('.asana-head', 'For Anna')).toEqual(['Your variation']);
});

it('a title that says whose copy it is has no second line that says it again', async () => {
  await open('#/sheet/hatha-beginner/edit');
  await title('Hatha Beginner Flow').waitFor();
  expect(await marks(page.locator('.sheet-head'))).toEqual([]);
  await newSection('More');
  await title('Your copy of Hatha Beginner Flow').waitFor();
  await expect.poll(() => marks(page.locator('.sheet-head'))).toEqual(['Your sheet']);
  await original('.sheet-head').waitFor();
});

it('an asana of the Library has no mark, and its draft leads back to it', async () => {
  await open('#/asana/vrksasana/edit');
  await page.locator('.editor-stage svg').first().waitFor();
  expect(await marks(page.locator('.editor-head'))).toEqual([]);
  await page.getByLabel('Name', { exact: true }).fill('Low tree');
  await expect.poll(() => marks(page.locator('.editor-head'))).toEqual(['Draft']);
  await original('.editor-head').click();
  await title('Tree Pose').waitFor();
  expect(await marks(page.locator('.asana-head'))).toEqual([]);
});
