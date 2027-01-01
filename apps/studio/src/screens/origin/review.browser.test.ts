import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { olderAsana } from '../../../tests/older-asana.js';
import { launch } from '../../../tests/browser/chromium.js';
import { openTab } from '../../../tests/browser/store-tab.js';
import { secureStudio } from '../../../tests/browser/studio.js';
import { libraryHash, poseText, variationText } from '../../../tests/store-documents.js';
import type { ObjectStore } from '../../store/objects.js';
import type { Origin, StoredObject } from '../../store/record.js';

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

const open = (address: string): Promise<unknown> => page.goto(`${secureStudio()}/${address}`);

const heading = (name: string): Promise<void> => page.getByRole('heading', { level: 1, name, exact: true }).waitFor();

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();

const nothingSaid = (text: string): Promise<void> => expect.poll(() => page.locator('.message', { hasText: text }).count()).toBe(0);

const bothDrawn = (): Promise<void> => page.locator('.version .figure-drawing > svg').nth(1).waitFor();

const captions = (): Promise<string[]> => page.locator('.version figcaption').allTextContents();

const add = async (text: string, origin: Origin = 'made-here'): Promise<StoredObject> => (await store.change([{ do: 'add', text, origin }]))[0];

/** A sheet that was made when the Library had another Plough Pose. */
const addDay = async (origin?: Origin): Promise<StoredObject> => add(`asanakit: 3
kind: sheet
id: day
name: Day
sections:
  - name: One
    steps: [{ pose: halasana }, { pose: tadasana }]
poses: [{ id: halasana, hash: '${olderAsana.hash}' }, { id: tadasana, hash: '${await libraryHash('tadasana')}' }]
`, origin);

const NOTICE = "'Plough Pose' has a newer drawing.";
const USE = 'Use new for Plough Pose';
const KEEP = 'Keep for Plough Pose';

/** The lines of the first figure of the sheet. */
const plough = async (): Promise<string> => {
  const figure = page.locator('.step svg').first();
  await figure.waitFor();
  return figure.innerHTML();
};

describe('a sheet with an older drawing of the Library', () => {
  it('draws the one it was made with until Use new, and its hash changes only then', async () => {
    const day = await addDay();
    await open('#/sheet/day');
    await said(NOTICE);
    const old = await plough();
    await button('Review').click();
    await page.waitForURL(/#\/sheet\/day\/review$/);
    await heading('Day');
    await bothDrawn();
    expect(await captions()).toEqual(['In this sheet', 'Newer']);
    expect(await page.locator('.differences li').count()).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    expect(await store.read('sheet', 'day')).toMatchObject({ text: day.text, hash: day.hash });

    await button(USE).click();
    await said("'Plough Pose' has the newer drawing now. What you had stays under Earlier versions.");
    await page.getByText('There is no newer drawing for this sheet.').waitFor();
    const now = await store.read('sheet', 'day');
    expect(now?.hash).not.toBe(day.hash);
    expect(now?.text).toContain(await libraryHash('halasana'));
    expect(await store.versions('sheet', 'day')).toMatchObject([{ text: day.text }]);
    await open('#/sheet/day');
    await expect.poll(plough).not.toBe(old);
    await nothingSaid(NOTICE);
  });

  it('leaves the paper all the room below the notice on a laptop', async () => {
    await addDay();
    await page.setViewportSize({ width: 1280, height: 800 });
    await open('#/sheet/day');
    await said(NOTICE);
    // Both of one moment: the pages are drawn again when the paper has its size, and the notice comes by itself.
    const room = (): Promise<{ readonly between: number; readonly end: number } | undefined> => page.evaluate((words) => {
      const notice = [...document.querySelectorAll('.message')].find((one) => one.textContent?.includes(words))?.getBoundingClientRect();
      const pages = document.querySelector('.sheet-pages:has(.desk)')?.getBoundingClientRect();
      return notice && pages && { between: Math.floor(pages.top - notice.bottom), end: pages.bottom };
    }, NOTICE);
    await expect.poll(async () => { const now = await room(); return now && { ...now, isNear: now.between < 2 }; }).toMatchObject({ isNear: true, end: 800 });
  });

  it('has the old one again after Undo', async () => {
    const day = await addDay();
    await open('#/sheet/day/review');
    await button(USE).click();
    await said('has the newer drawing now');
    await button('Undo').click();
    await button(USE).waitFor();
    expect(await store.read('sheet', 'day')).toMatchObject({ text: day.text, hash: day.hash });
  });

  it('is not asked again after Keep, and nothing of it changes', async () => {
    const { text, hash, changedAt } = await addDay();
    await open('#/sheet/day/review');
    await button(KEEP).click();
    await said("'Plough Pose' stays as it is here.");
    await page.getByText('You keep the one you have.').waitFor();
    expect(await store.read('sheet', 'day')).toMatchObject({ text, hash, changedAt, earlierHashes: [] });
    await open('#/sheet/day');
    await plough();
    await nothingSaid(NOTICE);
    await open('#/sheet/day/review');
    await button(USE).waitFor();
    expect(await button(KEEP).count()).toBe(0);
  });

  it('says that the old one cannot be had, shows nothing in its place, and Retry brings it', async () => {
    await addDay();
    await page.route('**/revisions/*', (route) => route.abort('internetdisconnected'));
    await open('#/sheet/day/review');
    await said("The drawing of 'Plough Pose' could not be loaded. Check the connection and try again.");
    await page.locator('.version .figure-drawing > svg').waitFor();
    expect(await page.locator('.version').first().locator('svg').count()).toBe(0);
    expect(await captions()).toEqual(['In this sheet. This drawing could not be loaded', 'Newer']);
    await page.unroute('**/revisions/*');
    await button('Retry').click();
    await bothDrawn();
    expect(await captions()).toEqual(['In this sheet', 'Newer']);
  });

  it('says nothing when it was received, because it stays as it came', async () => {
    await addDay('received');
    await open('#/sheet/day');
    await plough();
    await nothingSaid(NOTICE);
    await open('#/sheet/day/review');
    await page.getByText('This sheet is not yours, so it stays as it is. Your first change with Edit makes a copy.').waitFor();
  });
});

describe('a variation of an own asana', () => {
  /** The variation, made before the knee of its original was bent this far. */
  const addLow = async (knee: number): Promise<StoredObject> => {
    const tree = await add(poseText('tree', 'Tree', 10));
    const low = await add(variationText('low', 'Low tree', { base: 'tree', hash: tree.hash }));
    await store.change([{ do: 'replace', was: tree, origin: 'made-here', text: poseText('tree', 'Tree', knee) }]);
    return low;
  };

  it('stays as it is when that changes, and takes the change with a yes', async () => {
    const low = await addLow(60);
    await open('#/asana/low');
    await said("'Tree' has a newer drawing.");
    await button('Review').click();
    await page.getByText("Made from 'Tree', which has a newer drawing. What is different in 'Low tree' is kept.").waitFor();
    expect(await captions()).toEqual(['Now', 'Newer']);
    expect(await page.locator('.differences li').allTextContents()).toEqual(['Bent or turned another way: left knee by 50 degrees']);
    expect(await page.locator('.review-problems').count()).toBe(0);
    expect(await store.read('pose', 'low')).toMatchObject({ hash: low.hash });
    await button('Use new for Low tree').click();
    await said("'Low tree' has the newer drawing now.");
    const now = await store.read('pose', 'low');
    expect(now?.base).toBe(poseText('tree', 'Tree', 60));
    expect(now?.hash).not.toBe(low.hash);
    expect(now?.text).toContain('difficulty: 1');
  });

  it('says on the spot what the body cannot do', async () => {
    await addLow(175);
    await open('#/asana/low/review');
    await page.getByText('The left knee bends further than a knee can.').waitFor();
  });

  it('stays as it is, without a question, when that was deleted', async () => {
    const tree = await add(poseText('tree', 'Tree', 10));
    await add(variationText('low', 'Low tree', { base: 'tree', hash: tree.hash }));
    await store.change([{ do: 'remove', was: tree }]);
    await open('#/asana/low');
    await page.locator('.asana-stage svg').first().waitFor();
    await nothingSaid('newer drawing');
    await open('#/asana/low/review');
    await page.getByText('There is no newer drawing for this asana.').waitFor();
  });
});

it('an address without an object says so', async () => {
  await open('#/sheet/monday/review');
  await page.getByText('This sheet is not on this device.').waitFor();
  await heading('Newer drawings');
});
