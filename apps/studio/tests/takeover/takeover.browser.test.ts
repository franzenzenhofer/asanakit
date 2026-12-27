import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { launch } from '../browser/chromium.js';
import { openLiveSite, type LiveSite } from '../browser/live-site.js';
import { buildStudio } from '../browser/setup.js';
import { buildAppBefore } from './app-before.js';

let folder: string;
let before: string;
let now: string;
let browser: Browser;
let site: LiveSite;

beforeAll(async () => {
  browser = await launch();
  folder = await mkdtemp(join(tmpdir(), 'studio-takeover-'));
  await mkdir(join(folder, 'before'));
  before = buildAppBefore(join(folder, 'before'));
  now = join(folder, 'now');
  await buildStudio(now);
  site = await openLiveSite(before);
}, 180_000);

afterAll(async () => {
  await browser.close();
  await site.goAway();
  await rm(folder, { recursive: true, force: true });
});

const TADASANA = 'poses/yoga/standing/tadasana.pose.yaml';
const BEFORE = 'asanakit Studio - the asana editor';

const cacheNames = (page: Page): Promise<string[]> => page.evaluate(() => caches.keys());

const stored = (page: Page): Promise<string> => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

/** One asana as that app saves it. Anything else it would move aside at its next start. */
const savedBefore = async (): Promise<string> => {
  const yaml = await readFile(join(folder, 'before', TADASANA), 'utf8');
  return JSON.stringify([{ id: 'my-tadasana', name: 'My Tadasana', yaml, savedAt: '2026-12-01T08:00:00.000Z' }]);
};

/** As somebody does it who looks at the page for a moment and comes back later. Gives the title of each page they saw. */
const comeBackUntil = async (page: Page, title: string): Promise<string[]> => {
  const seen: string[] = [];
  while (!seen.includes(title) && seen.length < 6) {
    await page.goto('about:blank');
    await page.goto(site.address);
    await page.waitForTimeout(3000);
    seen.push(await page.title());
  }
  return seen;
};

it('a visitor of the app before gets the Studio by coming back, with nothing left of the worker of before', async () => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto(site.address);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  expect(await page.title()).toBe(BEFORE);
  expect((await cacheNames(page)).join()).toContain('workbox-precache');
  await page.evaluate((saved) => { localStorage.setItem('asanakit.my-poses', saved); }, await savedBefore());
  const work = await stored(page);

  site.deploy(now);
  const seen = await comeBackUntil(page, 'Library - asanakit Studio');
  expect(seen.at(-1)).toBe('Library - asanakit Studio');
  // The worker of before answers until the new one has everything. That is one visit, or two in a row.
  expect(seen.length).toBeLessThanOrEqual(3);
  expect(seen.slice(0, -1).filter((title) => title !== BEFORE)).toEqual([]);
  await expect.poll(() => cacheNames(page), { timeout: 10_000 }).toEqual(['studio-app']);
  // Nobody reads the work of before, and nobody throws it away.
  expect(await stored(page)).toBe(work);

  await site.goAway();
  await page.reload();
  await page.getByRole('heading', { level: 1, name: 'Library' }).waitFor();
  await page.goto(`${site.address}/#/sheet/hatha-beginner`);
  await page.getByRole('heading', { level: 1, name: 'Hatha Beginner Flow' }).waitFor();
  await site.comeBack();

  // An address of before that the Studio does not have says so, and the way on is there.
  await page.goto(`${site.address}/#/editor`);
  await page.getByRole('heading', { level: 1, name: 'Page not found' }).waitFor();
  await page.getByRole('link', { name: 'Library', exact: true }).first().click();
  await page.getByRole('heading', { level: 1, name: 'Library' }).waitFor();
}, 90_000);
