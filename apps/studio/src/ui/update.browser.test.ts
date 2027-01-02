import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import type { Plugin } from 'vite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { findWithAxe } from '../../tests/browser/access/axe.js';
import { findNoRoom } from '../../tests/browser/access/room.js';
import { collectionText } from '../../tests/browser/collection-tab.js';
import { launch } from '../../tests/browser/chromium.js';
import { openLiveSite, type LiveSite } from '../../tests/browser/live-site.js';
import { buildStudio } from '../../tests/browser/setup.js';
import { openSessionIn, rename } from '../../tests/browser/session-tab.js';
import { openStoreIn } from '../../tests/browser/store-tab.js';
import { limitStorage } from '../../tests/browser/studio.js';
import { olderAsana } from '../../tests/older-asana.js';
import { bundledText, libraryHash } from '../../tests/store-documents.js';

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };
/** For what happens by itself, on a busy machine. */
const SOON = { timeout: 10_000 };
const PRINT_MONDAY = '#/sheet/monday/print';

/** Changes one text of the source, so that the build after a change of the app is a real one. */
const changed = (file: string, from: string, to: string): Plugin => ({
  name: 'a-change-of-the-app',
  enforce: 'pre',
  transform: (code, id) => {
    if (!id.endsWith(file)) return null;
    if (!code.includes(from)) throw new Error(`${file} does not say ${from}`);
    return code.replace(from, to);
  },
});

const TOP_BAR = 'src/ui/top-bar.tsx';

let folder: string;
/** Four builds: one, the next, the one after that, and one that does not even start. */
let first: string;
let second: string;
let third: string;
let broken: string;
let browser: Browser;
let context: BrowserContext;
let site: LiveSite;
let page: Page;

const buildAs = async (name: string, ...plugins: Plugin[]): Promise<string> => {
  const out = join(folder, name);
  await buildStudio(out, plugins);
  return out;
};

beforeAll(async () => {
  browser = await launch();
  folder = await mkdtemp(join(tmpdir(), 'studio-update-'));
  // Four whole builds: on a machine that runs the other tests too they take minutes.
  first = await buildAs('first');
  second = await buildAs('second', changed(TOP_BAR, 'asanakit', 'asanakit 2'));
  third = await buildAs('third', changed(TOP_BAR, 'asanakit', 'asanakit 3'));
  broken = await buildAs('broken', changed('src/main.tsx', 'watchPlaces();', "throw new Error('broken');"));
}, 600_000);

afterAll(async () => {
  await browser.close();
  await rm(folder, { recursive: true, force: true });
});

/** The first visit is over when the worker has everything and looks after this page. */
const visit = async (address = ''): Promise<Page> => {
  const tab = await context.newPage();
  await tab.goto(`${site.address}/${address}`);
  await tab.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  return tab;
};

beforeEach(async () => {
  site = await openLiveSite(first);
  context = await browser.newContext({ viewport: LAPTOP });
  context.setDefaultTimeout(10_000);
  page = await visit();
});

afterEach(async () => {
  await context.close();
  await site.goAway();
});

const heading = (name: string, tab = page): Promise<void> => tab.getByRole('heading', { level: 1, name, exact: true }).waitFor();

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const footer = (): Locator => page.getByRole('textbox', { name: 'Footer' });

const wordmark = (tab = page): Promise<string | null> => tab.locator('.wordmark').textContent();

const notice = (tab = page): Locator => tab.locator('.update .message');

/** What the browser does when somebody comes back to a tab that was open for days. */
const comeBackTo = (tab: Page): Promise<unknown> => tab.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

/** Stays as long as the page is not loaded again. */
const mark = (tab: Page): Promise<unknown> => tab.evaluate(() => Object.assign(window, { isSamePage: true }));

const isSamePage = (tab: Page): Promise<boolean> => tab.evaluate(() => 'isSamePage' in window);

const addMonday = async (): Promise<void> => {
  const store = await openStoreIn(page);
  const text = 'asanakit: 4\nkind: sheet\nid: monday\nname: Monday\nsections:\n  - name: Practice\n    steps:\n      - pose: tadasana\n'
    + `poses: [{ id: tadasana, hash: ${await libraryHash('tadasana')} }]\n`;
  await store.change([{ do: 'add', text, origin: 'made-here' }]);
};

/** A sheet that was made with the earlier drawing. */
const addBack = async (): Promise<void> => {
    await (await openStoreIn(page)).change([{
      do: 'add', origin: 'made-here',
      text: `asanakit: 4\nkind: sheet\nid: back\nname: Back\nsections: [{ name: A, steps: [{ pose: ${olderAsana.id} }] }]\nposes: [{ id: ${olderAsana.id}, hash: ${olderAsana.hash} }]\n`,
    }]);
};

const keptFiles = (tab: Page): Promise<string[]> =>
  tab.evaluate(async () => (await (await caches.open('studio-app')).keys()).map(({ url }) => new URL(url).pathname));

const assetsOf = async (build: string): Promise<string[]> =>
  (await readdir(join(build, 'assets'))).map((name) => `/assets/${name}`);

describe('without a network, after one visit', () => {
  it('the Studio opens, finds, shows, copies, edits, previews and prints', async () => {
    await page.addInitScript(() => { Object.assign(window, { print: () => Object.assign(window, { isPrinted: true }) }); });
    await site.goAway();
    await page.reload();
    await heading('Home');
    await page.getByRole('link', { name: 'Asanas', exact: true }).click();
    await heading('Asanas');
    await page.getByRole('searchbox').first().fill('virabhadrasana');
    await page.getByRole('link', { name: /Warrior II\b/ }).first().click();
    await page.locator('h1', { hasText: 'Warrior II' }).waitFor();
    await page.goto(`${site.address}/#/sheet/hatha-beginner`);
    await button('Edit').click();
    await button('Rename').click();
    await page.getByLabel('Name of this sheet', { exact: true }).fill('Mine');
    await expect.poll(async () => (await (await openStoreIn(page)).list()).objects.length, SOON).toBe(1);
    const [own] = (await (await openStoreIn(page)).list()).objects;
    await page.goto(`${site.address}/#/sheet/${own?.id}/print`);
    await page.locator('.paper').first().waitFor();
    await footer().fill('Without a network');
    await page.locator('.paper-picture', { hasText: 'Without a network' }).first().waitFor();
    await button('Print').click();
    await page.waitForFunction(() => 'isPrinted' in window);
    await expect.poll(async () => (await (await openStoreIn(page)).read('sheet', own?.id ?? ''))?.text, SOON).toContain('Without a network');
    await page.reload();
    await page.locator('.paper-picture', { hasText: 'Without a network' }).first().waitFor();
  });

  it('every file of the app is there, also those that no page has asked for, and none is loaded twice', async () => {
    expect(await keptFiles(page)).toEqual(expect.arrayContaining(await assetsOf(first)));
    const assets = site.asked.filter((path) => path.startsWith('/assets/'));
    expect(assets).toHaveLength(new Set(assets).size);
  });

  it('a drawing from the site is there when it was opened before, and another is not', async () => {
    const [opened, other] = (await readdir(join(first, 'revisions'))).filter((name) => name.endsWith('.json')).map((name) => `/revisions/${name}`);
    const ask = (path = ''): Promise<string> =>
      page.evaluate((address) => fetch(address).then((response) => response.text(), () => 'no network'), path);
    const text = await ask(opened);
    expect(text).toContain('asanakit');
    // A page that says 404 is no drawing and is not kept.
    await ask('/revisions/none.pose.json');
    await expect.poll(() => page.evaluate(async () => (await (await caches.open('studio-drawings')).keys()).length), SOON).toBe(1);
    await site.goAway();
    expect(await ask(opened)).toBe(text);
    expect(await ask(other)).toBe('no network');
  });
});

const regular = async (): Promise<string> => (await assetsOf(first)).find((path) => /SourceSans3-Regular.*\.woff2$/.test(path)) ?? '';

/** Another device, which gets a text in place of this font. */
const firstVisitWithout = async (font: string): Promise<Page> => {
  site.spoil(font, 'robots.txt');
  const device = await browser.newContext({ viewport: LAPTOP });
  device.setDefaultTimeout(10_000);
  const tab = await device.newPage();
  await tab.goto(site.address);
  await tab.locator('.typeface-notice').waitFor();
  return tab;
};

/** Somebody comes back to the page until the worker has all of the Studio. */
const isKept = (tab: Page): Promise<void> => expect.poll(async () => {
  await comeBackTo(tab);
  return tab.evaluate(() => navigator.serviceWorker.controller?.state);
}, SOON).toBe('activated');

describe('a new version', () => {
  it('waits for the teacher, in every tab, and the work survives the reload', async () => {
    await addMonday();
    const other = await visit('#/sheet/hatha-beginner');
    await page.goto(`${site.address}/${PRINT_MONDAY}`);
    await footer().fill('Tues');
    await Promise.all([mark(page), mark(other)]);
    site.deploy(second);
    await comeBackTo(page);
    await notice().waitFor();
    await notice(other).waitFor();
    expect(await notice().locator('p').textContent()).toBe('New version ready');
    expect(await page.getByRole('status').filter({ hasText: 'New version ready' }).count()).toBe(1);
    // Nobody is interrupted: the field still has the focus, and typing goes on.
    await page.keyboard.type('day');
    expect(await isSamePage(page)).toBe(true);
    await button('Reload').evaluate((reload) => {
      // At once, before the pause after which work is stored by itself.
      (reload as HTMLButtonElement).click();
    });
    await page.waitForFunction(() => !('isSamePage' in window));
    await page.locator('.paper-picture', { hasText: 'Tuesday' }).first().waitFor();
    expect(await wordmark()).toBe('asanakit 2');
    expect((await (await openStoreIn(page)).read('sheet', 'monday'))?.text).toContain('footer: Tuesday');
    expect(await footer().inputValue()).toBe('Tuesday');
    expect(await notice().count()).toBe(0);

    // The other tab is still the one from before, and gets files that the site no longer has.
    expect([await isSamePage(other), await wordmark(other)]).toEqual([true, 'asanakit']);
    const old = (await assetsOf(first)).filter((path) => path.endsWith('.js'));
    const isMissing = await Promise.all(old.map(async (path) => (await fetch(`${site.address}${path}`)).status));
    expect(isMissing).toContain(404);
    expect(await other.evaluate((paths) => Promise.all(paths.map((path) => fetch(path).then(({ status }) => status))), old)).toEqual(old.map(() => 200));
    await other.getByRole('link', { name: 'Asanas', exact: true }).click();
    await heading('Asanas', other);

    // When the last page of the old version is gone, so are its files.
    await other.close();
    await page.reload();
    const wanted = await assetsOf(second);
    await expect.poll(async () => (await keptFiles(page)).filter((path) => path.startsWith('/assets/')).sort(), SOON).toEqual(wanted.sort());
  });

  it('stores the last change of an open collection before it reloads', async () => {
    const store = await openStoreIn(page);
    await store.change([{ do: 'add', text: collectionText('course', 'Course', ['pose tadasana']), origin: 'made-here' }]);
    await page.goto(`${site.address}/#/collection/course/edit`);
    await button('Rename').click();
    await mark(page);
    site.deploy(second);
    await comeBackTo(page);
    await notice().waitFor();
    await page.getByLabel('Name of this collection', { exact: true }).fill('Course in spring');
    // At once, before the pause after which work is stored by itself.
    await button('Reload').evaluate((reload) => { (reload as HTMLButtonElement).click(); });
    await page.waitForFunction(() => !('isSamePage' in window));
    await heading('Course in spring');
    expect((await (await openStoreIn(page)).read('collection', 'course'))?.name).toBe('Course in spring');
  });

  it('waits with the reload for an asana that was added while a drawing is on its way', async () => {
    const older = `/revisions/${olderAsana.hash.replace('sha256:', '')}.pose.json`;
    await addBack();
    site.spoil(older);
    await page.goto(`${site.address}/#/sheet/back/edit`);
    await page.locator('.builder-section .object-row').waitFor();
    await mark(page);
    site.deploy(second);
    await comeBackTo(page);
    await notice().waitFor();
    const release = site.hold(older);
    await page.locator('.builder-library').getByRole('searchbox').fill('Tree Pose');
    await button('Add Tree Pose').first().click();
    await button('Reload').click();
    await page.waitForTimeout(500);
    expect(await isSamePage(page)).toBe(true);
    release();
    await page.waitForFunction(() => !('isSamePage' in window));
    expect((await (await openStoreIn(page)).read('sheet', 'back'))?.text).toContain('pose: vrksasana');
  });

  it('can be put off, and the one after that says so again', async () => {
    site.deploy(second);
    await comeBackTo(page);
    await button('Close message').click();
    await expect.poll(() => notice().count(), SOON).toBe(0);
    await comeBackTo(page);
    site.deploy(third);
    // A browser that is still looking for the last one does not look a second time, so somebody comes back until it has.
    await expect.poll(async () => {
      await comeBackTo(page);
      return notice().count();
    }, SOON).toBe(1);
    await button('Reload').click();
    await expect.poll(() => wordmark().catch(() => ''), SOON).toBe('asanakit 3');
  });

  it('is reached with the keys, and by a finger on a phone, at the top wherever somebody reads', async () => {
    await page.setViewportSize(PHONE);
    await page.goto(`${site.address}/#/sheet/hatha-beginner`);
    await page.getByRole('listitem').last().scrollIntoViewIfNeeded();
    site.deploy(second);
    await comeBackTo(page);
    await notice().waitFor();
    expect((await notice().boundingBox())?.y).toBe(0);
    const sizes = await notice().getByRole('button').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ width, height }) => Math.min(width, height)));
    expect(sizes).toHaveLength(2);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
    for (const width of [PHONE.width, 320, LAPTOP.width]) {
      await page.setViewportSize({ ...PHONE, width });
      expect([...await findWithAxe(page), ...await findNoRoom(page)]).toEqual([]);
    }
    await page.setViewportSize(PHONE);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await button('Reload').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => wordmark().catch(() => ''), SOON).toBe('asanakit 2');
    await heading('Hatha Beginner Flow');
  });

  it('does not reload when the last change cannot be stored, and does after a retry', async () => {
    await mark(page);
    site.deploy(second);
    await comeBackTo(page);
    await notice().waitFor();
    await limitStorage(page, 1);
    const session = await openSessionIn(page, 'pose', { text: bundledText('tadasana') });
    await rename(session, 'Never lost');
    await button('Reload').click();
    await page.getByRole('alert').getByText('Studio could not store your last change, so it did not reload.').waitFor();
    expect(await isSamePage(page)).toBe(true);
    await limitStorage(page, 1e9);
    await notice().getByRole('button', { name: 'Retry' }).click();
    await page.waitForFunction(() => !('isSamePage' in window));
    await heading('Home');
    expect((await (await openStoreIn(page)).list()).objects.map(({ name }) => name)).toEqual(['Never lost']);
  });

  it.each([
    { of: 'an asana', address: '#/asana/tadasana/edit', way: 'Open the asana' },
    { of: 'an asana in a sheet', address: '#/sheet/monday/edit/asana/1-1', way: 'Open the sheet' },
  ])('does not reload while the text of $of is not valid yet, also when its editor was left, and leads to it', async ({ address, way }) => {
    const openPrecise = async (): Promise<void> => {
      await page.goto(`${site.address}/${address}`);
      await page.getByRole('tab', { name: 'Precise' }).click();
    };
    await addMonday();
    await mark(page);
    await openPrecise();
    await page.locator('summary', { hasText: 'Text' }).click();
    await page.getByLabel('YAML text').fill('asanakit: 4\n');
    await page.getByText('Not valid yet').waitFor();
    await page.goto(`${site.address}/#/asanas`);
    await heading('Asanas');
    site.deploy(second);
    await comeBackTo(page);
    await button('Reload').click();
    await page.getByRole('alert').getByText(/^The text of 'Mountain Pose.*' is not valid yet/).waitFor();
    expect(await isSamePage(page)).toBe(true);
    for (const width of [320, PHONE.width, LAPTOP.width]) {
      await page.setViewportSize({ ...LAPTOP, width });
      expect([...await findWithAxe(page), ...await findNoRoom(page)]).toEqual([]);
    }
    await button(way).click();
    await page.waitForFunction((hash) => location.hash !== hash, '#/asanas');
    await openPrecise();
    expect(await page.getByLabel('YAML text').inputValue()).toBe('asanakit: 4\n');
    await button('Back to the asana as it is').click();
    await notice().getByRole('button', { name: 'Retry' }).click();
    await page.waitForFunction(() => !('isSamePage' in window));
  });
});

describe('nobody is stuck', () => {
  it('on a wrong drawing that the device has kept: Retry brings the right one, which is there without a network', async () => {
    const [older, now] = [olderAsana.hash, await libraryHash(olderAsana.id)].map((hash) => `/revisions/${hash.replace('sha256:', '')}.pose.json`);
    await addBack();
    site.spoil(older, now);
    await page.goto(`${site.address}/#/sheet/back`);
    await page.locator('.message', { hasText: 'could not be loaded' }).waitFor();
    site.spoil(undefined);
    await button('Retry').click();
    await page.locator('.step .figure-drawing > svg').first().waitFor();
    await site.goAway();
    await page.reload();
    await page.locator('.step .figure-drawing > svg').first().waitFor();
  });

  it.each([
    ['a page', 'index.html'], ['a text', 'robots.txt'], ['an empty script', 'empty.js'],
  ])('on half a version: a script that comes as %s is not taken, and the next try gets it', async (_what, by) => {
    await writeFile(join(second, 'empty.js'), '');
    const [late = ''] = (await assetsOf(second)).filter((path) => path.includes('sheet-cover'));
    site.deploy(second);
    site.spoil(late, by);
    await comeBackTo(page);
    await expect.poll(() => site.asked, SOON).toContain(late);
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.installing === null);
    expect(await notice().count()).toBe(0);
    await page.reload();
    await heading('Home');
    expect(await wordmark()).toBe('asanakit');
    site.spoil(undefined);
    await expect.poll(async () => {
      await comeBackTo(page);
      return notice().count();
    }, SOON).toBe(1);
  });

  it('on a wrong answer for the typeface at the first visit: Retry asks the site and not the browser, and only then the Studio is kept', async () => {
    const tab = await firstVisitWithout(await regular());
    expect(await tab.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active ?? null)).toBeNull();
    site.spoil(undefined);
    await tab.getByRole('button', { name: 'Retry' }).click();
    await heading('Home', tab);
    await isKept(tab);
    await tab.context().close();
  });

  it('without the typeface: the next version is found all the same, and Retry opens it', async () => {
    const tab = await firstVisitWithout(await regular());
    site.spoil(undefined);
    site.deploy(second);
    await isKept(tab);
    await tab.getByRole('button', { name: 'Retry' }).click();
    await expect.poll(() => wordmark(tab).catch(() => ''), SOON).toBe('asanakit 2');
    await tab.context().close();
  });

  it('on a wrong font that the device has kept: the site is asked, and its answer is kept instead', async () => {
    await page.evaluate(async (path) => (await caches.open('studio-app')).put(path, new Response('Log in first.')), await regular());
    await page.reload();
    await heading('Home');
    await site.goAway();
    await page.reload();
    await heading('Home');
  });

  it.each([
    ['names no file at all', (): string => ''],
    ['has our style sheet and no script', (assets: readonly string[]): string => `<link rel="stylesheet" href="${assets.find((path) => path.endsWith('.css'))}">`],
  ])('on a page that says to come back later and %s: it is not kept as the app', async (_what, head) => {
    await writeFile(join(second, 'later.html'), `<!doctype html><title>Later</title>${head(await assetsOf(second))}<p>Come back later.</p>`);
    const before = site.asked.filter((path) => path === '/').length;
    site.deploy(second);
    site.spoil('/', 'later.html');
    await comeBackTo(page);
    await expect.poll(() => site.asked.filter((path) => path === '/').length, SOON).toBeGreaterThan(before);
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.installing === null);
    await page.reload();
    await heading('Home');
    expect(await wordmark()).toBe('asanakit');
    site.spoil(undefined);
    await expect.poll(async () => {
      await comeBackTo(page);
      return notice().count();
    }, SOON).toBe(1);
  });

  it('on a broken version: a reload is enough once a good one is there', async () => {
    site.deploy(broken);
    await comeBackTo(page);
    await button('Reload').click();
    await page.waitForFunction(() => document.querySelector('#app')?.children.length === 0);
    site.deploy(third);
    await expect.poll(async () => {
      await page.reload();
      return page.locator('.wordmark').textContent({ timeout: 5000 }).catch(() => '');
    }, { timeout: 20_000, interval: 500 }).toBe('asanakit 3');
  });
});
