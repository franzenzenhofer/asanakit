/** What makes two pictures of one state equal: a clock that always says the same, and a page that has come to rest. */
import type { BrowserContext, Locator, Page } from 'playwright';

/** Just after noon, so that no minute ends while a state is reached. */
const NOON = new Date(2027, 5, 15, 12, 0, 2).getTime();

/** Every page of this browser lives at noon of that day. The time goes on, so what was stored later is later. */
export const stopClock = (context: BrowserContext): Promise<unknown> => context.addInitScript((shift) => {
  const RealDate = Date;
  globalThis.Date = class extends RealDate {
    constructor(...given: readonly unknown[]) {
      super(...(given.length === 0 ? [RealDate.now() + shift] : given) as [number]);
    }

    static override now(): number {
      return RealDate.now() + shift;
    }
  } as DateConstructor;
}, NOON - Date.now());

const MOST_TRIES = 20;

/** The cards of the Library go on for more than this, all in one form. */
const HIGHEST = 6000;

/**
 * Makes the window as high as what is in it. Playwright can take a picture of a whole page by itself, but it changes the window for each
 * one and back, and then the edges of two pictures are rounded in two ways.
 */
export const showWhole = async (page: Page): Promise<void> => {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const needed = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height: Math.min(Math.max(height, needed), HIGHEST) });
};

/** A figure is drawn a moment after its place is seen, so a picture counts when the next one is equal. */
export const pictureAtRest = async (of: Page | Locator): Promise<Buffer> => {
  const options = { animations: 'disabled', caret: 'hide' } as const;
  let last = await of.screenshot(options);
  for (let tries = 0; tries < MOST_TRIES; tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const next = await of.screenshot(options);
    if (next.equals(last)) return next;
    last = next;
  }
  throw new Error(`The page does not come to rest: ${MOST_TRIES} pictures in a row were different.`);
};
