import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { askDatabase, openTab } from '../../../tests/browser/store-tab.js';
import { insecureStudio, secureStudio } from '../../../tests/browser/studio.js';
import { titleIs } from '../../../tests/browser/window-title.js';
import { libraryHash, mine, mixedSheetText, poseText } from '../../../tests/store-documents.js';
import type { ObjectStore } from '../../store/objects.js';
import type { Origin, StoredObject } from '../../store/record.js';

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };
const HATHA = '#/sheet/hatha-beginner';
const NOBODY_HAS = `sha256:${'0'.repeat(64)}`;

let browser: Browser;
let context: BrowserContext;
/** A second tab with the store, which looks at what is stored and makes changes of its own. */
let other: Page;
let store: ObjectStore;
let page: Page;

beforeAll(async () => {
  browser = await launch();
});

afterAll(() => browser.close());

beforeEach(async () => {
  context = await browser.newContext({ viewport: PHONE });
  ({ page: other, store } = await openTab(context));
  page = await context.newPage();
});

afterEach(() => context.close());

const open = (address: string): Promise<unknown> => page.goto(`${secureStudio()}/${address}`);

const heading = (name: string): Locator => page.getByRole('heading', { level: 1, name, exact: true });

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const link = (name: string): Locator => page.getByRole('link', { name, exact: true });

const steps = (): Locator => page.getByRole('listitem');

const said = (text: string): Promise<void> => page.locator('.message', { hasText: text }).waitFor();

const add = async (text: string, origin: Origin = 'made-here'): Promise<StoredObject> => (await store.change([{ do: 'add', text, origin }]))[0];

/** A sheet with a pin, a whole asana and a variation of `tree`, which is stored first. */
const addMixed = async (pin: string, origin: Origin = 'made-here'): Promise<StoredObject> => {
  const tree = await add(poseText('tree', 'Tree'));
  return add(mixedSheetText({ pin, base: tree.hash }), origin);
};

describe('a bundled sheet on a phone', () => {
  it('is a list to read: sections, large figures, numbers as on paper, sides, breaths and cues', async () => {
    await open(HATHA);
    await heading('Hatha Beginner Flow').waitFor();
    await titleIs(page, 'Hatha Beginner Flow');
    expect(await page.getByRole('heading', { level: 2 }).allTextContents()).toEqual(['Arriving', 'Warming the spine', 'From the knees to the feet', 'Standing', 'Floor']);
    expect(await steps().count()).toBe(18);
    const lunge = page.getByRole('img', { name: 'Steps 6 and 7, Low Lunge, view from the right, right then left, 5 breaths each, inhale.', exact: true });
    await lunge.scrollIntoViewIfNeeded();
    await lunge.locator('svg').first().waitFor();
    const step = steps().filter({ has: lunge });
    expect(await step.locator('.step-name').textContent()).toBe('6 + 7Low Lunge');
    expect(await step.locator('.step-hold').textContent()).toBe('R + L, 5 breaths, inhale');
    expect(await step.locator('.tally-stroke').count()).toBe(5);
    expect(await step.locator('[lang="sa-Latn"]').textContent()).toBe('Añjaneyāsana');
    expect(await page.getByRole('region', { name: 'Pages' }).count()).toBe(0);
  });

  it('draws only the figures that somebody can see, and the next ones on the way', async () => {
    await open(HATHA);
    await page.locator('.figure-drawing > svg').first().waitFor();
    await page.waitForTimeout(300);
    const drawn = (): Promise<number> => page.locator('.figure-drawing > svg').count();
    expect(await drawn()).toBeLessThan(6);
    await steps().last().scrollIntoViewIfNeeded();
    await steps().last().locator('.figure-drawing > svg').waitFor();
    expect(await drawn()).toBeLessThan(8);
  });

  it('scrolls below the navigation, which stays readable', async () => {
    await open(HATHA);
    await steps().first().waitFor();
    const covered = await page.evaluate(() => {
      const library = document.querySelector('nav a')?.getBoundingClientRect() ?? new DOMRect();
      const found: string[] = [];
      for (let top = 0; top < 1500; top += 25) {
        window.scrollTo(0, top);
        const seen = document.elementFromPoint(library.x + library.width / 2, library.y + library.height / 2);
        if (seen?.closest('nav') === null) found.push(`${top}: ${seen.className}`);
      }
      return found;
    });
    expect(covered).toEqual([]);
  });

  it('has no command that leads nowhere, and all are large enough for a finger', async () => {
    await open(HATHA);
    await button('Make my own').waitFor();
    const main = page.getByRole('main');
    expect(await main.getByRole('button').locator('.button-label[data-shown="true"]').allTextContents()).toEqual(['Make my own', 'Print', 'Share']);
    expect(await main.getByRole('checkbox').count()).toBe(1);
    const heights = await main.locator('button, label').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
});

describe('a bundled sheet on a laptop', () => {
  beforeEach(() => page.setViewportSize(LAPTOP));

  it('is its pages, with every step in words, and all letters can be read', async () => {
    await open(HATHA);
    const pages = page.getByRole('region', { name: 'Pages' });
    await pages.getByRole('region', { name: 'Page 3 of 3' }).waitFor();
    expect(await pages.getByRole('heading').allTextContents()).toEqual(['Arriving', 'Warming the spine, 5 rounds', 'From the knees to the feet', 'Standing', 'Floor']);
    expect(await pages.locator('.visually-hidden p').count()).toBe(25);
    expect(await pages.getByText('Step 7, Low Lunge, view from the left, left side, 5 breaths, inhale.').count()).toBe(1);
    expect(await page.locator('.step').count()).toBe(0);
    // Letters are measured where they are painted: the size of their element, times the scale it is shown in.
    const smallest = await page.locator('.paper-picture text').evaluateAll((all) => Math.min(...all.map((one) =>
      Number.parseFloat(getComputedStyle(one).fontSize) * ((one as SVGTextElement).getScreenCTM()?.a ?? 0))));
    expect(smallest).toBeGreaterThan(15.9);
  });

  it('has whole lines in the window, with the rounds at their end and the same room at both sides, and scrolls with the keys', async () => {
    await open(HATHA);
    await page.locator('.paper-picture text').first().waitFor();
    const desk = await page.locator('.desk').boundingBox();
    if (desk === null) throw new Error('no desk');
    const letters = await page.locator('.paper').first().locator('.paper-picture text').evaluateAll((all) =>
      all.map((one) => ({ text: one.textContent, box: one.getBoundingClientRect() })).map(({ text, box: { left, right } }) => ({ text, left, right })));
    expect(letters.map(({ text }) => text)).toContain('×\u00a05');
    const [left, right] = [Math.min(...letters.map((one) => one.left)) - desk.x, desk.x + desk.width - Math.max(...letters.map((one) => one.right))];
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeGreaterThanOrEqual(0);
    expect(Math.abs(left - right)).toBeLessThan(3);
    expect(left).toBeLessThanOrEqual(16);
    await page.locator('.desk').focus();
    await page.keyboard.press('PageDown');
    await page.waitForFunction(() => (document.querySelector('.desk')?.scrollTop ?? 0) > 100);
    expect(await heading('Hatha Beginner Flow').isVisible()).toBe(true);
  });

  it('becomes the list when the window gets narrow, and the pages again', async () => {
    await open(HATHA);
    await page.locator('.paper').first().waitFor();
    await page.setViewportSize(PHONE);
    await page.locator('.step').first().waitFor();
    expect(await page.locator('.paper').count()).toBe(0);
    await page.setViewportSize(LAPTOP);
    await page.locator('.paper').first().waitFor();
  });

  it('says when it has more pages than it should', async () => {
    const tree = await add(poseText('tree', 'Tree'));
    await add(mixedSheetText({ pin: await libraryHash('tadasana'), base: tree.hash })
      .replace('sections:', 'print: { columns: { pages: 1 } }\nsections:')
      .replace('      - pose: palm\n', '      - pose: palm\n'.repeat(120)));
    await open('#/sheet/mixed');
    await said('This sheet should have 1 page at most, and it needs');
  });
});

describe('a figure opens its asana', () => {
  const place = (): Promise<number> => page.evaluate(() => window.scrollY);
  const focused = (): Promise<string | null> => page.evaluate(() => document.activeElement?.getAttribute('href') ?? null);

  it('on a phone, and Back finds the step again, also when the asana comes twice', async () => {
    await open('#/sheet/surya-namaskara-b');
    const address = '#/asana/adho-mukha-svanasana';
    const figures = page.locator(`a[href="${address}"]`);
    await figures.first().waitFor();
    expect(await figures.count()).toBeGreaterThan(1);
    await figures.last().scrollIntoViewIfNeeded();
    const top = await place();
    await figures.last().click();
    await page.locator('.asana-stage').waitFor();
    expect(new URL(page.url()).hash).toBe(address);
    await page.goBack();
    await expect.poll(place).toBe(top);
    await expect.poll(focused).toBe(address);
    expect(await figures.last().evaluate((figure) => figure === document.activeElement)).toBe(true);
  });

  it('on the pages of a laptop, by mouse and by keyboard, and Back finds it there too', async () => {
    await page.setViewportSize(LAPTOP);
    await open(HATHA);
    const links = page.locator('.paper-links a');
    await links.first().waitFor();
    expect(await links.count()).toBe(25);
    await page.locator('.desk').focus();
    await page.keyboard.press('Tab');
    expect(await page.locator(':focus').getAttribute('aria-label')).toBe('Open Easy Pose');
    const last = links.last();
    const address = await last.getAttribute('href');
    await last.scrollIntoViewIfNeeded();
    await last.click();
    await page.locator('.asana-stage').waitFor();
    expect(new URL(page.url()).hash).toBe(address);
    await page.goBack();
    await expect.poll(focused).toBe(address);
    const [spot, desk] = [await page.locator(':focus').boundingBox(), await page.locator('.desk').boundingBox()];
    if (spot === null || desk === null) throw new Error('nothing has the focus');
    expect(spot.y).toBeLessThan(desk.y + desk.height);
    expect(spot.y + spot.height).toBeGreaterThan(desk.y);
    await page.keyboard.press('Enter');
    await page.locator('.asana-stage').waitFor();
  });

  it('and it is the one that is drawn there, also in the moment in which another tab changes the order', async () => {
    const poses = await Promise.all(['tadasana', 'vrksasana'].map(async (id) => `{ id: ${id}, hash: ${await libraryHash(id)} }`));
    const inOrder = (...ids: readonly string[]): string =>
      `asanakit: 4\nkind: sheet\nid: two\nname: Two\nsections: [{ name: A, steps: [${ids.map((id) => `{ pose: ${id} }`).join(', ')}] }]\nposes: [${poses.join(', ')}]\n`;
    const [was] = await store.change([{ do: 'add', ...mine(inOrder('tadasana', 'vrksasana')) }]);
    await page.setViewportSize(LAPTOP);
    await open('#/sheet/two');
    await page.locator('.paper-links a').first().waitFor();
    // What the page has after each of its changes: which asana is drawn first, and which one that figure opens.
    await page.evaluate(() => {
      const seen: string[] = [];
      const look = (): void => {
        const words = document.querySelector('.paper .visually-hidden p')?.textContent ?? '';
        const [, drawn = ''] = /Step 1, ([^,.]+)/.exec(words) ?? [];
        seen.push(`${drawn}: ${document.querySelector('.paper-links a')?.getAttribute('aria-label')}`);
      };
      look();
      new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      Object.assign(window, { seen });
    });
    await store.change([{ do: 'replace', was, ...mine(inOrder('vrksasana', 'tadasana')) }]);
    await expect.poll(() => page.locator('.paper .visually-hidden p').first().textContent()).toContain('Tree Pose');
    const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
    expect([...new Set(seen)]).toEqual(['Mountain Pose: Open Mountain Pose', 'Tree Pose: Open Tree Pose']);
  });

  it('but not one that only the sheet has', async () => {
    await addMixed(await libraryHash('tadasana'));
    await open('#/sheet/mixed');
    await steps().first().waitFor();
    expect(await steps().getByRole('link').evaluateAll((all) => all.map((one) => one.getAttribute('href')))).toEqual(['#/asana/tadasana']);
  });
});

describe('Make my own', () => {
  it('stores a copy with all steps that names its original, and opens it in the builder', async () => {
    await open(HATHA);
    await button('Make my own').click();
    await said('This sheet is yours now, and you find it in My work. The original stays as it is.');
    const { objects: [copy], objects } = await store.list();
    expect(objects).toHaveLength(1);
    expect(copy).toMatchObject({ kind: 'sheet', name: 'Hatha Beginner Flow', origin: 'made-here' });
    expect(copy?.text).toMatch(/derivedFrom:\n\s+- id: hatha-beginner\n\s+name: Hatha Beginner Flow\n/);
    expect(new URL(page.url()).hash).toBe(`#/sheet/${copy?.id ?? ''}/edit`);
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('H1');
    await open(`#/sheet/${copy?.id ?? ''}`);
    await link('From Hatha Beginner Flow').waitFor();
    expect(await steps().count()).toBe(18);
    expect(await button('Make my own').count()).toBe(0);
    await button('Edit').waitFor();
    expect(await page.locator('nav a[aria-current]').textContent()).toBe('My work');
    await link('From Hatha Beginner Flow').click();
    await page.waitForURL(new RegExp(`#/sheet/${copy?.id ?? ''}/origin$`));
    await page.goBack();
    await link('From Hatha Beginner Flow').waitFor();
  });

  it('of a received sheet leaves that as it came, and keeps the bases of its variations', async () => {
    const received = await addMixed(await libraryHash('tadasana'), 'received');
    await open('#/sheet/mixed');
    await page.getByText('Shared with you').waitFor();
    await button('Make my own').click();
    await said('This sheet is yours now');
    const copy = (await store.list()).objects.find(({ kind, id }) => kind === 'sheet' && id !== 'mixed');
    expect(copy).toMatchObject({ origin: 'made-here', bases: received.bases });
    expect(await store.read('sheet', 'mixed')).toEqual(received);
    await open(`#/sheet/${copy?.id ?? ''}`);
    await steps().first().waitFor();
    expect(await steps().count()).toBe(3);
    expect(await page.locator('.no-figure').count()).toBe(0);
  });

  it('makes one copy, however often somebody taps', async () => {
    await open(HATHA);
    const command = button('Make my own');
    await command.dblclick();
    await said('This sheet is yours now');
    expect((await store.list()).objects).toHaveLength(1);
  });

  it('says why when nothing can be stored, and the sheet can be read all the same', async () => {
    // A newer Studio has been here, so this one cannot open what is stored.
    await other.evaluate(() => new Promise<void>((resolve, reject) => {
      const opening = indexedDB.open('asanakit-studio', 1000);
      opening.onsuccess = () => { opening.result.close(); resolve(); };
      opening.onerror = () => reject(new Error(String(opening.error)));
    }));
    await open(HATHA);
    await heading('Hatha Beginner Flow').waitFor();
    expect(await steps().count()).toBe(18);
    await button('Make my own').click();
    await page.locator('.message-error', { hasText: 'nothing was changed' }).waitFor();
    expect(await heading('Hatha Beginner Flow').isVisible()).toBe(true);
    expect(await button('Make my own').isEnabled()).toBe(true);
  });
});

describe('the address of a sheet', () => {
  it('opens it again after a reload, and Back and Forward go between two of them', async () => {
    await addMixed(await libraryHash('tadasana'));
    await open('#/sheet/mixed');
    await heading('Mixed').waitFor();
    await page.reload();
    await heading('Mixed').waitFor();
    await page.evaluate((address) => { location.hash = address; }, HATHA);
    await heading('Hatha Beginner Flow').waitFor();
    await page.goBack();
    await heading('Mixed').waitFor();
    await titleIs(page, 'Mixed');
    await page.goForward();
    await heading('Hatha Beginner Flow').waitFor();
    await titleIs(page, 'Hatha Beginner Flow');
  });

  it('without https says why nothing can be opened', async () => {
    await page.goto(`${insecureStudio()}/${HATHA}`);
    await said('Studio can keep your work only on a page whose address begins with https.');
    await button('Retry').waitFor();
  });

  it('that no sheet has says so, and leads on', async () => {
    await open('#/sheet/monday');
    await page.getByText('This sheet is not on this device.').waitFor();
    expect(await page.getByRole('main').getByRole('link').allTextContents()).toEqual(['Open the Library', 'Import a file or a link', 'Look in Recently deleted']);
    expect(await link('Look in Recently deleted').getAttribute('href')).toBe('#/my-work/deleted');
  });
});

describe('an own sheet', () => {
  it('shows what another tab does to it', async () => {
    const mixed = await addMixed(await libraryHash('tadasana'));
    await open('#/sheet/mixed');
    await heading('Mixed').waitFor();
    const text = mixed.text.replace('name: Mixed\n', 'name: Tuesday\n');
    const [changed] = await store.change([{ do: 'replace', was: mixed, ...mine(text), bases: mixed.bases ?? [] }]);
    await heading('Tuesday').waitFor();
    await store.change([{ do: 'remove', was: changed }]);
    await page.getByText('This sheet is not on this device.').waitFor();
  });

  it('without steps says so, on a laptop too', async () => {
    await add('asanakit: 4\nkind: sheet\nid: new\nname: New sheet\nsections: [{ name: Practice, steps: [] }]\n');
    await open('#/sheet/new');
    await page.getByText('This sheet has no steps yet.').waitFor();
    await page.setViewportSize(LAPTOP);
    await button('Back').waitFor();
    await page.getByText('This sheet has no steps yet.').waitFor();
  });

  it('without steps offers to add asanas, and one that was received does not', async () => {
    const text = 'asanakit: 4\nkind: sheet\nid: new\nname: New sheet\n';
    await add(text);
    await add(text.replace('id: new', 'id: friday'), 'received');
    await open('#/sheet/new');
    await button('Add asanas').click();
    await page.getByRole('dialog', { name: 'Add asanas' }).waitFor();
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    await button('Add asanas').waitFor();
    expect(new URL(page.url()).hash).toBe('#/sheet/new/edit');
    await page.goBack();
    await page.getByText('This sheet has no steps yet.').waitFor();
    await open('#/sheet/friday');
    await button('Make my own').waitFor();
    expect(await button('Add asanas').count()).toBe(0);
  });

  it('with a drawing that nobody here has keeps the step with its name and the reason, and has no pages', async () => {
    await addMixed(NOBODY_HAS);
    await open('#/sheet/mixed');
    await page.locator('.no-figure').waitFor();
    expect(await steps().locator('.step-name').allTextContents()).toEqual(['1Mountain Pose', '2Palm', '3Low tree']);
    expect(await steps().first().textContent()).toContain('Step 1, Mountain Pose.The Library has another drawing of this asana');
    await page.setViewportSize(LAPTOP);
    await said('1 step of this sheet has no figure on this device, so its pages cannot be shown.');
    expect(await steps().count()).toBe(3);
  });

  it('that is damaged is named with the reason, and is not replaced by one of the library', async () => {
    const mixed = await addMixed(await libraryHash('tadasana'));
    await askDatabase(other, 'put', { ...mixed, id: 'hatha-beginner', name: 'My Hatha' });
    await open(HATHA);
    await said("Studio cannot read the sheet 'My Hatha'. It stays on this device as it is.");
    expect(await link('Open My work').getAttribute('href')).toBe('#/my-work');
    expect(await button('Make my own').count()).toBe(0);
  });
});

interface WatchedWindow {
  readonly locks: readonly WakeLockSentinel[];
}

/** Every lock the browser has given to the page. The browser itself gives them; this only writes them down. */
const watchLocks = async (): Promise<void> => {
  // A headless browser refuses unless it is told otherwise. One with a window does not ask.
  await context.grantPermissions(['screen-wake-lock']);
  await page.addInitScript(() => {
    const locks: WakeLockSentinel[] = [];
    Object.assign(window, { locks });
    const { wakeLock } = navigator;
    const request = wakeLock.request.bind(wakeLock);
    wakeLock.request = async (type) => {
      const lock = await request(type);
      locks.push(lock);
      return lock;
    };
  });
};

/** Waits until the page got so many locks, and gave back those that are true. */
const locksAre = (released: readonly boolean[]): Promise<unknown> => page.waitForFunction((wanted) => {
  const { locks } = window as unknown as WatchedWindow;
  return JSON.stringify(locks.map((lock) => lock.released)) === JSON.stringify(wanted);
}, released);

describe('Keep screen on', () => {
  const box = (): Locator => page.getByRole('checkbox', { name: 'Keep screen on' });

  it('is taken by a tap, given back by the next one and by leaving the sheet', async () => {
    await watchLocks();
    await open(HATHA);
    await box().waitFor();
    await locksAre([]);
    await box().check();
    await locksAre([false]);
    await box().uncheck();
    await locksAre([true]);
    await box().focus();
    await page.keyboard.press('Space');
    await locksAre([true, false]);
    await link('My work').click();
    await locksAre([true, true]);
  });

  it('is taken again when the page is seen again', async () => {
    await watchLocks();
    await open(HATHA);
    await box().check();
    await locksAre([false]);
    const given = await page.evaluate(async () => {
      // No page of a headless browser is ever hidden, so the test does what the browser does then: it takes the lock away and says so.
      let state = 'hidden';
      Object.defineProperty(document, 'visibilityState', { get: () => state });
      const { locks } = window as unknown as WatchedWindow;
      await locks[0]?.release();
      document.dispatchEvent(new Event('visibilitychange'));
      await new Promise((resolve) => setTimeout(resolve, 100));
      const whileHidden = locks.length;
      state = 'visible';
      document.dispatchEvent(new Event('visibilitychange'));
      return whileHidden;
    });
    expect(given).toBe(1);
    await locksAre([true, false]);
    expect(await box().isChecked()).toBe(true);
  });

  it('says when the browser refuses it, and is not checked then', async () => {
    const devTools = await context.newCDPSession(page);
    await devTools.send('Browser.setPermission', { permission: { name: 'screen-wake-lock' }, setting: 'denied', origin: secureStudio() });
    await open(HATHA);
    await box().click();
    await said('The screen may turn off by itself: the browser does not keep it on. It says:');
    expect(await box().isChecked()).toBe(false);
  });

  it('is not there where the browser cannot do it', async () => {
    await page.addInitScript(() => { Reflect.deleteProperty(Navigator.prototype, 'wakeLock'); });
    await open(HATHA);
    await button('Make my own').waitFor();
    expect(await box().count()).toBe(0);
  });
});

it('everything can be reached with the keyboard, in the order in which it is read', async () => {
  await page.setViewportSize(LAPTOP);
  await addMixed(await libraryHash('tadasana'), 'received');
  await open('#/sheet/mixed');
  await page.locator('.paper').first().waitFor();
  for (const name of ['Library', 'My work', 'Back', 'Make my own', 'Print', 'Keep screen on', 'Share', 'Pages']) {
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    expect(await focused.and(page.getByRole('link', { name }).or(button(name)).or(page.getByRole('checkbox', { name })).or(page.getByRole('region', { name, exact: true }))).count(), name).toBe(1);
  }
});
