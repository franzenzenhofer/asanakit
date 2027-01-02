import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { askDatabase, openTab } from '../../../tests/browser/store-tab.js';
import { insecureStudio, secureStudio } from '../../../tests/browser/studio.js';
import { ASANAS, mine, poseText } from '../../../tests/store-documents.js';
import type { ObjectStore } from '../../store/objects.js';
import type { StoredObject } from '../../store/record.js';

let browser: Browser;
let context: BrowserContext;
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

const field = (): Locator => page.getByRole('searchbox');

const cards = (): Locator => page.locator('.index-card');

const names = (): Promise<string[]> => page.locator('.index-name').allTextContents();

const heading = (name: string): Promise<void> => page.getByRole('heading', { name, exact: true }).waitFor();

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const status = (words: string): Promise<void> => page.getByRole('status').filter({ hasText: words }).waitFor({ state: 'attached' });

const said = (words: string): Promise<void> => page.locator('.message', { hasText: words }).waitFor();

const scrollTop = (): Promise<number> => page.evaluate(() => window.scrollY);

const focused = (): Promise<string | null> => page.evaluate(() => document.activeElement?.getAttribute('href') ?? document.activeElement?.tagName ?? null);

describe('finding an asana', () => {
  it('"shavasana" leads to Corpse Pose, and Back to the search', async () => {
    await open('#/asanas');
    await page.getByRole('searchbox', { name: `Search ${ASANAS} asanas` }).fill('shavasana');
    await status('1 asana');
    await cards().click();
    await heading('Corpse Pose');
    await page.locator('.figure-stage svg').first().waitFor();
    expect(new URL(page.url()).hash).toBe('#/asana/savasana');
    await button('Back').click();
    await heading('Asanas');
    expect(await field().inputValue()).toBe('shavasana');
    expect(await names()).toEqual(['Corpse Pose']);
  });

  it('begins with the easy standing asanas, and asks for no text of a file', async () => {
    const asked: string[] = [];
    page.on('request', (request) => asked.push(request.url()));
    await open('#/asanas');
    await status(`${ASANAS} asanas`);
    await cards().first().locator('svg').first().waitFor();
    const text = await Promise.all(asked.filter((address) => address.endsWith('.js')).map(async (address) => (await fetch(address)).text()));
    expect(text.length).toBeGreaterThan(0);
    expect(text.filter((script) => script.includes('kind: pose'))).toEqual([]);
    const all = await names();
    await page.getByRole('combobox', { name: 'Family' }).selectOption('Standing');
    await page.getByRole('combobox', { name: 'Level' }).selectOption('Level 1');
    const easy = await names();
    expect(easy.length).toBeGreaterThan(1);
    expect(all.slice(0, easy.length)).toEqual(easy);
  });

  it('shows an own one first, marked as such, and only when somebody searches', async () => {
    await add(poseText('my-tree', 'Tree of mine'));
    await open('#/asanas');
    await status(`${ASANAS} asanas`);
    await field().fill('tree');
    await cards().filter({ hasText: 'Mine' }).waitFor();
    expect((await names())[0]).toBe('Tree of mine');
    expect(await cards().filter({ hasText: 'Mine' }).count()).toBe(1);
    await cards().first().click();
    await heading('Tree of mine');
  });

  it('does not call mine what was shared', async () => {
    await store.change([{ do: 'add', text: poseText('her-tree', 'Tree of hers'), origin: 'received' }]);
    await open('#/asanas');
    await field().fill('tree');
    await cards().filter({ hasText: 'Tree of hers' }).filter({ hasText: 'Shared with you' }).waitFor();
    expect(await cards().filter({ hasText: 'Mine' }).count()).toBe(0);
  });
});

describe('going back', () => {
  it('finds the filters, the place on the page and the opened card', async () => {
    await open('#/asanas');
    await page.getByRole('combobox', { name: 'Family' }).selectOption('Standing');
    await page.getByRole('combobox', { name: 'Level' }).selectOption('Level 2');
    const found = await names();
    expect(found.length).toBeGreaterThan(6);
    const card = cards().nth(found.length - 1);
    const address = await card.getAttribute('href');
    await card.scrollIntoViewIfNeeded();
    const top = await scrollTop();
    expect(top).toBeGreaterThan(300);
    await card.click();
    await button('Back').waitFor();
    expect(await scrollTop()).toBe(0);
    await expect.poll(focused).toBe('H1');
    await page.goBack();
    await heading('Asanas');
    expect(await names()).toEqual(found);
    await expect.poll(scrollTop).toBe(top);
    await expect.poll(focused).toBe(address);
  });

  it('is not the same as opening the page again', async () => {
    await open('#/asanas');
    await cards().nth(20).scrollIntoViewIfNeeded();
    await cards().nth(20).click();
    await button('Back').waitFor();
    await page.getByRole('link', { name: 'asanakit' }).click();
    await page.locator('nav').getByRole('link', { name: 'Asanas' }).click();
    await heading('Asanas');
    expect(await scrollTop()).toBe(0);
    await expect.poll(focused).toBe('H1');
  });

  it('finds the place in My work too, whose list is read again', async () => {
    for (let n = 10; n < 40; n += 1) await add(poseText(`tree-${n}`, `Tree ${n}`));
    await open('#/home');
    await page.getByRole('tab', { name: 'Asanas' }).click();
    const row = page.getByRole('link', { name: 'Tree 12', exact: true });
    await row.scrollIntoViewIfNeeded();
    const top = await scrollTop();
    expect(top).toBeGreaterThan(300);
    await row.click();
    await heading('Tree 12');
    await page.goBack();
    await heading('My work');
    await expect.poll(scrollTop).toBe(top);
    await expect.poll(focused).toBe('#/asana/tree-12');
  });
});

describe('when nothing is there', () => {
  it('the search is quoted, and the closest names lead on', async () => {
    await open('#/asanas');
    await field().fill('lotuss flower');
    await page.getByText("Nothing called 'lotuss flower'.").first().waitFor({ state: 'attached' });
    const offered = await page.locator('.close-names button').allTextContents();
    expect(offered.length).toBeGreaterThan(0);
    expect(offered.length).toBeLessThanOrEqual(3);
    await page.locator('.close-names button').first().click();
    await cards().first().waitFor();
    expect(await field().inputValue()).toBe(offered[0]);
  });

  it('filters that hide every find are named and can be cleared, and the search stays', async () => {
    await open('#/asanas');
    await page.getByRole('combobox', { name: 'Family' }).selectOption('Seated');
    await field().fill('shavasana');
    await page.locator('.index-nothing').getByText("Nothing called 'shavasana' in Seated.").waitFor();
    await button('Clear filters').click();
    await cards().waitFor();
    expect(await names()).toEqual(['Corpse Pose']);
    expect(await field().inputValue()).toBe('shavasana');
  });

  it('My work offers its closest names', async () => {
    await add(poseText('palm', 'Swaying palm'));
    await open('#/home');
    await page.getByRole('tab', { name: 'Asanas' }).click();
    await field().fill('swayingpolmx');
    await button('Swaying palm').click();
    await page.getByRole('link', { name: 'Swaying palm' }).waitFor();
  });
});

describe('the sheets', () => {
  it('have a search of their own, and each tab keeps what it had', async () => {
    await open('#/asanas');
    await field().fill('tree');
    await page.getByRole('tab', { name: 'Sheets' }).click();
    await status('8 sheets');
    expect(await field().inputValue()).toBe('');
    await field().fill('hatha');
    await status('1 sheet');
    expect(await page.locator('.index-sheet').getAttribute('href')).toBe('#/sheet/hatha-beginner');
    await page.locator('.index-sample svg').nth(3).waitFor();
    await page.getByRole('tab', { name: 'Asanas' }).click();
    expect(await field().inputValue()).toBe('tree');
    await page.getByRole('tab', { name: 'Sheets' }).click();
    expect(await field().inputValue()).toBe('hatha');
  });
});

/** Which cards have a drawing, and which of them are on the screen. */
const drawn = (): Promise<{ readonly drawn: number; readonly blank: number; readonly first: boolean }> => page.evaluate(() => {
  const places = [...document.querySelectorAll('.index-card .figure-drawing')];
  const isDrawn = (place: Element): boolean => place.querySelector('svg') !== null;
  const isShown = (place: Element): boolean => {
    const { top, bottom } = place.getBoundingClientRect();
    return bottom > 0 && top < window.innerHeight;
  };
  return {
    drawn: places.filter(isDrawn).length,
    blank: places.filter((place) => isShown(place) && !isDrawn(place)).length,
    first: places.slice(0, 1).some(isDrawn),
  };
});

it('only the figures on the screen and near it are drawn, wherever somebody scrolls', async () => {
  await open('#/asanas');
  await status(`${ASANAS} asanas`);
  await expect.poll(drawn).toMatchObject({ blank: 0, first: true });
  expect((await drawn()).drawn).toBeLessThan(20);
  for (const part of [0.3, 0.6, 1]) {
    await page.evaluate((share) => window.scrollTo(0, document.documentElement.scrollHeight * share), part);
    await expect.poll(drawn).toMatchObject({ blank: 0, first: false });
    expect((await drawn()).drawn).toBeLessThan(20);
  }
});

it('what is scrolled under the dock does not show through it', async () => {
  await open('#/asanas');
  await status(`${ASANAS} asanas`);
  const seenOnDock = (): Promise<number> => page.evaluate(() => {
    const top = document.querySelector('nav')?.getBoundingClientRect().top ?? 0;
    const across = Array.from({ length: 38 }, (_, n) => document.elementFromPoint(5 + n * 10, top + 20));
    return across.filter((element) => element?.closest('nav') === null).length;
  });
  for (let top = 0; top < 600; top += 50) {
    await page.evaluate((to) => window.scrollTo(0, to), top);
    expect(await seenOnDock()).toBe(0);
  }
});

describe('what goes wrong', () => {
  /** Changes the text of a stored asana so that nobody can read it. */
  const damage = async (): Promise<void> => {
    const healthy = await add(poseText('old', 'Old one'));
    const [other] = context.pages();
    if (other === undefined) throw new Error('no other tab');
    await askDatabase(other, 'put', { ...healthy, text: healthy.text.replace('asanakit: 4', 'asanakit: 3') });
  };

  it('a damaged own asana is mentioned when somebody searches, and its page says so', async () => {
    await damage();
    await open('#/asanas');
    await field().fill('old');
    await said('One of your own asanas is damaged and cannot be searched.');
    await open('#/asana/old');
    await said("Studio cannot read the asana 'Old one'. It stays on this device as it is.");
  });

  it('without a store the Library can be searched, and says what is missing', async () => {
    await page.goto(`${insecureStudio()}/#/asanas`);
    await field().fill('shavasana');
    await status('1 asana');
    await said('Your own asanas cannot be opened, so only the Library is searched.');
    await cards().click();
    await heading('Corpse Pose');
  });

  it('an asana that is not here says where it may be', async () => {
    await open('#/asana/monday');
    await page.getByText('This asana is not on this device.').waitFor();
    expect(await page.getByRole('link', { name: 'Recently deleted' }).getAttribute('href')).toBe('#/home/deleted');
    await page.getByRole('link', { name: 'Open Asanas' }).click();
    await heading('Asanas');
  });
});
