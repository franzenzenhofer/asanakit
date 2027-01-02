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

const cards = (): Locator => page.locator(':is(.asana-tile, .asana-row)');

const names = (): Promise<string[]> => page.locator('.asana-place .card-name').allTextContents();

const heading = (name: string): Promise<void> => page.getByRole('heading', { name, exact: true }).waitFor();

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const chip = (name: string): Locator => page.locator('.chip', { hasText: new RegExp(`^${name}$`) });

const isChosen = (name: string): Promise<boolean> => page.getByRole('radio', { name, exact: true }).isChecked();

const status = (words: string): Promise<void> => page.getByRole('status').filter({ hasText: words }).waitFor({ state: 'attached' });

const said = (words: string): Promise<void> => page.locator('.message', { hasText: words }).waitFor();

const scrollTop = (): Promise<number> => page.evaluate(() => window.scrollY);

const focused = (): Promise<string | null> => page.evaluate(() => document.activeElement?.getAttribute('href') ?? document.activeElement?.tagName ?? null);

describe('finding an asana', () => {
  it('"shavasana" leads to Corpse Pose, and Back to the search', async () => {
    await open('#/asanas');
    await page.getByRole('searchbox', { name: `Search ${ASANAS} asanas` }).fill('shavasana');
    await status('1 asana');
    await cards().getByRole('link').click();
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
    await chip('Standing').click();
    await chip('Level 1').click();
    const easy = await names();
    expect(easy.length).toBeGreaterThan(1);
    expect(all.slice(0, easy.length)).toEqual(easy);
  });

  it('shows an own one first, marked as such, and without a search only under Yours', async () => {
    await add(poseText('my-tree', 'Tree of mine'));
    await open('#/asanas');
    await status(`${ASANAS} asanas`);
    await field().fill('tree');
    await cards().filter({ hasText: 'Yours' }).waitFor();
    expect((await names())[0]).toBe('Tree of mine');
    expect(await cards().filter({ hasText: 'Yours' }).count()).toBe(1);
    await button('Clear').click();
    await chip('Yours').click();
    await expect.poll(names).toEqual(['Tree of mine']);
    await cards().getByRole('link').click();
    await heading('Tree of mine');
  });

  it('does not call mine what was shared', async () => {
    await store.change([{ do: 'add', text: poseText('her-tree', 'Tree of hers'), origin: 'received' }]);
    await open('#/asanas');
    await field().fill('tree');
    await cards().filter({ hasText: 'Tree of hers' }).filter({ hasText: 'Shared with you' }).waitFor();
    expect(await cards().filter({ hasText: 'Yours' }).count()).toBe(0);
  });
});

describe('going back', () => {
  it('finds the filters, the place on the page and the opened card', async () => {
    await open('#/asanas');
    await chip('Standing').click();
    await chip('Level 2').click();
    const found = await names();
    expect(found.length).toBeGreaterThan(6);
    const card = cards().nth(found.length - 1);
    const address = await card.getByRole('link').getAttribute('href');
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
    expect([await isChosen('Standing'), await isChosen('Level 2')]).toEqual([true, true]);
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
    await open('#/home/asanas');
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
  it('the asanas near to the name are shown, and one tap opens one', async () => {
    await open('#/asanas');
    await field().fill('wariorr zz');
    await heading('No asana of this name');
    await page.getByText('Near to it', { exact: true }).waitFor();
    const offered = await names();
    expect(offered.length).toBeGreaterThan(0);
    expect(offered.length).toBeLessThanOrEqual(3);
    await cards().first().getByRole('link').click();
    await heading(offered[0] ?? '');
  });

  it('a find that the filters hide is shown all the same, with a line that says so, and they can be cleared', async () => {
    await open('#/asanas');
    await chip('Seated').click();
    await field().fill('shavasana');
    await page.getByText('Not in Seated, but among all asanas', { exact: true }).waitFor();
    expect(await names()).toEqual(['Corpse Pose']);
    expect(await page.locator('.chip').count()).toBe(0);
    await button('Clear filters').click();
    await expect.poll(names).toEqual(['Corpse Pose']);
    expect(await field().inputValue()).toBe('shavasana');
    await button('Clear').click();
    await expect.poll(() => isChosen('All')).toBe(true);
  });

  it('a family without an asana of this level says so', async () => {
    await open('#/asanas');
    await chip('Restorative').click();
    await chip('Level 5').click();
    await heading('No asana in Restorative, Level 5');
    await button('Clear filters').click();
    await status(`${ASANAS} asanas`);
  });

  it('My work offers its closest names', async () => {
    await add(poseText('palm', 'Swaying palm'));
    await open('#/home/asanas');
    await field().fill('swayingpolmx');
    await button('Swaying palm').click();
    await page.getByRole('link', { name: 'Swaying palm' }).waitFor();
  });
});

/** Which cards have a drawing, and which of them are on the screen. */
const drawn = (): Promise<{ readonly drawn: number; readonly blank: number; readonly first: boolean }> => page.evaluate(() => {
  const places = [...document.querySelectorAll(':is(.asana-tile, .asana-row) .figure-drawing')];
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
  expect((await drawn()).drawn).toBeLessThan(24);
  for (const part of [0.3, 0.6, 1]) {
    await page.evaluate((share) => window.scrollTo(0, document.documentElement.scrollHeight * share), part);
    await expect.poll(drawn).toMatchObject({ blank: 0, first: false });
    expect((await drawn()).drawn).toBeLessThan(24);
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
    await said('Your own asanas cannot be opened, so only the Library is here.');
    await cards().getByRole('link').click();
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

describe('the chips', () => {
  it('scroll in their own row, with the chosen one in view, and the page stays as wide as the window', async () => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 700 });
      await open('#/asanas');
      await page.getByRole('radio', { name: 'All', exact: true }).focus();
      await page.keyboard.press('End');
      await expect.poll(() => isChosen('Transitions')).toBe(true);
      await expect.poll(async () => { const box = await chip('Transitions').boundingBox(); return box !== null && box.x >= 0 && box.x + box.width <= width; }).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      const sizes = await page.locator('.chip').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ width: wide, height }) => Math.min(wide, height)));
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
      await chip('All').click();
    }
  });
});

describe('what the teacher made', () => {
  it('is under Yours, and says so when there is nothing yet', async () => {
    await open('#/asanas');
    await chip('Yours').click();
    await heading('Nothing of yours yet');
    expect(await page.getByRole('radiogroup').count()).toBe(1);
    await add(poseText('tree', 'Tree'));
    await cards().filter({ hasText: 'Tree' }).getByRole('link').click();
    await heading('Tree');
  });

  it('can be ticked and deleted together, which can be undone', async () => {
    for (const n of [1, 2, 3]) await add(poseText(`tree-${n}`, `Tree ${n}`));
    await open('#/asanas');
    await chip('Yours').click();
    await button('Select').click();
    await heading('0 chosen');
    await cards().filter({ hasText: 'Tree 1' }).click();
    await cards().filter({ hasText: 'Tree 3' }).click();
    await heading('2 chosen');
    await button('Delete').click();
    await said('2 deleted');
    await expect.poll(names).toEqual(['Tree 2']);
    await button('Undo').click();
    await expect.poll(async () => (await names()).length).toBe(3);
  });
});
