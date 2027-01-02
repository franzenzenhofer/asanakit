/** What the tests of the sheet builder and of the asana editor need together: a tab with the screen, a second one with the store, and what a teacher does in it. */
import { randomBytes } from 'node:crypto';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, expect } from 'vitest';
import type { ObjectStore } from '../../src/store/objects.js';
import type { Origin, StoredObject } from '../../src/store/record.js';
import { poseText } from '../store-documents.js';
import { launch } from './chromium.js';
import { firstChangeOn, openChooseOn } from './first-change.js';
import { openStoreIn, openTab } from './store-tab.js';
import { limitStorage, secureStudio } from './studio.js';

export const PHONE = { width: 390, height: 844 };
export const LAPTOP = { width: 1280, height: 800 };

let browser: Browser;
let context: BrowserContext;
/** A second tab with the store, which looks at what is stored and makes changes of its own. */
export let other: Page;
export let store: ObjectStore;
/** The tab with the builder. Like the two above it is a new one for each test. */
export let page: Page;

/** Call it once at the top of a test file. */
export const openForEachTest = (): void => {
  beforeAll(async () => {
    browser = await launch();
  });
  afterAll(() => browser.close());
  beforeEach(async () => {
    context = await browser.newContext({ viewport: PHONE });
    ({ page: other, store } = await openTab(context));
    page = await context.newPage();
    // So that a click which never happens says which one it was.
    page.setDefaultTimeout(8000);
  });
  afterEach(() => context.close());
};

/** Another device, which has room for this many bytes. The builder and the store share its only tab. */
export const openOnSmallDevice = async (room: number): Promise<void> => {
  await context.close();
  context = await browser.newContext({ viewport: PHONE });
  page = await context.newPage();
  await page.goto(secureStudio());
  await limitStorage(page, room);
  store = await openStoreIn(page);
};

export const open = (address: string): Promise<unknown> => page.goto(`${secureStudio()}/${address}`);

export const title = (name: string): Locator => page.getByRole('heading', { level: 1, name, exact: true });

export const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

/** What a screen reader says for the button of an asana that is saved. */
export const SAVED = 'Saved in your sheets, opens the list';

export const field = (label: string): Locator => page.getByLabel(label, { exact: true });

/** In the editor for an asana. */
export const openDetails = async (): Promise<void> => {
  await page.getByRole('tab', { name: 'Details' }).click();
  await field('Sanskrit name').waitFor();
};

/** In the editor for an asana. The parts of the body can be pulled while this tab is open. */
export const openMove = async (): Promise<void> => {
  await page.getByRole('tab', { name: 'Move' }).click();
  await field('Part of the body').waitFor();
};

export const openChoose = (): Promise<void> => openChooseOn(page);

export const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();

export const sections = (): Locator => page.locator('.builder-section');

export const stepNames = (): Promise<string[]> => page.locator('.builder-section .object-name').allTextContents();

export const stepsAre = (count: number): Promise<void> =>
  page.waitForFunction((wanted) => document.querySelectorAll('.builder-section .object-row').length === wanted, count).then(() => undefined);

export const add = async (text: string, origin: Origin = 'made-here'): Promise<StoredObject> => (await store.change([{ do: 'add', text, origin }]))[0];

/** Stores asanas until not even a small one has room. */
export const fillDevice = async (): Promise<void> => {
  let count = 0;
  for (let size = 200_000; size > 200; size = Math.floor(size / 2)) {
    for (let isFull = false; !isFull;) {
      const text = `${poseText(`full-${count}`, 'Full')}description: ${randomBytes(size / 2).toString('hex')}\n`;
      await add(text).then(() => { count += 1; }, () => { isFull = true; });
    }
  }
};

export const firstChange = (): Locator => firstChangeOn(page);

export const bareSheet = (id: string, name: string, names: readonly string[] = ['Practice']): string =>
  `asanakit: 4\nkind: sheet\nid: ${id}\nname: ${name}\nsections: [${names.map((section) => `{ name: ${section}, steps: [] }`).join(', ')}]\n`;

/** Waits until the element with this text has the focus. */
export const focusIsOn = (text: string): Promise<unknown> => page.waitForFunction((wanted) => document.activeElement?.textContent === wanted, text);

/** Waits until the store holds a sheet that says this. */
export const storedWith = async (id: string, words: string | RegExp): Promise<StoredObject> => {
  for (let tries = 0; tries < 100; tries += 1) {
    const object = await store.read('sheet', id);
    if (object !== undefined && new RegExp(words).test(object.text)) return object;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`"${id}" never said ${String(words)}: ${(await store.read('sheet', id))?.text ?? 'nothing'}`);
};

/** Puts asanas into the sheet through the open picker. */
export const pick = async (...names: readonly string[]): Promise<void> => {
  for (const name of names) {
    await page.getByRole('searchbox').fill(name);
    await button(`Add ${name}`).first().click();
    await page.getByRole('status').filter({ hasText: `${name} is in ` }).waitFor({ state: 'attached' });
  }
};

/**
 * The browser hides a dialog that is closed at once, and the page takes its address back only after that. Until then it is still on the
 * page, but has no role any more. Whoever opens another address in between is led away from it.
 */
export const pickerIsGone = (): Promise<void> => page.locator('dialog').waitFor({ state: 'detached' });

export const closePicker = async (): Promise<void> => {
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await pickerIsGone();
};

export const newSection = async (name: string): Promise<void> => {
  await button('New section').click();
  await page.waitForFunction(() => document.activeElement instanceof HTMLInputElement);
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  // The page beside the list shows the new section too.
  await sections().getByRole('heading', { level: 2, name, exact: true }).waitFor();
};

/** The asana with this id as it is being changed: what its draft has, or the store when there is none. */
export const workText = async (id: string): Promise<string> =>
  (await store.drafts()).drafts.find(({ source }) => source.id === id)?.now.text ?? (await store.read('pose', id))?.text ?? '';

/** In the editor: opens the list for what was changed, and saves it as it is ticked. */
export const saveChanges = async (): Promise<void> => {
  await button('Save').click();
  await page.getByRole('dialog', { name: 'Save to' }).getByRole('button', { name: 'Save' }).click();
  await page.getByText(/^Saved/).first().waitFor();
};

/**
 * What the store has of an asana when it changes no more. A finger that rests on its way is stored there too, so the first change after
 * a pull is not always the last one.
 */
export const storedAtRest = async (id: string, before: string): Promise<string> => {
  let last = before;
  await expect.poll(async () => {
    const seen = last;
    last = await workText(id);
    return last !== before && last === seen;
  }, { interval: 1000 }).toBe(true);
  return last;
};
