/** Where a dialog stands on a laptop. */
import { expect, it } from 'vitest';
import { LAPTOP, open, openForEachTest, page } from '../../tests/browser/builder-tab.js';

openForEachTest();

it.each([LAPTOP, { ...LAPTOP, height: LAPTOP.height + 1 }])('stands on whole pixels in a window of $height px, because on a part of one its words are drawn now higher, now lower', async (size) => {
  await page.setViewportSize(size);
  await open('#/sheet/hatha-beginner/share');
  const dialog = page.getByRole('dialog');
  await dialog.getByText('What is included').waitFor();
  const { top, below } = await dialog.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return { top: box.top, below: innerHeight - box.bottom };
  });
  expect(top % 1).toBe(0);
  expect(below).toBe(top);
});
