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

/** A figure is drawn when it comes near the screen, and a whole page brings all of them near: so it counts when two pictures in a row are equal. */
export const pictureAtRest = async (of: Page | Locator): Promise<Buffer> => {
  const options = { animations: 'disabled', caret: 'hide', ...('goto' in of ? { fullPage: true } : {}) } as const;
  let last = await of.screenshot(options);
  for (let tries = 0; tries < MOST_TRIES; tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const next = await of.screenshot(options);
    if (next.equals(last)) return next;
    last = next;
  }
  throw new Error(`The page does not come to rest: ${MOST_TRIES} pictures in a row were different.`);
};
