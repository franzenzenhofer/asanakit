import { expect, it } from 'vitest';
import { addFlow, drawn, openFlow, search, shows } from '../../../tests/browser/access/fixtures.js';
import { button, open, openChoose, openForEachTest, page } from '../../../tests/browser/builder-tab.js';

openForEachTest();

/** What a screen reader has to say about the page, from the first line to the last. */
const heard = (): Promise<string> => page.locator('body').ariaSnapshot();

it('of an asana in the index begin with its name, and not with the side it is seen from', async () => {
  await open('#/asanas');
  await drawn('.index-card');
  expect(await heard()).toContain('link "Mountain Pose Tāḍāsana Front view."');
});

it('of a picture to choose from begin with what it is', async () => {
  await open('#/asana/virabhadrasana-b');
  await button('Edit').click();
  await openChoose();
  await drawn('.picture');
  expect(await heard()).toMatch(/button "Warrior II Original Front view, right side\."/);
});

it('of a sheet in a list begin with its name, and not with that of its first asana', async () => {
  await addFlow();
  await open('#/home/sheets');
  await drawn('.object-cover');
  const words = await heard();
  expect(words.indexOf('link "Tuesday beginners"')).toBeGreaterThan(0);
  expect(words.indexOf('link "Tuesday beginners"')).toBeLessThan(words.indexOf('img "Mountain Pose, front view."'));
});

it('of a step have a space between its number and its name', async () => {
  await openFlow('/edit');
  await drawn('.builder-section');
  const words = await heard();
  expect(words).toContain('button "1 Mountain Pose"');
  expect(words).toContain('button "2 + 3 Tree Pose"');
});

it('about a search without a find are there once', async () => {
  await open('#/asanas');
  await search('wariorr zz');
  await shows("Nothing called 'wariorr zz'.");
  expect((await heard()).split("Nothing called 'wariorr zz'.")).toHaveLength(2);
});
