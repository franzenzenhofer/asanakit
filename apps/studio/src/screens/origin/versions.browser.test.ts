import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { copyOn } from '../../../tests/browser/first-change.js';
import { openTab } from '../../../tests/browser/store-tab.js';
import { secureStudio } from '../../../tests/browser/studio.js';
import { poseText } from '../../../tests/store-documents.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';

let browser: Browser;
let context: BrowserContext;
let store: ObjectStore;
let page: Page;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(async () => {
  context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  ({ store } = await openTab(context));
  page = await context.newPage();
});

afterEach(() => context.close());

const copyOf = (address: string): Promise<StoredObject> => copyOn({ page, store }, address);

const open = (address: string): Promise<unknown> => page.goto(`${secureStudio()}/${address}`);

const heading = (name: string): Promise<void> => page.getByRole('heading', { level: 1, name, exact: true }).waitFor();

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const link = (name: string): Locator => page.getByRole('link', { name, exact: true });

const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();

const rows = (): Locator => page.locator('.origin-versions .object-row');

const add = async (text: string): Promise<StoredObject> => (await store.change([{ do: 'add', text, origin: 'made-here' }]))[0];

const replace = async (was: StoredObject, text: string): Promise<StoredObject> => (await store.change([{ do: 'replace', was, origin: 'made-here', text }]))[0];

const kneeIn = (text: string | undefined): string | undefined => /shinL: (\d+)/.exec(text ?? '')?.[1];

/** The knee of the asana, as the store has it now. */
const knee = async (): Promise<string | undefined> => kneeIn((await store.read('pose', 'tree'))?.text);

describe('the earlier versions of an asana', () => {
  beforeEach(async () => {
    const first = await add(poseText('tree', 'Tree', 10));
    await replace(await replace(first, poseText('tree', 'Tree', 30)), poseText('tree', 'Tree', 60));
  });

  it('are reached from its page, the last one first, each with its day, its figure and what is different from now', async () => {
    await open('#/asana/tree');
    await link('Earlier versions').click();
    await page.waitForURL(/#\/asana\/tree\/versions$/);
    await heading('Tree');
    await expect.poll(() => rows().locator('.object-words p').allTextContents()).toEqual([
      'Bent or turned another way: left knee by 30 degrees', 'Bent or turned another way: left knee by 50 degrees',
    ]);
    for (const name of await rows().locator('.object-name').allTextContents()) expect(name).toMatch(/^Changed today at \d\d:\d\d$/);
    await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe('Earlier versions');
    await rows().locator('svg').nth(1).waitFor();
    const heights = await rows().getByRole('button').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });

  it('come back in one step, which keeps the present one and can be undone', async () => {
    await open('#/asana/tree/versions');
    await rows().last().getByRole('button').click();
    await said("'Tree' is as it was before. What you had stays under Earlier versions.");
    expect(await knee()).toBe('10');
    expect((await store.versions('pose', 'tree')).map(({ text }) => kneeIn(text))).toEqual(['60', '30', '10']);
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('H1');
    await expect.poll(() => rows().count()).toBe(2);
    await button('Undo').click();
    await expect.poll(knee).toBe('60');
    await expect.poll(() => rows().locator('.object-words p').allTextContents()).toEqual([
      'Bent or turned another way: left knee by 30 degrees', 'Bent or turned another way: left knee by 50 degrees',
    ]);
  });

  it('are all there again after Undo, also when there were as many as are kept', async () => {
    let now = await store.read('pose', 'tree') as StoredObject;
    for (let bend = 61; bend <= 79; bend += 1) now = await replace(now, poseText('tree', 'Tree', bend));
    // The page shows 20, and the store has one more, which goes with the next step.
    const before = (await store.versions('pose', 'tree')).slice(0, 20);
    expect(before).toHaveLength(20);
    await open('#/asana/tree/versions');
    await expect.poll(() => rows().count()).toBe(20);
    const listed = await rows().allTextContents();
    await rows().first().getByRole('button').click();
    await said('is as it was before.');
    await expect.poll(knee).toBe('78');
    expect(await rows().count()).toBe(20);
    await button('Undo').click();
    await expect.poll(knee).toBe('79');
    expect(await store.read('pose', 'tree')).toEqual(now);
    expect(await store.versions('pose', 'tree')).toEqual(before);
    await expect.poll(() => rows().allTextContents()).toEqual(listed);
  });

  it('are reached again after Undo and Redo in the editor', async () => {
    await add(poseText('crow', 'Crow'));
    await open('#/asana/crow/edit');
    await page.getByRole('tab', { name: 'Details' }).click();
    await page.getByLabel('Name of this asana', { exact: true }).fill('Raven');
    await page.getByLabel('Name of this asana', { exact: true }).blur();
    const isCalled = (name: string): Promise<void> => expect.poll(async () => (await store.read('pose', 'crow'))?.name).toBe(name);
    await isCalled('Raven');
    await button('Undo').click();
    await isCalled('Crow');
    await button('Redo').click();
    await isCalled('Raven');
    await button('Done').click();
    await link('Earlier versions').click();
    await expect.poll(() => rows().count()).toBe(1);
  });

  it('are not promised by an asana that never changed', async () => {
    await add(poseText('crow', 'Crow'));
    for (const [address, name] of [['#/asana/crow', 'Crow'], ['#/asana/virabhadrasana-b', 'Warrior II']] as const) {
      await open(address);
      await heading(name);
      expect(await link('Earlier versions').count()).toBe(0);
    }
  });

  it('are not here when a backup brought only their hashes, and the page says so', async () => {
    const { hash } = await add(poseText('crow', 'Crow'));
    await store.change([{ do: 'add', text: poseText('swan', 'Swan'), origin: 'made-here', earlierHashes: [hash] }]);
    await open('#/asana/swan/versions');
    await page.getByText('There is no earlier version on this device that is different from the present one.').waitFor();
  });
});

it('a version of mine is mine again after one that was received had taken its place', async () => {
  const tree = await add(poseText('tree', 'Tree', 10));
  await store.change([{ do: 'replace', was: tree, origin: 'received', text: poseText('tree', 'Tree', 60) }]);
  await open('#/asana/tree/versions');
  await rows().getByRole('button').click();
  await said("'Tree' is as it was before.");
  expect(await store.read('pose', 'tree')).toMatchObject({ origin: 'made-here', text: tree.text });
});

it('the versions of a sheet have its cover, and come back too', async () => {
  const copy = await copyOf('#/sheet/hatha-beginner');
  await page.goto('about:blank');
  await replace(copy, copy.text.replace(/^name: .*$/m, 'name: Tuesday\nfooter: Bye'));
  await open(`#/sheet/${copy.id}`);
  await link('Earlier versions').click();
  await expect.poll(() => rows().locator('.object-words p').allTextContents()).toEqual([
    "The name is 'Hatha Beginner Flow' and not 'Tuesday'", 'Also different: footer',
  ]);
  await rows().locator('svg').waitFor();
  await rows().getByRole('button').click();
  await said("'Hatha Beginner Flow' is as it was before.");
  expect((await store.read('sheet', copy.id))?.text).toBe(copy.text);
});
