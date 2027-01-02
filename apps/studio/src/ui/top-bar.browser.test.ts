/** The first line of every screen: to the settings and back to the same place, and Home. That it is there on every screen is asked in `src/screens/access`. */
import { describe, expect, it } from 'vitest';
import { LAPTOP, open, openForEachTest, page, title } from '../../tests/browser/builder-tab.js';
import { TABLE } from '../../tests/browser/access/table.js';

openForEachTest();

/** What somebody sees scrolls: the dialog, or the window with its parts where there is none. */
const SCROLLING = 'html:not(:has(dialog[open])), html:not(:has(dialog[open])) main *, dialog[open] *';

const scrolled = (): Promise<number[]> => page.evaluate((all) =>
  [...document.querySelectorAll(all)].map(({ scrollTop }) => Math.round(scrollTop)).filter((top) => top > 0), SCROLLING);

/** As far as it goes, but not to the end of a long page. */
const scrollDown = (): Promise<void> => page.evaluate((all) => {
  for (const element of document.querySelectorAll(all)) {
    if (['auto', 'scroll'].includes(getComputedStyle(element).overflowY) || element === document.documentElement) element.scrollTo(0, 300);
  }
}, SCROLLING);

/** By itself, because a finger would first have to bring the icon into view. */
const tap = (link: '.settings-link' | '.logo'): Promise<void> =>
  page.locator(`.top-bar > ${link}`).last().evaluate((one) => { (one as HTMLElement).click(); });

/** The first screen of every page. The settings themselves are where the icon leads. */
const SCREENS = Object.entries(TABLE).filter(([name]) => !['settings', 'unknown'].includes(name)).map(([name, [state]]) => ({ name, state }));

describe.each([['phone', undefined], ['laptop', LAPTOP]] as const)('on a %s', (device, size) => {
  it.each(SCREENS.filter(({ state: { only = device } }) => only === device))('the settings lead back to the same place of $name', async ({ state }) => {
    if (size !== undefined) await page.setViewportSize(size);
    await state.reach();
    await page.waitForTimeout(800);
    await scrollDown();
    const [address, before] = [page.url(), await scrolled()];
    await tap('.settings-link');
    await title('Settings').waitFor();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    // At the end of a page whose height is no whole number, a browser may stop one pixel earlier.
    await expect.poll(async () => { const now = await scrolled(); return now.length === before.length && now.every((top, i) => Math.abs(top - (before[i] ?? 0)) <= 1); }).toBe(true);
    expect(page.url()).toBe(address);
  });
});

it('the logo leads Home, also out of a dialog', async () => {
  for (const address of ['#/asanas', '#/asana/vrksasana/edit', '#/asana/vrksasana/share', '#/settings']) {
    await open(address);
    await page.locator('h1').first().waitFor();
    await tap('.logo');
    await title('Home').waitFor();
    expect(await page.locator('dialog').count()).toBe(0);
  }
});

it('a phone has the two places below Home and Asanas alone, and a laptop has them everywhere', async () => {
  const links = (): Promise<string[]> => page.locator('nav[aria-label="Main"] a').allTextContents();
  for (const [address, hasThem] of [['#/home', true], ['#/asanas', true], ['#/asana/vrksasana', false], ['#/sheet/hatha-beginner', false], ['#/asana/vrksasana/edit', false], ['#/settings', false]] as const) {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(address);
    await page.locator('h1').first().waitFor();
    expect(await links(), address).toEqual(hasThem ? ['Home', 'Asanas'] : []);
    await page.setViewportSize(LAPTOP);
    await expect.poll(links, { message: address }).toEqual(['Home', 'Asanas']);
  }
});
