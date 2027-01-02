/** The Studio opens without a connection after one visit, in the engine of every iPhone too, and under the policy of the live site. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { launch } from '../browser/engine.js';
import { openLiveSite, type LiveSite } from '../browser/live-site.js';
import { watchPolicy } from '../browser/policy.js';
import { buildStudio } from '../browser/setup.js';

let folder: string;
let site: LiveSite;
let browser: Browser;

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'studio-offline-'));
  await buildStudio(join(folder, 'out'));
  site = await openLiveSite(join(folder, 'out'));
  browser = await launch();
}, 120_000);

afterAll(async () => {
  await browser.close();
  await rm(folder, { recursive: true, force: true });
});

it('opens an asana and a sheet without a connection, after one visit to the Library', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const assertPolicy = await watchPolicy(context);
  const page = await context.newPage();
  const sees = (name: string): Promise<void> => page.getByRole('heading', { level: 1, name, exact: true }).waitFor();
  await page.goto(`${site.address}/#/library`);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  await site.goAway();

  await page.reload();
  await sees('Library');
  await page.goto(`${site.address}/#/asana/vrksasana`);
  await sees('Tree Pose');
  await page.goto(`${site.address}/#/sheet/hatha-beginner`);
  await sees('Hatha Beginner Flow');
  expect(await page.evaluate(() => caches.keys())).toEqual(['studio-app']);
  await context.close();
  assertPolicy();
}, 60_000);
