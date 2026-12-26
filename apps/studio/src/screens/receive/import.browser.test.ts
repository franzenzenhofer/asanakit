import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { openStoreIn, openTab } from '../../../tests/browser/store-tab.js';
import { limitStorage, secureStudio } from '../../../tests/browser/studio.js';
import { bundledSheets } from '../../../tests/shared-documents.js';
import { asanaHash, mine, poseText } from '../../../tests/store-documents.js';
import { packLink } from '../../share/codec.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';

const LAPTOP = { width: 1280, height: 800 };
const [MINE, THEIRS, FORMER] = [poseText('tree', 'Tree', 10), poseText('tree', 'Tree', 48), poseText('tree', 'Tree', 5)];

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

const heading = (name: string): Locator => page.getByRole('heading', { level: 1, name, exact: true });
const button = (name: string): Locator => page.getByRole('button', { name, exact: true });
const answer = (name: string): Locator => page.getByRole('radio', { name });
const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();
const focused = (): Promise<string | null | undefined> => page.evaluate(() => document.activeElement?.textContent);
const row = (name: string): Locator => page.locator('.object-row').filter({ has: page.getByRole('heading', { name, exact: true }) });

const keep = async (text: string, origin: StoredObject['origin'] = 'made-here'): Promise<StoredObject> => (await store.change([{ do: 'add', text, origin }]))[0];

const openLink = async (text: string): Promise<void> => {
  const packed = await packLink({ text }, `${secureStudio()}/`);
  if ('fault' in packed) throw new Error(packed.fault.code);
  await page.goto(packed.link);
};

const file = (...texts: readonly string[]): string => texts.join('---\n');

const drop = (text: string): Promise<void> => page.evaluate((given) => {
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(new File([given], 'course.asanakit.yaml'));
  if (document.body.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }))) throw new Error('the browser would open the file itself');
}, text);

const openFile = async (text: string): Promise<void> => {
  await page.goto(`${secureStudio()}/#/import`);
  await heading('Import').waitFor();
  await drop(text);
};

const everything = async (): Promise<string> => JSON.stringify([await store.list(), await store.versions('pose', 'tree')]);

describe('a link to something that both have changed', () => {
  it('shows the two and what is different, and keeps both when nothing else is chosen', async () => {
    await keep(MINE);
    const before = await everything();
    await openLink(THEIRS);
    await said('You have another version of this asana in My work.');
    await page.locator('.version svg').nth(1).waitFor();
    expect(await page.locator('.version figcaption').allTextContents()).toEqual(['Mine', 'Theirs']);
    const heads = await page.locator('.version [data-part="head-rim"]').evaluateAll((all) => all.map((head) => head.getBoundingClientRect().height));
    expect(Math.abs(Number(heads[0]) - Number(heads[1])), 'the scale of the two').toBeLessThan(0.5);
    await page.getByText('Bent or turned another way: left knee by 38 degrees').waitFor();
    expect(await answer('Keep both').isChecked()).toBe(true);
    expect(await button('Keep').count()).toBe(0);
    expect(await everything()).toBe(before);
    await button('Import').click();
    await said("This asana is in My work as 'Tree (received)'. The other one stays as it is.");
    expect(await button('Import').count()).toBe(0);
    expect(await focused()).toBe('Tree');
    const { objects } = await store.list();
    expect(new Map(objects.map(({ name, origin }) => [name, origin]))).toEqual(new Map([['Tree', 'made-here'], ['Tree (received)', 'received']]));
    expect((await store.read('pose', 'tree'))?.text).toBe(MINE);
  });

  it('takes theirs, and mine is an earlier version then', async () => {
    const own = await keep(MINE);
    await openLink(THEIRS);
    await answer('Take theirs').check();
    await button('Import').click();
    await said('This asana is in My work now. The one before it stays under Earlier versions.');
    expect(await store.read('pose', 'tree')).toMatchObject({ hash: await asanaHash(THEIRS), earlierHashes: [own.hash] });
    expect(await store.versions('pose', 'tree')).toMatchObject([{ text: MINE, hash: own.hash }]);
  });

  it('leaves mine as it is', async () => {
    await keep(MINE);
    const before = await everything();
    await openLink(THEIRS);
    await answer('Keep mine').check();
    await button('Import').click();
    await said('Nothing was changed. Your asana stays as it is.');
    expect(await everything()).toBe(before);
  });
});

it('a link to a later version of something I received and never changed replaces it', async () => {
  await keep(MINE, 'received');
  await openLink(THEIRS);
  expect(await answer('Replace').isChecked()).toBe(true);
  expect(await page.locator('.version').count()).toBe(0);
  await button('Import').click();
  await said('This asana is in My work now.');
  expect((await store.read('pose', 'tree'))?.hash).toBe(await asanaHash(THEIRS));
  expect(await store.versions('pose', 'tree')).toHaveLength(1);
});

it('the next link in the same tab has nothing left of the one before', async () => {
  await keep(MINE);
  await openLink(poseText('palm', 'Palm'));
  await button('Keep').click();
  await said('This asana is in My work.');
  await openLink(THEIRS);
  await answer('Take theirs').check();
  await openLink(poseText('tree', 'Tree', 60));
  await page.getByText('left knee by 50 degrees').waitFor();
  expect(await answer('Keep both').isChecked()).toBe(true);
  expect(await page.locator('.message').allTextContents()).toEqual(['You have another version of this asana in My work.Open it']);
});

it('a link to another version of a sheet of the Library is kept beside it', async () => {
  const [, hatha] = (await bundledSheets()).find(([id]) => id === 'hatha-beginner') ?? [];
  if (hatha === undefined) throw new Error('no sheet');
  await openLink(hatha.text.replace('name: Hatha Beginner Flow', 'name: Hatha for Tuesday'));
  await said("The Library has another version of this sheet. This one is kept beside it as 'Hatha for Tuesday (received)'.");
  await button('Keep').click();
  await said("This sheet is in My work as 'Hatha for Tuesday (received)'.");
  expect(await button('Keep').count()).toBe(0);
  await button('Open it').click();
  await heading('Hatha for Tuesday (received)').waitFor();
  await page.goto(`${secureStudio()}/#/sheet/hatha-beginner`);
  await heading('Hatha Beginner Flow').waitFor();
});

describe('a file with several objects', () => {
  const COURSE = 'asanakit: 3\nkind: collection\nid: course\nname: Course\nitems: [{ kind: pose, id: tree }, { kind: pose, id: palm }, { kind: pose, id: boat }, { kind: pose, id: crow }]\n';
  const [PALM, BOAT, CROW] = [poseText('palm', 'Palm'), poseText('boat', 'Boat', 48), poseText('crow', 'Crow')];

  it('says what happens to each, asks where nobody can know, and stores all of it at once', async () => {
    await keep(MINE);
    await keep(poseText('boat', 'Boat'));
    await keep(CROW);
    const before = await everything();
    await openFile(file(COURSE, THEIRS, PALM, BOAT, CROW));
    await heading('Course').waitFor();
    await page.getByText("Studio cannot keep a collection yet. What is in 'Course' is kept one by one.").waitFor();
    await row('Palm').getByText('New').waitFor();
    expect(await page.locator('.object-name').allTextContents()).toEqual(['Tree', 'Boat', 'Palm', 'Crow']);
    await row('Crow').getByText('This asana is in My work.').waitFor();
    await page.getByText('1 to add, 2 to keep beside another version, 1 left as it is here.').waitFor();
    await row('Boat').getByRole('radio', { name: 'Take theirs' }).check();
    expect(await row('Tree').getByRole('radio', { name: 'Keep both' }).isChecked()).toBe(true);
    await row('Boat').getByRole('button', { name: 'Do the same for all' }).click();
    expect(await row('Tree').getByRole('radio', { name: 'Take theirs' }).isChecked()).toBe(true);
    await page.getByText('1 to add, 2 to replace, 1 left as it is here.').waitFor();
    expect(await everything()).toBe(before);
    await button('Import').click();
    await said('1 added, 2 replaced, 1 left as it was.');
    expect(await page.locator('a.object-name').allTextContents()).toEqual(['Tree', 'Boat', 'Palm']);
    expect(await focused()).toBe('Tree');
    expect((await store.list()).objects).toHaveLength(4);
    expect((await store.versions('pose', 'tree')).map(({ text }) => text)).toEqual([MINE]);
  });

  it('brings nothing the second time', async () => {
    await openFile(file(COURSE, THEIRS, PALM, BOAT, CROW));
    await button('Import').click();
    await said('4 added.');
    const before = await everything();
    await button('Import something else').click();
    await heading('Import').waitFor();
    await drop(file(COURSE, THEIRS, PALM, BOAT, CROW));
    await page.getByText('Nothing to import.').waitFor();
    expect(await button('Import').count()).toBe(0);
    expect(await everything()).toBe(before);
  });

  it('follows what another tab does meanwhile', async () => {
    const own = await keep(MINE);
    await openFile(file(THEIRS, PALM));
    await answer('Keep both').waitFor();
    await store.change([{ do: 'replace', was: own, ...mine(THEIRS) }]);
    await row('Tree').getByText('This asana is in My work.').waitFor();
    expect(await page.getByRole('radio').count()).toBe(0);
  });

  it('that is a backup replaces what it knows as earlier without a question', async () => {
    await keep(FORMER);
    const [now, earlier] = [await asanaHash(THEIRS), await asanaHash(FORMER)];
    await openFile(file(`asanakit: 3\nkind: backup\ndate: 2026-12-03\nitems: [{ kind: pose, id: tree, hash: "${now}", earlier: ["${earlier}"] }]\n`, THEIRS));
    await page.getByRole('heading', { level: 1, name: /^Backup made / }).waitFor();
    await row('Tree').getByText('This is a later version of your asana, and takes its place.').waitFor();
    expect(await page.getByRole('radio').count()).toBe(0);
    await button('Import').click();
    await said('1 replaced.');
    expect(await store.read('pose', 'tree')).toMatchObject({ hash: now, earlierHashes: [earlier], origin: 'made-here' });
  });

  it('that is a backup with another asana than its list says does not replace yours without a question', async () => {
    await keep(FORMER);
    const [listed, earlier] = [await asanaHash(poseText('tree', 'Tree', 60)), await asanaHash(FORMER)];
    await openFile(file(`asanakit: 3\nkind: backup\ndate: 2026-12-03\nitems: [{ kind: pose, id: tree, hash: "${listed}", earlier: ["${earlier}"] }]\n`, THEIRS));
    await row('Tree').getByRole('radio', { name: 'Keep both' }).waitFor();
    expect(await row('Tree').getByRole('radio', { name: 'Keep both' }).isChecked()).toBe(true);
    await button('Import').click();
    await said('1 kept beside');
    expect(await store.read('pose', 'tree')).toMatchObject({ hash: earlier });
  });

  it('gives what can be read beside something damaged, and nothing at all of another version', async () => {
    await openFile(file(PALM, 'asanakit: 3\nkind: pose\nid: boat\nname: Boat\nlegs: 2\n'));
    await said('Not everything in this file is as it should be, and only what is listed here can be kept.');
    await row('Palm').waitFor();
    expect(await page.locator('.object-name').allTextContents()).toEqual(['Palm']);
    await button('Import something else').click();
    await heading('Import').waitFor();
    await drop(file(PALM, 'asanakit: 2\nkind: pose\nid: boat\nname: Boat\n'));
    await said('This was made with an earlier asanakit and cannot be opened here.');
    expect((await store.list()).objects).toEqual([]);
  });

  it('that finds no room is not stored in part, and says so', async () => {
    await context.close();
    context = await browser.newContext();
    page = await context.newPage();
    await page.goto(secureStudio());
    await limitStorage(page, 400_000);
    store = await openStoreIn(page);
    await keep(MINE);
    const before = await everything();
    const long = `asanakit: 3\nkind: pose\nid: long\nname: Long\ndescription: "${Array.from({ length: 60_000 }, (_, n) => (n * 7919).toString(36)).join(' ')}"\n`;
    await page.evaluate(() => { location.hash = '#/import'; });
    await heading('Import').waitFor();
    await drop(file(PALM, THEIRS, ...['a', 'b', 'c', 'd'].map((id) => long.replace('id: long', `id: ${id}`))));
    await button('Import').click();
    await said('This device has no room left for Studio, so nothing was changed.');
    expect(await button('Import').count()).toBe(1);
    expect(await everything()).toBe(before);
  });

  it('fits a phone, and every command is large enough for a finger', async () => {
    await keep(MINE);
    await openFile(file(THEIRS, PALM));
    await page.locator('.differences').waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    const heights = await page.getByRole('main').locator('button, label').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    await page.setViewportSize(LAPTOP);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
});

describe('a file that is dropped while Import shows another one', () => {
  it('takes its place, with questions of its own', async () => {
    await keep(MINE);
    await openFile(THEIRS);
    await answer('Take theirs').check();
    await drop(poseText('tree', 'Tree', 60));
    await page.getByText('left knee by 50 degrees').waitFor();
    expect(await answer('Keep both').isChecked()).toBe(true);
    await drop(file(THEIRS, poseText('palm', 'Palm')));
    await heading('2 asanas').waitFor();
    expect(await focused()).toBe('2 asanas');
  });

  it('is refused with a reason, and the other one stays', async () => {
    await openFile(poseText('palm', 'Palm'));
    await heading('Palm').waitFor();
    await drop('See you on Tuesday');
    await said('There is no sheet and no asana in this.');
    expect(await heading('Palm').count()).toBe(1);
    await button('Keep').click();
    await said('This asana is in My work.');
  });
});
