/** What the other tests rely on: a style that the policy stops is found in both engines, and the camera is not taken for one. */
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { launch } from './engine.js';
import { watchPolicy } from './policy.js';
import { secureStudio } from './studio.js';

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(() => browser.close());

const visit = async (way: (page: Page) => Promise<unknown>): Promise<() => void> => {
  const context = await browser.newContext();
  const assertPolicy = await watchPolicy(context);
  const page = await context.newPage();
  await page.goto(`${secureStudio()}/#/library`);
  await page.getByRole('heading', { level: 1, name: 'Library' }).waitFor();
  await way(page);
  await page.waitForTimeout(300);
  await context.close();
  return assertPolicy;
};

it('a picture of the page is allowed', async () => {
  expect(await visit((page) => page.screenshot())).not.toThrow();
});

it('a style element made by code is found', async () => {
  const assertPolicy = await visit((page) => page.evaluate(() => {
    const style = document.createElement('style');
    style.textContent = 'body { color: red }';
    document.head.append(style);
  }));
  expect(assertPolicy).toThrow('what the policy');
});

it('a style attribute set by code is found', async () => {
  expect(await visit((page) => page.evaluate(() => { document.body.setAttribute('style', 'color: red'); }))).toThrow('what the policy');
});
