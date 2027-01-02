import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { launch } from '../../tests/browser/chromium.js';
import { clearStorage, secureStudio } from '../../tests/browser/studio.js';

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

/** Work that keeps its transaction busy until the browser ends it. As text, because the page has to import the module itself. */
const ENDLESS = `import('/db.js').then(({ answerOf, inStores }) => inStores('readwrite', async ({ objects }) => {
  for (;;) {
    await answerOf(objects.count());
    window.isBusy = true;
  }
})).then(() => 'stored', (error) => error.fault)`;

it('gives the reason of the browser when the browser itself ends a transaction', async () => {
  const page = await browser.newPage();
  await page.goto(secureStudio());
  const ended = page.evaluate(ENDLESS);
  await page.waitForFunction(() => 'isBusy' in window);
  await clearStorage(page);
  expect(await ended).toEqual({ code: 'storage-failed', reason: expect.stringContaining('Connection is closing') as string });
});
