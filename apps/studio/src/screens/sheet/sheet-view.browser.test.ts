import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { copyOn } from '../../../tests/browser/first-change.js';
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

const copyOf = (address: string): Promise<StoredObject> => copyOn({ page, store }, address);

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
  it('is a list to read: sections, large figures, names, sides, breaths and cues', async () => {
    await open(HATHA);
    await heading('Hatha Beginner Flow').waitFor();
    await titleIs(page, 'Hatha Beginner Flow');
    expect(await page.getByRole('heading', { level: 2 }).allTextContents()).toEqual(['Arriving', 'Warming the spine', 'From the knees to the feet', 'Standing', 'Floor']);
    expect(await steps().count()).toBe(18);
    const lunge = page.getByRole('img', { name: 'Steps 6 and 7, Low Lunge, view from the right, right then left, 5 breaths each, inhale.', exact: true });
    await lunge.scrollIntoViewIfNeeded();
    await lunge.locator('svg').first().waitFor();
    const step = steps().filter({ has: lunge });
    expect(await step.locator('.step-name').textContent()).toBe('Low Lunge');
    expect(await step.locator('.step-practice').textContent()).toBe('Right then left, 5 breaths each, inhale');
    expect(await step.locator('[lang="sa-Latn"]').textContent()).toBe('Añjaneyāsana');
    expect(await step.locator('.side-key').count()).toBe(0);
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

  it('has no command that leads nowhere, and all are large enough for a finger', async () => {
    await open(HATHA);
    await button('Edit').waitFor();
    const main = page.getByRole('main');
    expect(await main.getByRole('button').locator('.button-label[data-shown="true"]').allTextContents()).toEqual(['Edit', 'Print', 'Share', 'Arriving', 'Warming the spine', 'From the knees to the feet', 'Standing', 'Floor']);
    expect(await main.getByRole('checkbox').count()).toBe(1);
    const heights = await main.locator('button, label').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
});

/** Where the pen has drawn, and not where there is room for it. */
const inkOf = (step: Locator): Promise<{ readonly top: number; readonly bottom: number }> => step.locator('.figure-drawing > svg').evaluate((svg) => {
  const boxes = [...svg.querySelectorAll('path, ellipse, circle')].map((one) => one.getBoundingClientRect()).filter(({ height }) => height > 0);
  return { top: Math.min(...boxes.map(({ top }) => top)), bottom: Math.max(...boxes.map(({ bottom }) => bottom)) };
});

const stepOf = (name: string): Locator => steps().filter({ has: page.getByRole('link', { name, exact: true }) }).first();

const drawnStep = async (name: string): Promise<Locator> => {
  const step = stepOf(name);
  await step.scrollIntoViewIfNeeded();
  await step.locator('.figure-drawing > svg').waitFor();
  return step;
};

describe('the ground of a sheet', () => {
  it.each(['Mountain Pose', 'Downward-Facing Dog', "Child's Pose"])('is touched by %s', async (name) => {
    await open(HATHA);
    const step = await drawnStep(name);
    const line = await step.locator('.ground').evaluate((ground) => { const { top, height } = ground.getBoundingClientRect(); return top + height / 2; });
    expect(Math.abs((await inkOf(step)).bottom - line)).toBeLessThan(5);
  });

  it('is not below a figure that is seen from above, which lies on its mat', async () => {
    await open(HATHA);
    const step = await drawnStep('Corpse Pose');
    expect(await step.locator('.ground').count()).toBe(0);
    expect(await step.locator('[data-prop="mat"]').count()).toBe(1);
  });

  it('goes from edge to edge, and a body that lies has less room above it than one that stands', async () => {
    await open(HATHA);
    const [low, high] = [await drawnStep("Child's Pose"), await drawnStep('Mountain Pose')];
    expect(await low.locator('.ground').evaluate((ground) => ground.getBoundingClientRect().width)).toBeGreaterThanOrEqual(PHONE.width);
    const room = (step: Locator): Promise<number> => step.locator('.card-figure').evaluate(({ clientHeight }) => clientHeight);
    expect(await room(low)).toBeLessThan(await room(high) * 0.7);
  });
});

describe('the sections of a sheet', () => {
  it('can be gone to from above, and a sheet with one has no list of them', async () => {
    await open(HATHA);
    const sections = page.getByRole('navigation', { name: 'Sections' });
    await sections.getByRole('button', { name: 'Floor', exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe('Floor');
    expect(await page.getByRole('heading', { level: 2, name: 'Floor' }).evaluate((title) => title.getBoundingClientRect().top)).toBeLessThan(PHONE.height / 2);
    await open('#/sheet/surya-namaskara-a');
    await heading('Surya Namaskara A').waitFor();
    expect(await sections.count()).toBe(0);
  });
});

describe('a bundled sheet on a laptop', () => {
  beforeEach(() => page.setViewportSize(LAPTOP));

  it('is the same list with two steps in a line, and they stand on one ground', async () => {
    await open(HATHA);
    await heading('Hatha Beginner Flow').waitFor();
    expect(await steps().count()).toBe(18);
    const line = page.locator('.steps').nth(1).getByRole('listitem');
    const [left, right] = [line.nth(0), line.nth(1)];
    await left.scrollIntoViewIfNeeded();
    await Promise.all([left, right].map((step) => step.locator('.figure-drawing > svg').waitFor()));
    expect(Math.abs((await inkOf(left)).bottom - (await inkOf(right)).bottom)).toBeLessThan(5);
    const grounds = await Promise.all([left, right].map((step) => step.locator('.ground').evaluate((ground) => {
      const { left: from, right: to, top } = ground.getBoundingClientRect();
      return { from: Math.round(from), to: Math.round(to), top };
    })));
    expect(grounds).toMatchObject([{ from: 0, to: LAPTOP.width / 2 }, { from: LAPTOP.width / 2, to: LAPTOP.width }]);
    expect(grounds[0]?.top).toBe(grounds[1]?.top);
    const tops = await Promise.all([left, right].map((step) => step.locator('.step-name').evaluate((name) => name.getBoundingClientRect().top)));
    expect(tops[0]).toBe(tops[1]);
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

  it('by a tap on the figure itself, and by keyboard on a laptop', async () => {
    await page.setViewportSize(LAPTOP);
    await open(HATHA);
    const tree = await drawnStep('Tree Pose');
    const spot = await tree.locator('.figure-drawing > svg').boundingBox();
    if (spot === null) throw new Error('no figure');
    await page.mouse.click(spot.x + spot.width / 2, spot.y + spot.height * 0.7);
    await page.locator('.asana-stage').waitFor();
    expect(new URL(page.url()).hash).toBe('#/asana/vrksasana');
    await page.goBack();
    await expect.poll(focused).toBe('#/asana/vrksasana');
    await expect.poll(async () => (await tree.boundingBox())?.y).toBeLessThan(LAPTOP.height);
    await page.keyboard.press('Enter');
    await page.locator('.asana-stage').waitFor();
  });

  it('but not one that only the sheet has', async () => {
    await addMixed(await libraryHash('tadasana'));
    await open('#/sheet/mixed');
    await steps().first().waitFor();
    expect(await steps().getByRole('link').evaluateAll((all) => all.map((one) => one.getAttribute('href')))).toEqual(['#/asana/tadasana']);
  });
});

describe('Edit', () => {
  it('opens the builder and stores nothing, and the first change makes a copy with all steps that names its original', async () => {
    const copy = await copyOf(HATHA);
    expect(copy).toMatchObject({ kind: 'sheet', name: 'Your copy of Hatha Beginner Flow', origin: 'made-here' });
    expect(copy.text).toMatch(/derivedFrom:\n\s+- id: hatha-beginner\n\s+name: Hatha Beginner Flow\n/);
    await open(`#/sheet/${copy.id}`);
    await link('View original').waitFor();
    expect(await steps().count()).toBe(18);
    await button('Edit').waitFor();
    await link('View original').click();
    await page.waitForURL(new RegExp(`#/sheet/${copy.id}/origin$`));
    await page.goBack();
    await link('View original').waitFor();
  });

  it('of a series that has a copy asks whether that one is meant', async () => {
    const copy = await copyOf(HATHA);
    const asked = page.getByText(`You have a copy of this series already, '${copy.name}'.`);
    await open(HATHA);
    await button('Edit').click();
    await asked.waitFor();
    await button('Close message').click();
    await asked.waitFor({ state: 'detached' });
    await button('Edit').click();
    await button('Open your copy').click();
    await page.waitForURL(new RegExp(`#/sheet/${copy.id}/edit$`));
    await page.goBack();
    await button('Edit').click();
    await button('Make another copy').click();
    await page.waitForURL(/#\/sheet\/hatha-beginner\/edit$/);
    expect((await store.list()).objects).toHaveLength(1);
  });

  it('asks in view, also on a small phone', async () => {
    await page.setViewportSize({ width: 320, height: 640 });
    await copyOf(HATHA);
    await open(HATHA);
    await button('Edit').click();
    await button('Make another copy').waitFor();
    await expect.poll(async () => {
      const box = await page.locator('.page-head .message').boundingBox();
      return box !== null && box.y >= 0 && box.y + box.height <= 640;
    }).toBe(true);
  });

  it('of a received sheet leaves that as it came, and keeps the bases of its variations', async () => {
    const received = await addMixed(await libraryHash('tadasana'), 'received');
    await open('#/sheet/mixed');
    await page.locator('.page-head').getByText('Shared with you').waitFor();
    const copy = await copyOf('#/sheet/mixed');
    expect(copy).toMatchObject({ origin: 'made-here', bases: received.bases });
    expect(await store.read('sheet', 'mixed')).toEqual(received);
    await open(`#/sheet/${copy.id}`);
    await steps().first().waitFor();
    expect(await steps().count()).toBe(3);
    expect(await page.locator('.no-figure').count()).toBe(0);
  });

  it('says why when nothing can be stored, and the sheet can be read all the same', async () => {
    // A newer Studio has been here, so this one cannot open what is stored.
    await other.evaluate(() => new Promise<void>((resolve, reject) => {
      const opening = indexedDB.open('asanakit-studio', 1_000_000);
      opening.onsuccess = () => { opening.result.close(); resolve(); };
      opening.onerror = () => reject(new Error(String(opening.error)));
    }));
    await open(HATHA);
    await heading('Hatha Beginner Flow').waitFor();
    expect(await steps().count()).toBe(18);
    await button('Edit').click();
    await page.locator('.message-error', { hasText: 'nothing was changed' }).waitFor();
    await button('Back').click();
    await heading('Hatha Beginner Flow').waitFor();
    expect(await steps().count()).toBe(18);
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
    expect(await page.getByRole('main').getByRole('link').allTextContents()).toEqual(['Open Asanas', 'Import a file or a link', 'Look in Recently deleted']);
    expect(await link('Look in Recently deleted').getAttribute('href')).toBe('#/home/deleted');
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
    await button('Edit').waitFor();
    expect(await button('Add asanas').count()).toBe(0);
  });

  it('with a drawing that nobody here has keeps the step with its name and the reason, and has no pages', async () => {
    await addMixed(NOBODY_HAS);
    await open('#/sheet/mixed');
    await page.locator('.no-figure').waitFor();
    expect(await steps().locator('.step-name').allTextContents()).toEqual(['Mountain Pose', 'Palm', 'Low tree']);
    expect(await steps().first().textContent()).toContain('Step 1, Mountain Pose.The Library has another drawing of this asana');
    expect(await button('Print').count()).toBe(0);
  });

  it('that is damaged is named with the reason, and is not replaced by one of the library', async () => {
    const mixed = await addMixed(await libraryHash('tadasana'));
    await askDatabase(other, 'put', { ...mixed, id: 'hatha-beginner', name: 'My Hatha' });
    await open(HATHA);
    await said("Studio cannot read the sheet 'My Hatha'. It stays on this device as it is.");
    expect(await link('Go to Home').getAttribute('href')).toBe('#/home');
    expect(await button('Edit').count()).toBe(0);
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
    await link('asanakit').click();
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
    await button('Edit').waitFor();
    expect(await box().count()).toBe(0);
  });
});

it('everything can be reached with the keyboard, in the order in which it is read', async () => {
  await page.setViewportSize(LAPTOP);
  await addMixed(await libraryHash('tadasana'), 'received');
  await open('#/sheet/mixed');
  await steps().first().waitFor();
  for (const name of ['asanakit', 'Home', 'Asanas', 'Settings', 'Back', 'Edit', 'Print', 'Share', 'Keep screen on', 'Mountain Pose']) {
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    expect(await focused.and(page.getByRole('link', { name }).or(button(name)).or(page.getByRole('checkbox', { name }))).count(), name).toBe(1);
  }
});
