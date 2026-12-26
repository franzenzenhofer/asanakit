/** What has the focus goes below a bar like the rest of the page, and does not lie over its buttons. */
import { expect, it } from 'vitest';
import { button, open, openForEachTest, page } from '../../../tests/browser/builder-tab.js';

openForEachTest();

/** Moves the page until the middle of the focused element is as high as the middle of the button, and says what is seen there. */
const seenBesideFocus = (name: string): Promise<string | undefined> => page.evaluate((label) => {
  const bar = [...document.querySelectorAll('button')].find(({ textContent }) => textContent.trim() === label);
  const chosen = document.activeElement?.closest('.strip-item');
  if (bar === undefined || !chosen) throw new Error('Nothing to compare');
  const middle = (element: Element): number => element.getBoundingClientRect().top + element.getBoundingClientRect().height / 2;
  scrollBy(0, middle(chosen) - middle(bar));
  if (Math.abs(middle(chosen) - middle(bar)) > 1) throw new Error('The page does not go that far');
  const { left, width } = chosen.getBoundingClientRect();
  return document.elementFromPoint(left + width / 2, middle(bar))?.closest('button')?.textContent.trim();
}, name);

it('the bar of the print preview covers a choice that has the focus', async () => {
  // So low that the choices begin below the bar.
  await page.setViewportSize({ width: 320, height: 568 });
  await open('#/sheet/hatha-beginner/print');
  await button('Print').waitFor();
  await page.getByRole('radio', { name: 'Free', exact: true }).focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  // One page stands at the left, as Print does.
  expect(await seenBesideFocus('Print')).toBe('Print');
});
