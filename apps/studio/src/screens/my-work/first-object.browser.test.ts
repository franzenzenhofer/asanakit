import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { openStoreIn } from '../../../tests/browser/store-tab.js';
import { secureStudio } from '../../../tests/browser/studio.js';
import { poseText } from '../../../tests/store-documents.js';

let browser: Browser;
let context: BrowserContext;
let page: Page;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

afterEach(() => context.close());

/**
 * `standalone` is what Safari on an iPhone tells a page: false in a tab, true on the home screen. No other browser has it, so
 * without it this is any other device. The page of a test counts how often it asks for storage that stays.
 */
const start = async ({ standalone }: { readonly standalone?: boolean | undefined } = {}): Promise<void> => {
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await context.addInitScript((value) => {
    if (value !== null) Object.defineProperty(navigator, 'standalone', { value });
    const persist = navigator.storage.persist.bind(navigator.storage);
    navigator.storage.persist = (): Promise<boolean> => {
      sessionStorage.setItem('asked', String(Number(sessionStorage.getItem('asked')) + 1));
      return persist();
    };
  }, standalone ?? null);
  page = await context.newPage();
  await page.goto(secureStudio());
};

const go = (address: string): Promise<void> => page.evaluate((to) => { location.hash = to; }, address);
const button = (name: string): Locator => page.getByRole('button', { name, exact: true });
const invitation = (): Locator => page.getByRole('dialog', { name: 'Add Studio to your home screen, so your work stays' });
const line = (): Locator => page.locator('.backup-line');
const inBuilder = (): Promise<void> => page.waitForURL(/#\/sheet\/[^/]+\/edit$/);
const newSheet = async (): Promise<void> => {
  await go('#/home');
  await button('New sheet').click();
  await inBuilder();
};
const importTwo = async (): Promise<void> => {
  await go('#/import');
  const file = ['tree', 'palm'].map((id) => poseText(id, id)).join('---\n');
  await page.locator('input[type="file"]').setInputFiles({ name: 'a.yaml', mimeType: 'text/plain', buffer: Buffer.from(file) });
  await button('Import').click();
};
const count = async (): Promise<number> => (await (await openStoreIn(page)).refs()).length;
const asked = (): Promise<number> => page.evaluate(() => Number(sessionStorage.getItem('asked')));

describe('in a tab on an iPhone', () => {
  it('nothing comes between two changes, and the two steps are shown once, when the work is looked at', async () => {
    await start({ standalone: false });
    await go('#/asana/virabhadrasana-b');
    await button('Edit').click();
    await page.getByLabel('Name', { exact: true }).fill('Mine');
    await page.waitForTimeout(500);
    expect(await invitation().count()).toBe(0);
    await button('Save').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    await expect.poll(count).toBe(2);
    await invitation().waitFor();
    expect(await invitation().getByRole('listitem').count()).toBe(2);
    await button('Not now').click();
    await invitation().waitFor({ state: 'detached' });
    await go('#/home');
    await button('New sheet').click();
    await inBuilder();
    await go('#/home');
    await button('New sheet').waitFor();
    expect(await count()).toBe(3);
    expect(await invitation().count()).toBe(0);
  });

  it('the logo leads Home and takes the question away', async () => {
    await start({ standalone: false });
    await importTwo();
    await invitation().waitFor();
    await invitation().getByRole('link', { name: 'asanakit' }).click();
    await button('New sheet').waitFor();
    expect(await invitation().count()).toBe(0);
  });

  it('Home warns until there is a backup, whatever its age is then', async () => {
    await start({ standalone: false });
    await newSheet();
    await go('#/home');
    await invitation().waitFor();
    await page.keyboard.press('Escape');
    await line().getByText('Safari deletes this work after 7 days').waitFor();
    expect(await line().getAttribute('data-due')).toBe('true');
    await page.reload();
    await line().getByText('Safari deletes this work after 7 days').waitFor();
    await Promise.all([page.waitForEvent('download'), button('Back up now').click()]);
    await line().getByText('Last backup today', { exact: true }).waitFor();
    expect(await line().getAttribute('data-due')).toBe('false');
  });

  it('a file is brought in first, because what it brings does not move along either', async () => {
    await start({ standalone: false });
    await importTwo();
    await invitation().waitFor();
    expect(await count()).toBe(2);
    await button('Not now').click();
    await page.locator('.message', { hasText: '2 added.' }).waitFor();
  });

  it('it fits the phone and a finger, and a screen reader begins at its title', async () => {
    await start({ standalone: false });
    await newSheet();
    await go('#/home');
    await invitation().waitFor();
    await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe('Add Studio to your home screen, so your work stays');
    expect((await button('Not now').boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect(await invitation().evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)).toBe(0);
  });
});

it.each([['on the home screen', true], ['in any other browser', undefined]])('%s nobody is asked, and nothing warns', async (_, standalone) => {
  await start({ standalone });
  await go('#/home');
  await button('New sheet').click();
  await inBuilder();
  expect(await invitation().count()).toBe(0);
  await go('#/home');
  await page.getByRole('heading', { name: 'Continue' }).waitFor();
  expect(await line().count()).toBe(0);
  await go('#/home/sheets');
  await line().getByText('No backup yet', { exact: true }).waitFor();
});

it('the browser is asked to keep the storage with the first object, not before, and once', async () => {
  await start();
  await go('#/home');
  await button('New sheet').waitFor();
  await go('#/asanas');
  await page.getByRole('searchbox').waitFor();
  expect(await asked()).toBe(0);
  for (const total of [1, 2]) {
    await go('#/home');
    await button('New sheet').click();
    await inBuilder();
    expect(await count()).toBe(total);
    await expect.poll(asked).toBe(1);
  }
});
