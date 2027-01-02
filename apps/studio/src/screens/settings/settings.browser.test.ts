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
/** The styles of all figures on the page now, but for the samples that offer every style beside an asana. A search draws its list again, so it is asked until it is right. */
const styles = (): Promise<string[]> =>
  page.locator('.figure-drawing:not(.style-switch *) svg').evaluateAll((drawn) => [...new Set(drawn.map((svg) => svg.getAttribute('data-style') ?? 'none'))]);
const stored = (): Promise<unknown> => askDatabase(page, 'get', 'chosen', 'settings');
const choose = async (name: string): Promise<void> => {
  await go('#/settings');
  await page.locator('label', { hasText: name }).click();
  await expect.poll(stored).not.toBeUndefined();
};

/** A new device on which Ruled is chosen, and then nothing more can be stored. */
const fillStorage = async (): Promise<void> => {
  await context.close();
  await start(1_000_000);
  await choose('Ruled');
  const fill = async (letters: number): Promise<void> => {
    for (let n = 0; n < 60; n += 1) await store.change([{ do: 'add', ...mine(poseText(`big-${letters}-${n}`, `Big ${randomBytes(letters).toString('hex')}`)) }]);
  };
  // The browser asks for the new limit only when the room it knew of is used up. Small texts alone take hundreds of writes for that, too long on a busy machine.
  for (const letters of [50_000, 5_000, 500]) expect(await faultOf(fill(letters))).toEqual({ code: 'storage-full' });
  await limitStorage(page, 1_000);
  let tries = 0;
  const addOne = (): Promise<unknown> => store.change([{ do: 'add', ...mine(poseText(`small-${tries += 1}`, 'Small')) }]);
  await expect.poll(() => faultOf(addOne()).then(({ code }) => code, () => 'stored'), { timeout: 20_000 }).toBe('storage-full');
};

const OWN_STYLE = 'asanakit: 4\nkind: sheet\nid: solid\nname: Solid\nprint: { style: solid }\nsections: [{ name: One, steps: [{ pose: savasana }] }]\nposes: [{ id: savasana, name: Corpse }]\n';

describe('the figure style', () => {
  it('is hand-drawn on a fresh device, on every screen, and nothing is stored', async () => {
    for (const address of ['#/asanas', '#/asana/virabhadrasana-b', '#/sheet/hatha-beginner']) {
      await go(address);
      await expect.poll(styles, { message: address }).toEqual(['stick']);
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
    await go('#/asanas');
    await page.getByRole('searchbox').fill('savasana');
    await expect.poll(styles).toEqual(['blueprint']);
    await page.reload();
    await expect.poll(styles).toEqual(['blueprint']);

    await go('#/asana/savasana/export');
    const [download] = await Promise.all([page.waitForEvent('download'), button('Save SVG').click()]);
    expect(await readFile(await download.path(), 'utf8')).toContain('data-style="blueprint"');

    await go('#/home');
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
    await expect.poll(styles).toEqual(['solid']);
    await go('#/sheet/hatha-beginner');
    await page.getByRole('heading', { level: 1, name: 'Hatha Beginner Flow' }).waitFor();
    await expect.poll(styles).toEqual(['stick']);
  });

  it('reaches another tab at once', async () => {
    const other = await context.newPage();
    await other.goto(`${secureStudio()}/#/asana/savasana`);
    await other.locator('svg[data-style="stick"]').first().waitFor();
    await choose('Outline');
    await other.locator('svg[data-style="outline"]').first().waitFor();
  });

});

const BROKEN = { style: 'ink', paper: 'letter', startSide: 'left' };

/** The places of figures are there, and nothing is in them. */
const isUndrawn = async (): Promise<void> => {
  await page.locator('.figure-drawing').first().waitFor();
  // As long as a figure would take that is near the screen.
  await page.waitForTimeout(500);
  expect(await page.locator('.figure-drawing svg').count()).toBe(0);
  expect((await page.locator('.figure-drawing').first().boundingBox())?.height).toBeGreaterThan(60);
};
const trouble = (): Locator => page.locator('.settings-trouble .message-error');
const refuse = async (record: unknown): Promise<void> => {
  await askDatabase(page, 'put', record, 'settings');
  await page.reload();
  store = await openStoreIn(page);
};
const checked = (): Promise<string[]> => page.locator('.settings input:checked').evaluateAll((all) => all.map((one) => (one.parentElement?.querySelector('.radio-text')?.firstChild ?? one.parentElement)?.textContent ?? ''));

/** How many styles look chosen. The browser has a state of its own for a group without a choice, and that has a look, too. */
const filled = (): Promise<number> => page.locator('.radio-row input')
  .evaluateAll((all) => all.filter((one) => getComputedStyle(one).backgroundColor === 'rgb(28, 27, 27)').length);

describe('settings that this Studio cannot use', () => {
  beforeEach(() => refuse(BROKEN));

  it('leave the figures outside a sheet undrawn on every page, and say why', async () => {
    for (const address of ['#/asanas', '#/asana/virabhadrasana-b']) {
      await go(address);
      await trouble().getByText("this Studio has no figure style 'ink'").waitFor();
      await isUndrawn();
    }
    await go('#/sheet/hatha-beginner');
    await expect.poll(styles).toEqual(['stick']);
    await trouble().waitFor();
    expect(await stored()).toEqual(BROKEN);
  });

  it('make no new sheet, and an asana still goes into one that is there', async () => {
    await go('#/home');
    await button('New sheet').first().click();
    await page.locator('.new-sheet .message-error', { hasText: "this Studio has no figure style 'ink'" }).waitFor();
    expect(await store.refs()).toEqual([]);
    const told = page.locator('.dock .message');
    await go('#/asana/savasana');
    await button('Save').click();
    await told.getByText("this Studio has no figure style 'ink'").waitFor();
    expect(await store.refs()).toEqual([]);
    await store.change([{ do: 'add', ...mine(OWN_STYLE.replace('pose: savasana', 'pose: tadasana').replace('id: savasana, name: Corpse', 'id: tadasana, name: Mountain')) }]);
    await go('#/asana/savasana/save');
    await page.getByRole('dialog').getByText('Nothing was made, because it needs your settings').waitFor();
    await page.getByRole('dialog').locator('.check-row', { hasText: 'Solid' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    await told.getByText('Saved to Solid').waitFor();
  });

  it('make no picture of an asana, and its file needs none', async () => {
    await go('#/asana/savasana/export');
    for (const name of ['Save SVG', 'Save PNG']) {
      await button(name).click();
      await page.getByRole('dialog').getByText('No picture was made, because Studio could not use your settings').waitFor();
    }
    await Promise.all([page.waitForEvent('download'), button('Save asana file').click()]);
  });

  it('are whole again with one tap when only the style was wrong, and everything is drawn', async () => {
    await go('#/asanas');
    await isUndrawn();
    await button('Open Settings').click();
    await expect.poll(checked).toEqual(['Letter', 'Left']);
    await page.locator('label', { hasText: 'Ruled' }).click();
    await expect.poll(stored).toEqual({ ...BROKEN, style: 'blueprint' });
    await expect.poll(() => page.locator('.message-error').count()).toBe(0);
    expect(await checked()).toEqual(['Ruled', 'Letter', 'Left']);
    await go('#/asanas');
    await expect.poll(styles).toEqual(['blueprint']);
  });

  it('are asked for one by one when nothing of the record can be used, and stored when all are there', async () => {
    const other = { ...BROKEN, style: 'solid', sound: 'on' };
    await refuse(other);
    await go('#/settings');
    await page.getByText('Choose the figure style, the paper size and the start side.').waitFor();
    expect(await checked()).toEqual([]);
    expect(await filled()).toBe(0);
    await page.locator('label', { hasText: 'Outline' }).click();
    await page.getByRole('radiogroup', { name: 'Paper size' }).getByText('A4').click();
    await page.getByText('Choose the start side, too.').waitFor();
    expect(await checked()).toEqual(['Outline', 'A4']);
    expect(await filled()).toBe(1);
    expect(await stored()).toEqual(other);
    await page.getByRole('radiogroup', { name: 'Start side' }).getByText('Right').click();
    await expect.poll(stored).toEqual({ style: 'outline', paper: 'a4', startSide: 'right' });
    await expect.poll(() => page.locator('.message-error').count()).toBe(0);
  });
});

describe('a store that does not answer', () => {
  const inDatabase = (work: 'close it to this Studio' | 'begin it again'): Promise<void> => page.evaluate((name) => new Promise<void>((resolve, reject) => {
    // A newer Studio has been here, so this one cannot open what is stored.
    const request = name === 'begin it again' ? indexedDB.deleteDatabase('asanakit-studio') : indexedDB.open('asanakit-studio', 1_000_000);
    request.onsuccess = (): void => { if (name !== 'begin it again') request.result.close(); resolve(); };
    request.onerror = (): void => reject(new Error(String(request.error)));
  }), work);

  it('at the start leaves the figures undrawn, offers no choice over what it could not read, and Retry brings everything', async () => {
    await inDatabase('close it to this Studio');
    await go('#/asanas');
    await page.reload();
    await trouble().getByText('Studio could not read your settings.').waitFor();
    await isUndrawn();
    await go('#/sheet/hatha-beginner');
    await expect.poll(styles).toEqual(['stick']);
    await go('#/settings');
    await page.getByRole('heading', { level: 1, name: 'Settings' }).waitFor();
    expect(await page.locator('.settings').count()).toBe(0);
    await trouble().waitFor();
    await inDatabase('begin it again');
    await trouble().getByRole('button', { name: 'Retry' }).click();
    await expect.poll(() => trouble().count()).toBe(0);
    await expect.poll(checked).toEqual(['Hand-drawn', 'A4', 'Right']);
    await go('#/asanas');
    await expect.poll(styles).toEqual(['stick']);
  });

  it('later in the visit leaves the last settings in use', async () => {
    await choose('Ruled');
    await expect.poll(checked).toEqual(['Ruled', 'A4', 'Right']);
    await inDatabase('close it to this Studio');
    await page.evaluate(() => { const channel = new BroadcastChannel('asanakit-studio'); channel.postMessage('changed'); channel.close(); });
    await page.locator('.message-error').first().waitFor();
    expect(await trouble().count()).toBe(0);
    await go('#/asanas');
    await expect.poll(styles).toEqual(['blueprint']);
  });
});

describe('Settings', () => {
  it('has the paper and the side for new sheets, and Back leads Home', async () => {
    await go('#/home');
    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByRole('radiogroup', { name: 'Paper size' }).getByText('Letter').click();
    await page.getByRole('radiogroup', { name: 'Start side' }).getByText('Left').click();
    await expect.poll(stored).toEqual({ style: 'stick', paper: 'letter', startSide: 'left' });
    await button('Back').click();
    await page.getByRole('heading', { level: 1, name: 'Home' }).waitFor();
    await button('New sheet').click();
    await page.waitForURL(/sheet\/new-sheet-.*\/edit/);
    const [{ text } = { text: '' }] = (await store.list()).objects;
    expect(text).toMatch(/startSide: left/);
    expect(text).toMatch(/paper: letter/);
  });

  it('keeps the last value that was stored when a new one cannot be, and offers Retry', async () => {
    await fillStorage();
    await page.locator('label', { hasText: 'Solid' }).click();
    await page.locator('.message-error', { hasText: 'no room left' }).waitFor();
    expect(await radio('Ruled').isChecked()).toBe(true);
    expect(await stored()).toMatchObject({ style: 'blueprint' });
    await limitStorage(page, 100_000_000);
    await expect.poll(async () => {
      if (await button('Retry').isVisible()) await button('Retry').click();
      return stored();
    }, { timeout: 20_000 }).toMatchObject({ style: 'solid' });
    await expect.poll(() => radio('Solid').isChecked()).toBe(true);
  });

  it('beside an asana is not changed either when there is no room, and says so', async () => {
    await fillStorage();
    await go('#/asana/savasana');
    const styleBeside = (name: string): Locator => page.getByRole('radiogroup', { name: 'Drawn as' }).locator('label', { hasText: name });
    await page.locator('.figure-stage svg[data-style="blueprint"]').waitFor();
    await styleBeside('Solid').click();
    await page.locator('.style-switch .message-error', { hasText: 'no room left' }).waitFor();
    expect(await styles()).toEqual(['blueprint']);
    expect(await styleBeside('Ruled').getByRole('radio').isChecked()).toBe(true);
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
    const [list, sheets] = [await page.locator('.radio-list').boundingBox(), await page.locator('.settings .section').boundingBox()];
    expect(sheets?.x).toBeGreaterThan((list?.x ?? 0) + (list?.width ?? 0));
  });
});

describe('the settings in a backup', () => {
  const backUp = async (): Promise<string> => {
    await go('#/home/sheets');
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
    await expect.poll(styles).toEqual(['blueprint']);

    await button('Import something else').click();
    await give(text);
    await page.getByText('Nothing to import.').waitFor();

    await choose('Solid');
    await expect.poll(stored).toMatchObject({ style: 'solid' });
    await give(text);
    await page.getByText('This device keeps its own settings. The backup has others: figure style Ruled').waitFor();
    expect(await button('Import').count()).toBe(0);
  });

  it('leave alone what somebody chose in another tab while they were on their way', async () => {
    await store.change([{ do: 'add', ...mine(poseText('tree', 'Tree')) }]);
    await choose('Ruled');
    const text = await backUp();
    await clearStorage(page);
    await page.reload();
    await give(text);
    await page.getByText('Your settings come with it: figure style Ruled').waitFor();
    // Past the store, so that this tab does not hear of it before Import, as when it comes in the middle of that.
    const chosen = { style: 'solid', paper: 'a4', startSide: 'left' };
    await askDatabase(page, 'put', chosen, 'settings');
    await button('Import').click();
    await page.locator('.message', { hasText: '1 added. This device keeps the settings that were chosen on it.' }).waitFor();
    expect(await stored()).toEqual(chosen);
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

it('leads to what keeps the work: Import, what was deleted, and a backup as soon as there is something', async () => {
  await go('#/settings');
  const link = (name: string): Promise<string | null> => page.getByRole('link', { name, exact: true }).getAttribute('href');
  expect([await link('Import'), await link('Recently deleted')]).toEqual(['#/import', '#/home/deleted']);
  expect(await button('Back up now').count()).toBe(0);
  await go('#/home');
  await button('New sheet').click();
  await page.waitForURL(/\/edit$/);
  await go('#/settings');
  await button('Back up now').waitFor();
});
