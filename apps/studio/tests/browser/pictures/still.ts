/** What makes two pictures of one state equal: one clock for all, edges that are always rounded in one way, and a page on which nothing is under way. */
import type { BrowserContext, Locator, Page } from 'playwright';

/**
 * Chromium draws only what is new again and puts layers together with soft edges, so the edge of a box depends on what was there before, by
 * one step of a colour. With these it draws everything, and every time in the same way.
 */
const EVEN_EDGES = ['--disable-partial-raster', '--disable-composited-antialiasing', '--force-color-profile=srgb'];

/** Just after noon, so that no minute ends while a state is reached. */
const NOON = new Date(2027, 5, 15, 12, 0, 2).getTime();

/** Every page lives at noon of that day. The time goes on, so what was stored later is later. */
const setClock = (shift: number): void => {
  const RealDate = Date;
  globalThis.Date = class extends RealDate {
    constructor(...given: readonly unknown[]) {
      super(...(given.length === 0 ? [RealDate.now() + shift] : given) as [number]);
    }

    static override now(): number {
      return RealDate.now() + shift;
    }
  } as DateConstructor;
};

interface Watched extends Window {
  /** Every timer that will soon change the page, and every question that a worker has not answered yet. */
  readonly underWay: () => number;
}

/** The Studio asks a worker for the pages of a sheet and for the check of a body, and gets one answer to each question. */
const countWork = (soon: number): void => {
  const timers = new Set<unknown>();
  const questions = new Map<Worker, number>();
  const { setTimeout: start, clearTimeout: stop } = globalThis;
  Object.assign(globalThis, {
    underWay: () => timers.size + [...questions.values()].reduce((sum, count) => sum + count, 0),
    setTimeout: (run: (...given: unknown[]) => void, after = 0, ...given: unknown[]) => {
      const timer = start(() => { timers.delete(timer); run(...given); }, after);
      if (after <= soon) timers.add(timer);
      return timer;
    },
    clearTimeout: (timer: ReturnType<typeof setTimeout> | undefined) => { timers.delete(timer); stop(timer); },
  });
  globalThis.Worker = class extends Worker {
    override postMessage(...given: readonly unknown[]): void {
      if (!questions.has(this)) this.addEventListener('message', () => questions.set(this, (questions.get(this) ?? 1) - 1));
      questions.set(this, (questions.get(this) ?? 0) + 1);
      super.postMessage(...given as [unknown]);
    }

    override terminate(): void {
      questions.delete(this);
      super.terminate();
    }
  };
};

/** For `openForEachTest`: a browser whose pictures can be compared. */
export const STILL = {
  args: EVEN_EDGES,
  prepare: async (context: BrowserContext): Promise<void> => {
    await context.addInitScript(setClock, NOON - Date.now());
    await context.addInitScript(countWork, 2000);
  },
};

const MOST_TRIES = 20;

/** The cards of the Library go on for more than this, all in one form. */
const HIGHEST = 3000;

/**
 * Makes the window as high as what is in it. Playwright can take a picture of a whole page by itself, but it changes the window for each
 * one and back, and then the edges of two pictures are rounded in two ways. Gives back whether more is seen now than before.
 */
export const showWhole = async (page: Page): Promise<boolean> => {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const needed = await page.evaluate(() => document.documentElement.scrollHeight);
  if (needed <= height) return false;
  await page.setViewportSize({ width, height: Math.min(needed, HIGHEST) });
  return true;
};

const nothingUnderWay = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.fonts.status === 'loaded' && (window as unknown as Watched).underWay() === 0);

/** A figure is drawn a moment after its place is seen, so a picture counts when the next one is equal and nothing was under way for both. */
export const pictureAtRest = async (of: Page | Locator): Promise<Buffer> => {
  const page = 'goto' in of ? of : of.page();
  const take = async (): Promise<Buffer> => {
    await nothingUnderWay(page);
    return of.screenshot({ animations: 'disabled', caret: 'hide' });
  };
  let last = await take();
  for (let tries = 0; tries < MOST_TRIES; tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const next = await take();
    if (next.equals(last)) return next;
    last = next;
  }
  throw new Error(`The page does not come to rest: ${MOST_TRIES} pictures in a row were different.`);
};
