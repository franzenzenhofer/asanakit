import { randomBytes } from 'node:crypto';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { bareSheet } from '../../../tests/browser/builder-tab.js';
import { launch } from '../../../tests/browser/chromium.js';
import { askDatabase, openStoreIn, openTab } from '../../../tests/browser/store-tab.js';
import { insecureStudio, limitStorage, secureStudio } from '../../../tests/browser/studio.js';
import { faultOf, libraryHash, mine, mixedSheetText, poseText, variationText } from '../../../tests/store-documents.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';

let browser: Browser;
let context: BrowserContext;
/** The tab somebody works in, and a second one whose store looks at what is stored and makes changes of its own. */
let page: Page;
let store: ObjectStore;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(async () => {
  context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  store = (await openTab(context)).store;
  page = await context.newPage();
});

afterEach(() => context.close());

const add = async (text: string): Promise<StoredObject> => (await store.change([{ do: 'add', ...mine(text) }]))[0];

const open = (address: string): Promise<unknown> => page.goto(`${secureStudio()}/${address}`);

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const link = (name: string): Locator => page.getByRole('link', { name, exact: true });

const rows = (): Locator => page.locator('.object-row');

const names = (): Promise<string[]> => page.locator('.object-name').allTextContents();

const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();

const marked = (): Promise<string[]> => page.locator('nav a[aria-current]').allTextContents();

/** A sheet whose first step is the asana `tree-low`, a variation of `tree` that it carries itself. */
const treeSheet = async (tree: StoredObject): Promise<StoredObject> => add(
  mixedSheetText({ pin: await libraryHash('tadasana'), base: tree.hash }).replace('      - pose: tadasana\n      - pose: palm\n', ''),
);

/** Its hit area is the whole row, which Playwright takes for something in the way. */
const pick = (name: string | RegExp): Promise<void> => page.getByRole('checkbox', { name, exact: true }).first().check({ force: true });

const selectAndDelete = async (name: string): Promise<void> => {
  await button('Select').click();
  await pick(name);
  await button('Delete').click();
};

describe('without any work', () => {
  it('shows three ways to start, and a new sheet is stored and opened', async () => {
    await open('#/my-work');
    expect(await link('Open the Hatha Beginner Flow').getAttribute('href')).toBe('#/sheet/hatha-beginner');
    expect(await link('Open a file or link').getAttribute('href')).toBe('#/import');
    await button('Make a sheet').click();
    await page.getByRole('heading', { level: 1, name: 'New sheet' }).waitFor();
    const { objects: [sheet] } = await store.list();
    expect(sheet).toMatchObject({ kind: 'sheet', name: 'New sheet', origin: 'made-here' });
    expect(new URL(page.url()).hash).toBe(`#/sheet/${sheet?.id ?? ''}/edit`);
    await page.goBack();
    await rows().filter({ hasText: 'No steps yet' }).waitFor();
    expect(await names()).toEqual(['New sheet']);
  });
});

describe('the lists', () => {
  it('have the last change first, with its day, where it comes from and its figure', async () => {
    const tree = await add(poseText('tree', 'Tree'));
    await add(variationText('mine', 'My mountain', { base: 'tadasana', hash: await libraryHash('tadasana') }));
    const [received] = await store.change([{ do: 'add', text: poseText('gift', 'Gift'), origin: 'received' }]);
    await store.change([{ do: 'replace', was: tree, ...mine(poseText('tree', 'Tall tree')) }]);
    await askDatabase(page.context().pages()[0] as Page, 'put', { ...received, changedAt: '2020-03-07T12:00:00.000Z' });
    await open('#/my-work');
    await page.getByRole('tab', { name: 'Asanas' }).click();
    await rows().first().locator('svg').first().waitFor();
    expect(await names()).toEqual(['Tall tree', 'My mountain', 'Gift']);
    expect(await rows().locator('p').allTextContents()).toEqual(['Changed today', 'Changed today', 'Received, unchanged']);
    expect(await link('From Mountain Pose').getAttribute('href')).toBe('#/asana/mine/origin');
    await link('My mountain').click();
    await page.waitForURL(/#\/asana\/mine$/);
    expect(await marked()).toEqual(['My work']);
    await page.goBack();
    expect(await page.getByRole('tab', { selected: true }).textContent()).toBe('Asanas');
  });

  it('open an object by a tap anywhere in its row, but not where it says its source', async () => {
    await add(variationText('mine', 'My mountain', { base: 'tadasana', hash: await libraryHash('tadasana') }));
    await open('#/my-work');
    await page.getByRole('tab', { name: 'Asanas' }).click();
    await link('From Mountain Pose').click();
    await page.waitForURL(/#\/asana\/mine\/origin$/);
    await page.goBack();
    await rows().click({ position: { x: 20, y: 20 } });
    await page.waitForURL(/#\/asana\/mine$/);
  });

  it('are searched together, and the search says what it found in the other one', async () => {
    const tree = await add(poseText('tree', 'Tree'));
    await add(poseText('palm', 'Palm'));
    await treeSheet(tree);
    await open('#/my-work');
    await page.getByRole('searchbox', { name: 'Search my work' }).fill('palm');
    await page.getByText("Nothing called 'palm' among your sheets.").waitFor();
    await button('Show 1 asana').click();
    await page.getByText('1 of 2 asanas').waitFor();
    expect(await names()).toEqual(['Palm']);
    await button('Clear search').click();
    await page.getByText('2 asanas', { exact: true }).waitFor();
  });
});

describe('the tab that is open', () => {
  const shown = (): Promise<string | null> => page.getByRole('tab', { selected: true }).textContent();
  const hash = (): string => new URL(page.url()).hash;

  it('is that of the last change, from the first picture on, and no later change moves it', async () => {
    await add(bareSheet('flow', 'Flow'));
    await add(poseText('tree', 'Tree'));
    await page.addInitScript(() => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      new MutationObserver(() => {
        const name = document.querySelector('[role="tab"][aria-selected="true"]')?.textContent;
        if (name && seen.at(-1) !== name) seen.push(name);
      }).observe(document, { childList: true, subtree: true, attributes: true });
    });
    await open('#/my-work');
    await link('Tree').waitFor();
    await add(bareSheet('other', 'Other'));
    await selectAndDelete('Tree');
    await page.getByText('You have no asanas of your own yet.').waitFor();
    expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(['Asanas']);
    expect(hash()).toBe('#/my-work');
  });

  it('stays in the address when somebody chose it, and My work in the navigation leads to the last change again', async () => {
    await add(bareSheet('flow', 'Flow'));
    await add(poseText('tree', 'Tree'));
    await open('#/my-work');
    await link('Tree').waitFor();
    await page.getByRole('tab', { name: 'Sheets' }).click();
    await expect.poll(hash).toBe('#/my-work/sheets');
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Sheets');
    await page.reload();
    await link('Flow').click();
    await page.waitForURL(/#\/sheet\/flow$/);
    await page.goBack();
    await link('Flow').waitFor();
    expect(await shown()).toBe('Sheets');
    await page.locator('nav').getByRole('link', { name: 'My work' }).click();
    await link('Tree').waitFor();
    expect(await shown()).toBe('Asanas');
  });
});

describe('the navigation', () => {
  it('marks an own object under My work and one of the library under Library, also after a reload', async () => {
    await add(poseText('tree', 'Tree'));
    await open('#/asana/tree');
    await page.locator('nav a[aria-current="true"]').waitFor();
    expect(await marked()).toEqual(['My work']);
    await open('#/asana/vrksasana');
    await page.locator('nav a[aria-current="true"]', { hasText: 'Library' }).waitFor();
    expect(await marked()).toEqual(['Library']);
  });
});

describe('deleting', () => {
  it('can be undone, and later taken back from Recently deleted, and the sheet still draws the asana', async () => {
    const tree = await add(poseText('tree', 'Tree'));
    await treeSheet(tree);
    await open('#/my-work');
    await page.getByRole('tab', { name: 'Asanas' }).click();
    await selectAndDelete('Tree');
    await said('Tree is in Recently deleted.');
    expect(await store.read('pose', 'tree')).toBeUndefined();
    await button('Undo').click();
    await said('Tree is back in My work.');
    expect(await store.read('pose', 'tree')).toEqual(tree);

    await rows().waitFor();
    await selectAndDelete('Tree');
    await said('Tree is in Recently deleted.');
    await page.getByRole('tab', { name: 'Sheets' }).click();
    await rows().getByRole('img', { name: 'Low tree, front view.' }).locator('svg').waitFor();

    await link('Recently deleted').click();
    await rows().filter({ hasText: 'Deleted today, 30 days left' }).waitFor();
    await button('Restore Tree').click();
    await said('Tree is back in My work.');
    await page.getByText('Nothing is here now.').waitFor();
    expect(await store.read('pose', 'tree')).toEqual(tree);
    await button('Back').click();
    await page.getByRole('heading', { name: 'My work' }).waitFor();
  });

  it('takes only what is selected and in view, and one Undo brings all of it back', async () => {
    for (const name of ['Tree', 'Palm', 'Oak tree']) await add(poseText(name.toLowerCase().replace(' ', '-'), name));
    await open('#/my-work');
    await page.getByRole('tab', { name: 'Asanas' }).click();
    await button('Select').click();
    expect(await button('Delete').isDisabled()).toBe(true);
    for (const name of ['Tree', 'Palm', 'Oak tree']) await pick(name);
    await page.getByRole('searchbox').fill('tree');
    await page.getByText('2 selected').waitFor();
    await button('Delete').click();
    await said('2 asanas are in Recently deleted.');
    expect((await store.list()).objects.map(({ name }) => name)).toEqual(['Palm']);
    await button('Undo').click();
    await said('2 asanas are back in My work.');
    expect((await store.list()).objects).toHaveLength(3);
  });

  it('asks before it takes the place of an object that came back another way', async () => {
    const tree = await add(poseText('tree', 'Tree', 10));
    await store.change([{ do: 'remove', was: tree }]);
    const present = await add(poseText('tree', 'Tree again', 20));
    await open('#/my-work/deleted');
    await button('Restore Tree').click();
    await said("My work has 'Tree again' again, in another version.");
    expect((await store.list()).objects).toEqual([present]);
    await button('Exchange').click();
    await said('Tree is back in My work.');
    expect((await store.list()).objects).toEqual([tree]);
    await button('Restore Tree again').waitFor();
  });

  it('for good is offered only when there is no room to keep the object', async () => {
    await context.close();
    context = await browser.newContext();
    page = await context.newPage();
    await open('#/my-work');
    await limitStorage(page, 1_000_000);
    store = await openStoreIn(page);
    const fill = async (): Promise<void> => {
      for (let n = 0; n < 40; n += 1) await add(poseText(`big-${n}`, `Big ${n} ${randomBytes(50_000).toString('hex')}`));
    };
    expect(await faultOf(fill())).toEqual({ code: 'storage-full' });
    const { objects } = await store.list();
    await page.getByRole('tab', { name: 'Asanas' }).click();
    await button('Select').click();
    await pick(/^Big/);
    await button('Delete').click();
    await said('This device has no room left to keep this for 30 days. Nothing was deleted.');
    await button('Delete for good').click();
    await said('gone for good.');
    expect((await store.list()).objects).toHaveLength(objects.length - 1);
    expect(await store.deleted()).toEqual([]);
  });
});

it('what another tab adds, changes and deletes shows up without a reload', async () => {
  await open('#/my-work');
  await link('Open the Hatha Beginner Flow').waitFor();
  const tree = await add(poseText('tree', 'Tree'));
  await page.getByRole('tab', { name: 'Asanas' }).click();
  await link('Tree').waitFor();
  const [tall] = await store.change([{ do: 'replace', was: tree, ...mine(poseText('tree', 'Tall tree')) }]);
  await link('Tall tree').waitFor();
  await store.change([{ do: 'remove', was: tall }]);
  await link('Open the Hatha Beginner Flow').waitFor();
});

describe('what goes wrong', () => {
  it('an object that nobody can read is named with the reason, and can be deleted and taken back', async () => {
    const healthy = await add(poseText('healthy', 'Healthy'));
    const [other] = context.pages();
    if (other === undefined) throw new Error('no other tab');
    const record = { ...healthy, id: 'old', name: 'Old one', text: poseText('old', 'Old one').replace('asanakit: 4', 'asanakit: 3') };
    await askDatabase(other, 'put', record);
    await open('#/my-work');
    await said("Studio cannot read the asana 'Old one'. It stays on this device as it is.");
    await said('is format 3');
    await page.locator('.message', { hasText: 'Old one' }).getByRole('button', { name: 'Delete' }).click();
    await said('Old one is in Recently deleted.');
    await link('Recently deleted').click();
    await rows().filter({ hasText: 'Studio cannot read this asana' }).waitFor();
    await button('Restore Old one').click();
    await said('Old one is back in My work.');
    expect(await askDatabase(other, 'get', ['pose', 'old'])).toEqual(record);
  });

  it('a sheet that nobody can read is not called no sheet, and the other tabs say what they have', async () => {
    const flow = await add('asanakit: 4\nkind: sheet\nid: old\nname: Old one\nsections: []\n');
    const [other] = context.pages();
    if (other === undefined) throw new Error('no other tab');
    await askDatabase(other, 'put', { ...flow, text: flow.text.replace('asanakit: 4', 'asanakit: 3') });
    await open('#/my-work');
    await said("Studio cannot read the sheet 'Old one'.");
    await page.getByText('You have no sheets that Studio can read.').waitFor();
    expect(await page.getByText('You have no sheets yet').count()).toBe(0);
    await page.getByRole('tab', { name: 'Asanas' }).click();
    await page.getByText('You have no asanas of your own yet.').waitFor();
  });

  it('a store that cannot be opened says why, and can be tried again', async () => {
    await page.goto(`${insecureStudio()}/#/my-work`);
    await said('Studio can keep your work only on a page whose address begins with https.');
    await button('Retry').click();
    await said('Studio can keep your work only on a page whose address begins with https.');
    expect(await marked()).toEqual(['My work']);
  });
});
