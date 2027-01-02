import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { copyOn } from '../../../tests/browser/first-change.js';
import { openSessionIn, rename, tell } from '../../../tests/browser/session-tab.js';
import { askDatabase, openTab } from '../../../tests/browser/store-tab.js';
import { insecureStudio, secureStudio } from '../../../tests/browser/studio.js';
import { titleIs } from '../../../tests/browser/window-title.js';
import { bundledText, libraryHash, poseOf, poseText, variationText } from '../../../tests/store-documents.js';
import { completePose } from '../../engine/work.js';
import type { ObjectStore } from '../../store/objects.js';
import type { Origin, StoredObject } from '../../store/record.js';
import { muscleWords } from './words.js';

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };
const WARRIOR = '#/asana/virabhadrasana-b';
const ANGLES = ['Front', 'Back', 'Left', 'Right', '3/4', 'Top'];

let browser: Browser;
let context: BrowserContext;
/** A second tab with the store, which makes changes of its own. */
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

const heading = (name: string): Promise<void> => page.getByRole('heading', { level: 1, name, exact: true }).waitFor();

const link = (name: string): Locator => page.getByRole('link', { name, exact: true });

const said = (words: string): Promise<void> => page.locator('.message', { hasText: words }).waitFor();

/** Asks the page, because `page.url()` hears of a way back a moment later. */
const addressIs = (hash: string): Promise<void> => expect.poll(() => page.evaluate(() => location.hash)).toBe(hash);


const add = async (text: string, origin: Origin = 'made-here'): Promise<StoredObject> => (await store.change([{ do: 'add', text, origin }]))[0];

const addVariation = async (id: string, name: string, base: string, origin?: Origin): Promise<StoredObject> =>
  add(variationText(id, name, { base, hash: await libraryHash(base) }), origin);

const angles = (): Locator => page.getByRole('radiogroup', { name: 'Seen from' });

const chosen = (): Promise<string | null> => angles().locator('label:has(:checked)').textContent();

/** How far the angles reach out of the place where they are seen. */
const hiddenAngles = (): Promise<number> => angles().evaluate((row) => row.scrollWidth - row.clientWidth);

const stage = (): Locator => page.locator('.figure-stage');

const drawn = (): Promise<void> => stage().locator('.figure-drawing > svg').waitFor();

const picture = (): Promise<string> => stage().locator('.figure-drawing').innerHTML();

const boxOf = async (place: string): Promise<{ readonly x: number; readonly y: number; readonly width: number; readonly height: number }> =>
  await page.locator(place).boundingBox() ?? expect.fail(`no ${place}`);

const variation = (): Locator => page.locator('.picture-row .picture');

const variationNames = (): Promise<string[]> => variation().locator('.figure + span').allTextContents();

describe('an asana of the library', () => {
  it('has its names, facts and cues, and its name is the title of the window', async () => {
    await page.setViewportSize(LAPTOP);
    await open(WARRIOR);
    await heading('Warrior II');
    await titleIs(page, 'Warrior II');
    expect(await page.locator('.asana-head [lang="sa-Latn"]').textContent()).toBe('Vīrabhadrāsana B');
    expect(await page.locator('.asana-say .asana-cue').textContent()).toBe('Bend the front knee until the shin is vertical');
    expect(await page.locator('.asana-reading p').allTextContents()).toEqual(['Extend evenly through both fingertips, shoulders down', 'Standing, level 3. Exhale. Gaze to the hand.']);
    await expect.poll(() => page.locator('nav a[aria-current]').allTextContents()).toEqual(['Asanas']);
  });

  it('shows another picture for each angle, and says from where it is seen', async () => {
    await open(WARRIOR);
    await drawn();
    expect(await angles().locator('label').allTextContents()).toEqual(ANGLES);
    expect(await chosen()).toBe('Front');
    const seen = new Map<string, string | null>();
    for (const name of ANGLES) {
      await angles().getByText(name, { exact: true }).click();
      expect(await chosen()).toBe(name);
      seen.set(await picture(), await stage().getAttribute('aria-label'));
    }
    expect([...seen.values()]).toEqual([
      'Front view, right side.', 'Back view, right side.', 'View from the left, right side.', 'View from the right, right side.',
      'View from the front right, right side.', 'View from above, right side.',
    ]);
  });

  it('is turned with the keys too', async () => {
    await open(WARRIOR);
    await drawn();
    const front = await picture();
    await angles().getByRole('radio', { name: 'Front' }).focus();
    await page.keyboard.press('ArrowRight');
    expect(await chosen()).toBe('Back');
    expect(await picture()).not.toBe(front);
    await page.keyboard.press('Home');
    expect(await picture()).toBe(front);
  });

  it('has no command that leads nowhere, room for every finger, and fits the phone', async () => {
    await open(WARRIOR);
    await heading('Warrior II');
    const main = page.getByRole('main');
    await page.getByRole('button', { name: 'Save', exact: true }).waitFor();
    expect(await main.getByRole('button').evaluateAll((all) => all.map((one) => one.textContent))).toEqual(['Muscles', 'Back view', '3D', 'Other side', 'Download', 'Edit', 'Save', 'Share']);
    // The one link goes to the variation that the Library has.
    expect(await main.getByRole('link').evaluateAll((all) => all.map((one) => one.getAttribute('href')))).toEqual(['#/asana/viparita-virabhadrasana']);
    const sizes = await main.locator('button, label').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).flatMap(({ width, height }) => [width, height]));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    expect(await hiddenAngles()).toBe(0);
  });

  it('has the figure at the left and the words at the right on a laptop, both without scrolling', async () => {
    await page.setViewportSize(LAPTOP);
    await open(WARRIOR);
    await drawn();
    const [figure, words, dock] = [await boxOf('.asana-stage'), await boxOf('.asana-looks'), await boxOf('.dock')];
    expect(words.x).toBeGreaterThanOrEqual(figure.x + figure.width);
    expect(dock.x).toBeGreaterThanOrEqual(figure.x + figure.width);
    expect(figure.y + figure.height).toBeLessThanOrEqual(LAPTOP.height);
    expect(dock.y + dock.height).toBeLessThanOrEqual(LAPTOP.height);
  });
});

describe('the four ways to look at it', () => {
  const way = (name: string): Locator => page.getByRole('button', { name: new RegExp(`^${name}`) });
  const isOn = (name: string): Promise<string | null> => way(name).getAttribute('aria-pressed');

  it('Muscles shows both kinds from the front and from the back, and its key stands where the cue was', async () => {
    await open(WARRIOR);
    await drawn();
    expect(await page.locator('.muscle-key').count()).toBe(0);
    await way('Muscles').click();
    const { working = '', stretching = '' } = muscleWords(completePose(poseOf(bundledText('virabhadrasana-b'))));
    expect(await page.locator('.muscle-key p').allTextContents()).toEqual([`Working: ${working}`, `Stretching: ${stretching}`]);
    expect(await page.locator('.asana-say .asana-cue').count()).toBe(0);
    for (const turn of [false, true]) {
      if (turn) await way('Back view').click();
      for (const state of ['engaged', 'stretched']) await stage().locator(`[data-muscle-state="${state}"]`).first().waitFor({ state: 'attached' });
    }
    await way('Muscles').click();
    await stage().locator('svg[data-style="stick"]').waitFor();
    expect([await isOn('Muscles'), await isOn('Back view')]).toEqual(['false', 'true']);
  });

  it('Back view and Other side turn the figure, and its words follow. Nothing of it is there after a reload', async () => {
    await open(WARRIOR);
    await drawn();
    const front = await picture();
    await way('Back view').click();
    expect(await stage().getAttribute('aria-label')).toBe('Back view, right side.');
    await way('Other side').click();
    expect(await stage().getAttribute('aria-label')).toBe('Back view, left side.');
    await way('Back view').click();
    expect(await stage().getAttribute('aria-label')).toBe('Front view, left side.');
    expect(await picture()).not.toBe(front);
    await way('Muscles').click();
    await page.reload();
    await drawn();
    expect(await Promise.all(['Muscles', 'Back view', '3D', 'Other side'].map(isOn))).toEqual(['false', 'false', 'false', 'false']);
    expect(await picture()).toBe(front);
    expect(await store.refs()).toEqual([]);
  });

  it('what an asana has not stays in its place, says why, and does nothing', async () => {
    await add(poseText('mine', 'Mine'));
    await open('#/asana/mine');
    await drawn();
    const before = await picture();
    for (const name of ['Muscles', 'Other side']) {
      expect(await way(name).getAttribute('aria-disabled')).toBe('true');
      await way(name).click({ force: true });
      expect(await isOn(name)).toBe('false');
    }
    expect(await picture()).toBe(before);
  });

  it.each([['a low phone', 320, 568], ['one held sideways', 844, 390]])('on %s the figure is 200 high or more, and the dock stays', async (_, width, height) => {
    await page.setViewportSize({ width, height });
    await open(WARRIOR);
    await drawn();
    const [figure, dock] = [await boxOf('.asana-stage'), await boxOf('.dock')];
    expect(figure.height).toBeGreaterThanOrEqual(200);
    expect(Math.round(dock.y + dock.height)).toBe(height);
    const looks = await boxOf('.asana-looks');
    expect(looks.y + looks.height).toBeLessThanOrEqual(dock.y);
    await page.mouse.wheel(0, 300);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    expect(Math.round((await boxOf('.dock')).y)).toBe(Math.round(dock.y));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
});

describe('Drawn as', () => {
  const styles = (): Locator => page.getByRole('radiogroup', { name: 'Drawn as' });
  const isDrawnIn = (style: string): Promise<void> => stage().locator(`svg[data-style="${style}"]`).waitFor();
  const NAMES = ['Hand-drawn', 'Ruled', 'Outline', 'Solid', 'Anatomy'];
  const IDS = ['stick', 'blueprint', 'outline', 'solid', 'anatomy'];

  it.each([['a phone', PHONE], ['a small phone', { width: 320, height: 640 }], ['a laptop', LAPTOP]])('shows this asana in every style, in one line, on %s', async (_, size) => {
    await page.setViewportSize(size);
    await open(WARRIOR);
    // What is not on the screen is not drawn.
    await styles().scrollIntoViewIfNeeded();
    await expect.poll(() => styles().locator('svg').evaluateAll((all) => all.map((svg) => svg.getAttribute('data-style')))).toEqual(IDS);
    for (const name of NAMES) expect(await styles().getByRole('radio', { name, exact: true }).count(), name).toBe(1);
    expect(await styles().getByRole('radio', { name: 'Hand-drawn' }).isChecked()).toBe(true);
    expect(new Set(await styles().locator('label').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top))).size).toBe(1);
    expect(await styles().evaluate((row) => row.scrollWidth - row.clientWidth)).toBe(0);
  });

  it('draws the figure anew, keeps the angle, and the next asana has the style too', async () => {
    await open(WARRIOR);
    await drawn();
    await angles().getByText('Back', { exact: true }).click();
    for (const [i, name] of NAMES.entries()) {
      await styles().getByText(name, { exact: true }).click();
      await isDrawnIn(IDS[i] ?? '');
      expect(await chosen()).toBe('Back');
    }
    await page.reload();
    await isDrawnIn('anatomy');
    await open('#/asana/navasana');
    await heading('Boat Pose');
    await isDrawnIn('anatomy');
  });

});

describe('variations', () => {
  it('stand in a row below the asana they are made from, and lead to each other and back', async () => {
    await addVariation('short', 'Short stance', 'virabhadrasana-b');
    await addVariation('soft', 'Soft arms', 'virabhadrasana-b');
    await addVariation('tall', 'Tall mountain', 'tadasana');
    await open(WARRIOR);
    // A figure is drawn when it comes into view.
    await variation().nth(2).scrollIntoViewIfNeeded();
    await variation().nth(2).locator('.figure-drawing > svg').waitFor();
    expect((await variationNames()).sort()).toEqual(['Reverse Warrior', 'Short stance', 'Soft arms']);
    await variation().filter({ hasText: 'Short stance' }).click();
    await heading('Short stance');
    await titleIs(page, 'Short stance');
    expect(await variationNames()).toEqual(['Warrior II', 'Reverse Warrior', 'Soft arms']);
    expect(await link('View original').getAttribute('href')).toBe('#/asana/short/origin');
    await variation().filter({ hasText: 'Warrior II' }).click();
    await heading('Warrior II');
    await titleIs(page, 'Warrior II');
  });

  it('appear when another tab makes one', async () => {
    await open(WARRIOR);
    await heading('Warrior II');
    expect(await variationNames()).toEqual(['Reverse Warrior']);
    await addVariation('short', 'Short stance', 'virabhadrasana-b');
    await variation().filter({ hasText: 'Short stance' }).waitFor();
  });
});

describe('an asana of the teacher', () => {
  it('that was received says so, and is not called yours among the variations', async () => {
    await addVariation('short', 'Short stance', 'virabhadrasana-b', 'received');
    await open('#/asana/short');
    await heading('Short stance');
    await page.getByText('Shared with you').waitFor();
    await addVariation('soft', 'Soft arms', 'virabhadrasana-b');
    await open(WARRIOR);
    await expect.poll(async () => (await page.locator('.picture-row .owner-words').allTextContents()).sort()).toEqual(['Shared with you', 'Yours']);
  });

  it('that is seen from an angle of its own has a way back to it', async () => {
    await add(`${poseText('mine', 'Mine')}camera: { azimuth: 40, elevation: 15 }\n`);
    await open('#/asana/mine');
    await drawn();
    expect(await chosen()).toBe('As drawn');
    expect(await angles().locator('label').count()).toBe(7);
    expect(await hiddenAngles()).toBe(0);
    const own = await picture();
    await angles().getByText('Top', { exact: true }).click();
    expect(await picture()).not.toBe(own);
    await angles().getByText('As drawn', { exact: true }).click();
    expect(await picture()).toBe(own);
  });

  it('that says nothing about itself has a name and a figure', async () => {
    await add(poseText('mine', 'Mine'));
    await open('#/asana/mine');
    await heading('Mine');
    await drawn();
    expect(await page.locator('.asana-reading').textContent()).toBe('');
  });

  it('names its original, also when that is not here, and leads to its trail', async () => {
    await add(`${poseText('mine', 'Mine')}derivedFrom: [{ id: far, name: Far, hash: 'sha256:${'0'.repeat(64)}' }]\n`);
    await open('#/asana/mine');
    await link('View original').click();
    await page.waitForURL(/#\/asana\/mine\/origin$/);
  });
});

describe('Back', () => {
  const back = (): Promise<void> => page.getByRole('button', { name: 'Back', exact: true }).click();

  it('leads to Asanas when somebody opened the link of an asana, also after a reload and a look at Settings', async () => {
    await page.goto('about:blank');
    await open(WARRIOR);
    await drawn();
    await page.reload();
    await page.locator('.settings-link').click();
    await page.getByRole('heading', { level: 1, name: 'Settings' }).waitFor();
    await back();
    await drawn();
    await back();
    await page.getByRole('heading', { level: 1, name: 'Asanas' }).waitFor();
  });

  it('leads to the page before when there is one', async () => {
    await open('#/home');
    await page.getByRole('heading', { level: 1, name: 'Home' }).waitFor();
    await page.evaluate((to) => { location.hash = to; }, WARRIOR);
    await drawn();
    await back();
    await page.getByRole('heading', { level: 1, name: 'Home' }).waitFor();
  });
});

describe('Edit', () => {
  it('says Continue while a change waits, and the page says Not finished', async () => {
    await open(WARRIOR);
    await command().click();
    await page.getByLabel('Name', { exact: true }).fill('Short stance');
    await page.locator('.editor-head').getByText('Not finished').waitFor();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.locator('.asana-marks').getByText('Not finished').waitFor();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect.poll(() => page.getByLabel('Name', { exact: true }).inputValue()).toBe('Short stance');
  });

  const command = (): Locator => page.getByRole('button', { name: 'Edit', exact: true });

  it('makes a variation with the Save that names its exact original, and its page comes in place of the editor', async () => {
    const copy = await copyOf(WARRIOR);
    expect(copy).toMatchObject({ kind: 'pose', name: 'Warrior II 2', origin: 'made-here' });
    expect(copy.text).toBe(`asanakit: 4\nkind: pose\nid: ${copy.id}\nname: Warrior II 2\nextends:\n  id: virabhadrasana-b\n  hash: ${await libraryHash('virabhadrasana-b')}\n`);
    await addressIs(`#/asana/${copy.id}`);
    await link('View original').waitFor();
    await command().waitFor();
  });

  it('of the same asana twice gives two asanas with one name, and a new name changes no id', async () => {
    const [one, two] = [await copyOf(WARRIOR), await copyOf(WARRIOR)];
    expect(one.name).toBe(two.name);
    expect(one.id).not.toBe(two.id);
    await page.goto('about:blank');
    const session = await openSessionIn(other, 'pose', one);
    await rename(session, 'Short stance');
    expect((await tell(session, 'close')).stored).toMatchObject({ id: one.id, name: 'Short stance' });
    expect((await store.list()).objects.filter(({ kind }) => kind === 'pose').map(({ id, name }) => [id, name]).sort()).toEqual([[one.id, 'Short stance'], [two.id, two.name]].sort());
    await open(`#/asana/${one.id}`);
    await heading('Short stance');
  });

  it('of a received variation leaves that as it came, and brings its base along, which nobody else has', async () => {
    const tree = await add(poseText('tree', 'Tree', 40));
    const received = await add(variationText('low', 'Low tree', { base: 'tree', hash: tree.hash }), 'received');
    await store.change([{ do: 'remove', was: tree }]);
    const copy = await copyOf('#/asana/low');
    expect(copy).toMatchObject({ name: 'Low tree 2', origin: 'made-here', base: received.base });
    expect(copy.text).toContain(`extends:\n  id: tree\n  hash: ${tree.hash}\n`);
    expect(await store.read('pose', 'low')).toEqual(received);
    await drawn();
  });

  it('says why when nothing can be stored', async () => {
    await page.goto(`${insecureStudio()}/${WARRIOR}`);
    await command().click();
    await said('Studio can keep your work only on a page whose address begins with https.');
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await heading('Warrior II');
  });

  it('can be reached at once on a phone, and stands beside the figure on a laptop', async () => {
    await open(WARRIOR);
    await drawn();
    const bar = await command().boundingBox();
    if (bar === null) throw new Error('nothing to see');
    expect(bar.y + bar.height).toBeLessThanOrEqual(PHONE.height);
    expect(bar.y).toBeGreaterThan(PHONE.height / 2);
    await page.setViewportSize(LAPTOP);
    // The button gets a new place on the page when the window grows, and for a moment it has none.
    await vi.waitFor(async () => {
      const [words, wide] = [await page.locator('.asana-looks').boundingBox(), await page.locator('.dock').boundingBox()];
      if (words === null || wide === null) throw new Error('nothing to see');
      expect(Math.abs(wide.x + wide.width / 2 - words.x - words.width / 2)).toBeLessThan(2);
      expect(wide.y).toBeGreaterThanOrEqual(words.y + words.height);
      expect(wide.y + wide.height).toBeLessThanOrEqual(LAPTOP.height);
    }, { timeout: 10_000 });
  });
});

describe('Share and Download', () => {
  const command = (name: string): Locator => page.getByRole('button', { name, exact: true });
  const dialog = (name: string): Locator => page.getByRole('dialog', { name });
  /** A closed dialog has no role any more, but its address goes only when it leaves the page. */
  const isGone = (): Promise<void> => page.locator('dialog').waitFor({ state: 'detached' });

  it.each([['Share', 'share', 'What is included'], ['Download', 'export', 'Save SVG']])('%s has an address, and Close and Back lead to the asana', async (name, path, words) => {
    await open(WARRIOR);
    for (const close of [(): Promise<unknown> => command('Close').click(), (): Promise<unknown> => page.goBack()]) {
      await command(name).click();
      await dialog(name).getByText(words).waitFor();
      await addressIs(`${WARRIOR}/${path}`);
      await titleIs(page, `${name} Warrior II`);
      await close();
      await isGone();
      await addressIs(WARRIOR);
      await titleIs(page, 'Warrior II');
      await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe(name);
    }
  });

  it('opened by the address alone stand over the asana, and Close leads to it', async () => {
    await open(`${WARRIOR}/export`);
    await dialog('Download').waitFor();
    await command('Close').click();
    await page.waitForURL(`**/${WARRIOR}`);
    await drawn();
  });

  it('keep the angle: Download shows the one that is seen, and it is still there afterwards', async () => {
    await open(WARRIOR);
    await drawn();
    await angles().getByText('Top', { exact: true }).click();
    await command('Download').click();
    expect(await dialog('Download').locator('.figure').getAttribute('aria-label')).toBe('View from above, right side.');
    await command('Close').click();
    await isGone();
    expect(await chosen()).toBe('Top');
  });

});

describe('an asana that cannot be shown', () => {
  it('because nobody has it says so and where it may be, also when it is deleted meanwhile', async () => {
    await open('#/asana/monday');
    await page.getByText('This asana is not on this device.').waitFor();
    expect(await page.getByRole('main').getByRole('link').evaluateAll((all) => all.map((one) => [one.textContent, one.getAttribute('href')]))).toEqual([
      ['Open Asanas', '#/asanas'], ['Import a file or a link', '#/import'], ['Look in Recently deleted', '#/home/deleted'],
    ]);
    await titleIs(page, 'Asana');
    const mine = await add(poseText('mine', 'Mine'));
    await open('#/asana/mine');
    await heading('Mine');
    await store.change([{ do: 'remove', was: mine }]);
    await page.getByText('This asana is not on this device.').waitFor();
    await link('Look in Recently deleted').click();
    await page.getByText('Deleted today').waitFor();
  });

  it('because it is damaged says so, and the library does not take its place', async () => {
    const mine = await add(poseText('mine', 'Mine'));
    await askDatabase(other, 'put', { ...mine, id: 'virabhadrasana-b' });
    await open(WARRIOR);
    await said("Studio cannot read the asana 'Mine'. It stays on this device as it is.");
    expect(await stage().count()).toBe(0);
    expect(await link('Go to Home').getAttribute('href')).toBe('#/home');
  });

  it('is only an own one when the store is closed: the library can be read, and the page says what is missing', async () => {
    await page.goto(`${insecureStudio()}/${WARRIOR}`);
    await heading('Warrior II');
    await said('Your own asanas cannot be opened, so the variations you made are not shown.');
    await page.goto(`${insecureStudio()}/#/asana/monday`);
    await said('Studio can keep your work only on a page whose address begins with https.');
  });
});
