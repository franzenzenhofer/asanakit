import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { askDatabase, openStoreIn } from '../../../tests/browser/store-tab.js';
import { clearStorage, limitStorage, secureStudio } from '../../../tests/browser/studio.js';
import { faultOf, mine, poseText } from '../../../tests/store-documents.js';
import { STYLE_CHOICES } from '../../engine/settings.js';
import type { ObjectStore } from '../../store/objects.js';

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };

let browser: Browser;
let context: BrowserContext;
let page: Page;
let store: ObjectStore;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

const start = async (quota?: number): Promise<void> => {
  context = await browser.newContext({ viewport: PHONE });
  page = await context.newPage();
  await page.goto(secureStudio());
  if (quota !== undefined) await limitStorage(page, quota);
  store = await openStoreIn(page);
};

beforeEach(() => start());

afterEach(() => context.close());

const go = (address: string): Promise<void> => page.evaluate((to) => { location.hash = to; }, address);
const button = (name: string): Locator => page.getByRole('button', { name, exact: true });
const radio = (name: string): Locator => page.getByRole('radio', { name, exact: true });
/** The styles of all figures on the page, once there is one. */
const styles = async (): Promise<string[]> => {
  await page.locator('.figure-drawing svg').first().waitFor();
  return page.locator('.figure-drawing svg').evaluateAll((drawn) => [...new Set(drawn.map((svg) => svg.getAttribute('data-style') ?? 'none'))]);
};
const stored = (): Promise<unknown> => askDatabase(page, 'get', 'chosen', 'settings');
const choose = async (name: string): Promise<void> => {
  await go('#/settings');
  await page.locator('label', { hasText: name }).click();
  await expect.poll(stored).not.toBeUndefined();
};

const OWN_STYLE = 'asanakit: 3\nkind: sheet\nid: solid\nname: Solid\nprint: { style: solid }\nsections: [{ name: One, steps: [{ pose: savasana }] }]\nposes: [{ id: savasana, name: Corpse }]\n';

describe('the figure style', () => {
  it('is hand-drawn on a fresh device, on every screen, and nothing is stored', async () => {
    for (const address of ['#/library', '#/asana/virabhadrasana-b', '#/sheet/hatha-beginner']) {
      await go(address);
      expect(await styles(), address).toEqual(['stick']);
    }
    await go('#/settings');
    await page.getByRole('heading', { level: 1, name: 'Settings' }).waitFor();
    expect(await radio('Hand-drawn Default').isChecked()).toBe(true);
    expect(await stored()).toBeUndefined();
  });

  it('is offered as the engine lists it, each with the same asana in that style', async () => {
    await go('#/settings');
    const rows = page.locator('.radio-row');
    await expect.poll(() => rows.locator('svg').count()).toBe(STYLE_CHOICES.length);
    expect(await rows.locator('.radio-text').evaluateAll((all) => all.map(({ firstChild }) => firstChild?.textContent))).toEqual(STYLE_CHOICES.map(({ label }) => label));
    expect(await rows.locator('svg').evaluateAll((all) => all.map((svg) => svg.getAttribute('data-style')))).toEqual(STYLE_CHOICES.map(({ value }) => value));
  });

  it('Ruled redraws the Library, survives a reload, reaches the files of an asana, and a new sheet prints ruled', async () => {
    await choose('Ruled');
    await go('#/library');
    await page.getByRole('searchbox').fill('savasana');
    expect(await styles()).toEqual(['blueprint']);
    await page.reload();
    expect(await styles()).toEqual(['blueprint']);

    await go('#/asana/savasana/export');
    const [download] = await Promise.all([page.waitForEvent('download'), button('Save SVG').click()]);
    expect(await readFile(await download.path(), 'utf8')).toContain('data-style="blueprint"');

    await go('#/my-work');
    await button('New sheet').click();
    await page.waitForURL(/sheet\/new-sheet-.*\/edit/);
    store = await openStoreIn(page);
    expect((await store.list()).objects.map(({ text }) => text)).toEqual([expect.stringContaining('style: blueprint')]);
  });

  it('a sheet that names its own style keeps it, and one that is there already is not touched', async () => {
    await store.change([{ do: 'add', ...mine(OWN_STYLE) }]);
    await choose('Ruled');
    await go('#/sheet/solid');
    await page.getByRole('heading', { level: 1, name: 'Solid' }).waitFor();
    expect(await styles()).toEqual(['solid']);
    await go('#/sheet/hatha-beginner');
    await page.getByRole('heading', { level: 1, name: 'Hatha Beginner Flow' }).waitFor();
    expect(await styles()).toEqual(['stick']);
  });

  it('reaches another tab at once', async () => {
    const other = await context.newPage();
    await other.goto(`${secureStudio()}/#/asana/savasana`);
    await other.locator('svg[data-style="stick"]').first().waitFor();
    await choose('Outline');
    await other.locator('svg[data-style="outline"]').first().waitFor();
  });

  it('that this Studio does not have is said on every page, and gone with the next choice', async () => {
    const broken = { style: 'ink', paper: 'a4', startSide: 'right' };
    await askDatabase(page, 'put', broken, 'settings');
    await page.reload();
    await page.locator('.message-error', { hasText: "this Studio has no figure style 'ink'" }).waitFor();
    expect(await styles()).toEqual(['stick']);
    expect(await stored()).toEqual(broken);
    await button('Open Settings').click();
    await page.getByRole('heading', { level: 1, name: 'Settings' }).waitFor();
    await page.locator('label', { hasText: 'Ruled' }).click();
    await expect.poll(() => page.locator('.message-error').count()).toBe(0);
    expect(await stored()).toEqual({ ...broken, style: 'blueprint' });
  });
});

describe('Settings', () => {
  it('has the paper and the side for new sheets, and Back leads to My work', async () => {
    await go('#/my-work');
    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByRole('radiogroup', { name: 'Paper size' }).getByText('Letter').click();
    await page.getByRole('radiogroup', { name: 'Start side' }).getByText('Left').click();
    await expect.poll(stored).toEqual({ style: 'stick', paper: 'letter', startSide: 'left' });
    await button('Back').click();
    await page.getByRole('heading', { level: 1, name: 'My work' }).waitFor();
    await button('New sheet').click();
    await page.waitForURL(/sheet\/new-sheet-.*\/edit/);
    const [{ text } = { text: '' }] = (await store.list()).objects;
    expect(text).toMatch(/startSide: left/);
    expect(text).toMatch(/paper: letter/);
  });

  it('keeps the last value that was stored when a new one cannot be, and offers Retry', async () => {
    await context.close();
    await start(1_000_000);
    await choose('Ruled');
    const fill = async (letters: number): Promise<void> => {
      for (let n = 0; n < 60; n += 1) await store.change([{ do: 'add', ...mine(poseText(`big-${letters}-${n}`, `Big ${randomBytes(letters).toString('hex')}`)) }]);
    };
    expect(await faultOf(fill(50_000))).toEqual({ code: 'storage-full' });
    await limitStorage(page, 1_000);
    let tries = 0;
    const addOne = (): Promise<unknown> => store.change([{ do: 'add', ...mine(poseText(`small-${tries += 1}`, 'Small')) }]);
    await expect.poll(() => faultOf(addOne()).then(({ code }) => code, () => 'stored'), { timeout: 20_000 }).toBe('storage-full');
    await page.locator('label', { hasText: 'Solid' }).click();
    await page.locator('.message-error', { hasText: 'no room left' }).waitFor();
    expect(await radio('Ruled').isChecked()).toBe(true);
    expect(await stored()).toMatchObject({ style: 'blueprint' });
    await limitStorage(page, 100_000_000);
    await expect.poll(async () => {
      if (await button('Retry').isVisible()) await button('Retry').click();
      return stored();
    }, { timeout: 20_000 }).toMatchObject({ style: 'solid' });
    expect(await radio('Solid').isChecked()).toBe(true);
  });

  it('fits a phone and a laptop, and a finger', async () => {
    await go('#/settings');
    const row = page.locator('.radio-row').first();
    await row.locator('svg').waitFor();
    for (const size of [PHONE, LAPTOP]) {
      await page.setViewportSize(size);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      for (const item of await page.locator('.settings .strip-item').all()) expect((await item.boundingBox())?.height).toBeGreaterThanOrEqual(48);
    }
    const [list, sheets] = [await page.locator('.radio-list').boundingBox(), await page.locator('.new-sheets').boundingBox()];
    expect(sheets?.x).toBeGreaterThan((list?.x ?? 0) + (list?.width ?? 0));
  });
});

describe('the settings in a backup', () => {
  const backUp = async (): Promise<string> => {
    await go('#/my-work');
    const [download] = await Promise.all([page.waitForEvent('download'), button('Back up now').click()]);
    return readFile(await download.path(), 'utf8');
  };
  const give = async (text: string): Promise<void> => {
    await go('#/import');
    await page.locator('input[type="file"]').setInputFiles({ name: 'b.yaml', mimeType: 'text/plain', buffer: Buffer.from(text) });
  };

  it('come back on an empty device, and never replace what somebody chose there', async () => {
    await store.change([{ do: 'add', ...mine(poseText('tree', 'Tree')) }]);
    await choose('Ruled');
    const text = await backUp();
    expect(text).toMatch(/x-settings:[^]*style: blueprint/);

    await clearStorage(page);
    await page.reload();
    await give(text);
    await page.getByText('Your settings come with it: figure style Ruled').waitFor();
    expect(await stored()).toBeUndefined();
    await button('Import').click();
    await page.locator('.message', { hasText: '1 added. Your settings are here too.' }).waitFor();
    expect(await stored()).toEqual({ style: 'blueprint', paper: 'a4', startSide: 'right' });
    expect(await styles()).toEqual(['blueprint']);

    await button('Import something else').click();
    await give(text);
    await page.getByText('Nothing to import.').waitFor();

    await choose('Solid');
    await expect.poll(stored).toMatchObject({ style: 'solid' });
    await give(text);
    await page.getByText('This device keeps its own settings. The backup has others: figure style Ruled').waitFor();
    expect(await button('Import').count()).toBe(0);
  });

  it('can be the only thing that is new', async () => {
    await store.change([{ do: 'add', ...mine(poseText('tree', 'Tree')) }]);
    await choose('Ruled');
    const text = await backUp();
    await clearStorage(page);
    await page.reload();
    store = await openStoreIn(page);
    await store.change([{ do: 'add', ...mine(poseText('tree', 'Tree')) }]);
    await give(text);
    await page.getByText('Only the settings are new here.').waitFor();
    await button('Import').click();
    await page.locator('.message', { hasText: 'Your settings are here too.' }).waitFor();
    expect(await stored()).toMatchObject({ style: 'blueprint' });
  });
});
