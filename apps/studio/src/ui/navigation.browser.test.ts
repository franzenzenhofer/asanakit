/** Where the words of the bar at the bottom of a phone stand. */
import { expect, it } from 'vitest';
import { open, openForEachTest, page } from '../../tests/browser/builder-tab.js';

openForEachTest();

it('puts its words on whole pixels, because on a half one they are drawn now higher, now lower', async () => {
  await open('#/library');
  const words = page.locator('.navigation a');
  await words.first().waitFor();
  const tops = await words.evaluateAll((links) => links.map((link) => {
    const range = document.createRange();
    range.selectNodeContents(link);
    return range.getBoundingClientRect().top;
  }));
  expect(tops).toHaveLength(2);
  expect(tops.map((top) => top % 1)).toEqual([0, 0]);
});
