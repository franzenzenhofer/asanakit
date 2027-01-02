import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { bareSheet } from '../../../tests/browser/builder-tab.js';
import { launch } from '../../../tests/browser/chromium.js';
import { collectionText } from '../../../tests/browser/collection-tab.js';
import { askDatabase, openStoreIn } from '../../../tests/browser/store-tab.js';
import { clearStorage, limitStorage, secureStudio } from '../../../tests/browser/studio.js';
import { recordOf } from '../../../tests/records.js';
import { asanaHash, faultOf, libraryHash, mine, mixedSheetText, poseText, variationText } from '../../../tests/store-documents.js';
import { checkedCollection } from '../../engine/documents.js';
import { makeBackup } from '../../share/backup.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };
const DAY = 86_400_000;

let browser: Browser;
let context: BrowserContext;
let page: Page;
let store: ObjectStore;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(async () => {
  context = await browser.newContext({ viewport: PHONE });
  page = await context.newPage();
  await page.goto(secureStudio());
  store = await openStoreIn(page);
});

afterEach(() => context.close());

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });
const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();
const line = (): Locator => page.locator('.backup-line');
const add = async (text: string, origin: StoredObject['origin'] = 'made-here'): Promise<StoredObject> => (await store.change([{ do: 'add', text, origin }]))[0];

/** The page stays the same one, so that the store of the test goes on. */
const go = (address: string): Promise<void> => page.evaluate((to) => { location.hash = to; }, address);

const backUp = async (): Promise<{ readonly name: string; readonly text: string }> => {
  const [download] = await Promise.all([page.waitForEvent('download'), button('Back up now').click()]);
  await said('Your backup is the file');
  return { name: download.suggestedFilename(), text: await readFile(await download.path(), 'utf8') };
};

const choose = async (text: string): Promise<void> => {
  await go('#/import');
  await page.locator('input[type="file"]').setInputFiles({ name: 'any name.txt', mimeType: 'text/plain', buffer: Buffer.from(text) });
};

const forget = async (): Promise<void> => {
  await clearStorage(page);
  await page.goto('about:blank');
  await page.goto(secureStudio());
  store = await openStoreIn(page);
  expect(await store.list()).toEqual({ objects: [], unreadable: [] });
};

/** What has to come back. The days are those of this device. */
const kept = async () => (await store.list()).objects.map(({ kind, id, name, hash, earlierHashes, origin }) => ({ kind, id, name, hash, earlierHashes, origin }));

const everything = async (): Promise<string> => JSON.stringify([await store.list(), await store.versions('pose', 'tree')]);

describe('a backup', () => {
  const FIRST = poseText('tree', 'Tree', 10);
  const PALM = poseText('palm', 'Palm', 20);

  /** Variations whose original was changed or deleted, alone and in a sheet, one of the Library, two asanas with the same figure, and a received one. */
  const work = async (): Promise<void> => {
    const tree = await add(FIRST);
    const palm = await add(PALM);
    const mountain = await libraryHash('tadasana');
    await add(variationText('low-tree', 'Low tree', { base: 'tree', hash: tree.hash }));
    await add(variationText('low-palm', 'Low palm', { base: 'palm', hash: palm.hash }));
    await add(variationText('my-mountain', 'My mountain', { base: 'tadasana', hash: mountain }));
    await add(poseText('tree-twin', 'Tree', 10));
    await add(poseText('gift', 'Gift'), 'received');
    await add(mixedSheetText({ pin: mountain, base: tree.hash }));
    await store.change([{ do: 'replace', was: tree, ...mine(poseText('tree', 'Tree', 48)) }, { do: 'remove', was: palm }]);
  };

  it('brings everything back on an empty device, with the same ids and hashes, and changes nothing the second time', async () => {
    await work();
    const before = await kept();
    expect(before).toHaveLength(7);
    await go('#/home/sheets');
    const { name, text } = await backUp();
    expect(name).toMatch(/^asanakit-backup-\d{4}-\d\d-\d\d\.asanakit\.yaml$/);
    await page.getByText('Last backup today').waitFor();
    expect(await kept()).toEqual(before);

    await forget();
    await choose(text);
    await page.getByRole('heading', { level: 1, name: 'Backup made today' }).waitFor();
    expect((await store.list()).objects).toEqual([]);
    await button('Import').click();
    await said('7 added.');
    expect(await kept()).toEqual(before);
    expect((await store.read('pose', 'tree'))?.earlierHashes).toEqual([await asanaHash(FIRST)]);
    expect(await store.read('pose', 'palm')).toBeUndefined();
    expect(await store.deleted()).toEqual([]);

    const restored = await everything();
    await button('Import something else').click();
    await choose(text);
    await page.getByText('Nothing to import.').waitFor();
    expect(await button('Import').count()).toBe(0);
    expect(await everything()).toBe(restored);

    await go('#/home/sheets');
    await page.getByText('Last backup today').waitFor();
    await page.getByRole('tab', { name: 'Asanas' }).click();
    await page.locator('.object-row', { hasText: 'Low palm' }).locator('svg').first().waitFor();
    await page.locator('.object-row', { hasText: 'Gift' }).getByText('Received, unchanged').waitFor();
  });

  it('replaces what was not changed since, and asks about what was', async () => {
    const tree = await add(FIRST);
    await add(PALM);
    await go('#/home/sheets');
    const older = await backUp();
    const [changed] = await store.change([{ do: 'replace', was: tree, ...mine(poseText('tree', 'Tree', 48)) }]);
    await go('#/home/sheets');
    const newer = await backUp();
    await choose(older.text);
    await page.getByText('You have a newer version of this asana in My work.').waitFor();
    await page.getByText('Nothing to import.').waitFor();
    await forget();
    await choose(older.text);
    await button('Import').click();
    await said('2 added.');
    await button('Import something else').click();
    await choose(newer.text);
    await button('Import').click();
    await said('1 replaced, 1 left as it was.');
    expect((await store.read('pose', 'tree'))?.hash).toBe(changed.hash);
  });

  describe('with 2 sheets, 1 asana and 1 collection', () => {
    const MONDAY = bareSheet('monday', 'Monday');
    const COURSE = collectionText('course', 'Course', ['sheet monday', 'pose tree', 'sheet friday']);

    const backUpCourse = async (): Promise<string> => {
      for (const text of [MONDAY, bareSheet('friday', 'Friday'), FIRST, COURSE]) await add(text);
      await go('#/home/sheets');
      return (await backUp()).text;
    };

    const namesIn = async (id: string): Promise<string[]> => {
      await go(`#/collection/${id}`);
      const rows = page.locator('.collection-items .object-name');
      await rows.nth(2).waitFor();
      return rows.allTextContents();
    };

    it('brings the collection back with what is in it on an empty device', async () => {
      const text = await backUpCourse();
      const before = await kept();
      await forget();
      await choose(text);
      await page.getByText('4 to add.').waitFor();
      expect(await page.locator('.object-row', { hasText: 'Course' }).locator('p').allTextContents()).toEqual(['2 sheets, 1 asana', 'New']);
      await button('Import').click();
      await said('4 added.');
      expect(await kept()).toEqual(before);
      expect((await store.read('collection', 'course'))?.origin).toBe('made-here');
      expect(await namesIn('course')).toEqual(['Monday', 'Tree', 'Friday']);
      await choose(text);
      await page.getByText('Nothing to import.').waitFor();
    });

    it('names the sheet of the backup in the collection where both are kept', async () => {
      const text = await backUpCourse();
      await forget();
      const mineNow = await add(MONDAY.replace('name: Monday', 'name: Monday slower'));
      await choose(text);
      await page.getByText('3 to add, 1 to keep beside another version.').waitFor();
      await page.getByRole('radio', { name: /Keep both/, checked: true }).waitFor();
      await button('Import').click();
      await said('3 added, 1 kept beside another version.');
      const { objects } = await store.list();
      const copy = objects.find(({ name }) => name === 'Monday (received)');
      expect(objects.find(({ id }) => id === 'monday')).toEqual(mineNow);
      expect(checkedCollection((await store.read('collection', 'course'))?.text ?? '').items).toEqual([
        { kind: 'sheet', id: copy?.id }, { kind: 'pose', id: 'tree' }, { kind: 'sheet', id: 'friday' },
      ]);
      expect(await namesIn('course')).toEqual(['Monday (received)', 'Tree', 'Friday']);
    });
  });

  it('carries what nobody can read, and Import names it', async () => {
    const healthy = await add(poseText('healthy', 'Healthy'));
    const old = { ...healthy, id: 'old', name: 'Old one', text: 'asanakit: 3\nid: old\nname: Old one\n' };
    await askDatabase(page, 'put', old);
    await go('#/home/sheets');
    const { text } = await backUp();
    await said('1 entry that Studio cannot read is in it as it is.');
    expect(text).toContain('asanakit: 3');
    await forget();
    await choose(text);
    await page.getByText("Studio could not read 'Old one' when this backup was made.").waitFor();
    await button('Import').click();
    await said('1 added.');
  });

  it('can be made when the device is full', async () => {
    await context.close();
    context = await browser.newContext();
    page = await context.newPage();
    await page.goto(secureStudio());
    await limitStorage(page, 1_000_000);
    store = await openStoreIn(page);
    const fill = async (): Promise<void> => {
      for (let n = 0; n < 40; n += 1) await add(poseText(`big-${n}`, `Big ${n} ${randomBytes(50_000).toString('hex')}`));
    };
    expect(await faultOf(fill())).toEqual({ code: 'storage-full' });
    const { objects } = await store.list();
    await go('#/home/sheets');
    const { text } = await backUp();
    for (const { hash } of objects) expect(text).toContain(hash);
  });

  it('that finds no room is not restored in part', async () => {
    const texts = Array.from({ length: 6 }, (_, n) => poseText(`big-${n}`, `Big ${n} ${randomBytes(100_000).toString('hex')}`));
    const made = await makeBackup({ objects: await Promise.all(texts.map((text) => recordOf(mine(text)))), unreadable: [], drafts: { drafts: [], unreadable: [] } }, new Date());
    if ('fault' in made) throw new Error(made.fault.code);
    await context.close();
    context = await browser.newContext();
    page = await context.newPage();
    await page.goto(secureStudio());
    await limitStorage(page, 400_000);
    store = await openStoreIn(page);
    await choose(await made.file.content.text());
    await button('Import').click();
    await said('This device has no room left for Studio, so nothing was changed.');
    expect(await store.list()).toEqual({ objects: [], unreadable: [] });
  });
});

describe('the reminder', () => {
  const some = async (from: number, to: number): Promise<void> => {
    for (let n = from; n < to; n += 1) await add(poseText(`tree-${n}`, `Tree ${n}`));
  };

  it('comes with the tenth new object, and goes with a backup', async () => {
    await go('#/home/sheets');
    await page.getByText('You have no sheets yet.').waitFor();
    expect(await line().count()).toBe(0);
    await some(0, 9);
    await page.getByText('No backup yet').waitFor();
    expect(await line().getAttribute('data-due')).toBe('false');
    await some(9, 10);
    await page.getByText('There is no backup of your work yet, and it is only on this device.').waitFor();
    expect(await line().getAttribute('data-due')).toBe('true');
    await backUp();
    await page.getByText('Last backup today', { exact: true }).waitFor();
    expect(await line().getAttribute('data-due')).toBe('false');
  });

  it('comes 30 days after the last backup', async () => {
    await some(0, 1);
    await go('#/home/sheets');
    await backUp();
    await page.clock.setFixedTime(Date.now() + 29 * DAY);
    await page.reload();
    await page.getByText('Last backup 29 days ago', { exact: true }).waitFor();
    await page.clock.setFixedTime(Date.now() + 30 * DAY);
    await page.reload();
    await page.getByText('Last backup 30 days ago. Make a new one, or see that you still have the file.').waitFor();
    expect(await line().getAttribute('data-due')).toBe('true');
  });

  it('stands below the search on a phone and below Import on a laptop, and a finger can use it', async () => {
    await some(0, 10);
    await go('#/home/sheets');
    await line().waitFor();
    const top = async (of: Locator) => (await of.boundingBox()) ?? { x: 0, y: 0, height: 0, width: 0 };
    const search = page.getByRole('searchbox');
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect((await top(line())).y).toBeGreaterThan((await top(search)).y);
    expect((await top(page.getByRole('tablist'))).y).toBeGreaterThan((await top(line())).y);
    expect((await top(button('Back up now'))).height).toBeGreaterThanOrEqual(44);
    expect(await overflow()).toBe(0);
    await page.setViewportSize(LAPTOP);
    expect((await top(line())).x).toBe((await top(button('Import'))).x);
    expect((await top(line())).y).toBeGreaterThan((await top(button('Import'))).y);
    expect((await top(page.getByRole('tablist'))).x).toBeLessThan((await top(line())).x);
    expect(await overflow()).toBe(0);
  });
});
