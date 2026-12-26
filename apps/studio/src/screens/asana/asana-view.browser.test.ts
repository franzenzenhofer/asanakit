import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { openSessionIn, rename, tell } from '../../../tests/browser/session-tab.js';
import { askDatabase, openTab } from '../../../tests/browser/store-tab.js';
import { insecureStudio, secureStudio } from '../../../tests/browser/studio.js';
import { libraryHash, poseText, variationText } from '../../../tests/store-documents.js';
import { isDrawnWrong } from '../../engine/drawing-check.js';
import { libraryPoses } from '../../engine/library.js';
import type { ObjectStore } from '../../store/objects.js';
import type { Origin, StoredObject } from '../../store/record.js';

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

const open = (address: string): Promise<unknown> => page.goto(`${secureStudio()}/${address}`);

const heading = (name: string): Promise<void> => page.getByRole('heading', { level: 1, name, exact: true }).waitFor();

const link = (name: string): Locator => page.getByRole('link', { name, exact: true });

const said = (words: string): Promise<void> => page.locator('.message', { hasText: words }).waitFor();

const titleIs = (name: string): Promise<void> => expect.poll(() => page.title()).toBe(`${name} - asanakit Studio`);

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

const variation = (): Locator => page.locator('.variation');

const variationNames = (): Promise<string[]> => variation().locator('.figure + span').allTextContents();

describe('an asana of the library', () => {
  it('has its names, facts and cues, and its name is the title of the window', async () => {
    await open(WARRIOR);
    await heading('Warrior II');
    await titleIs('Warrior II');
    expect(await page.locator('.asana-head [lang="sa-Latn"]').textContent()).toBe('Vīrabhadrāsana B');
    await page.getByRole('heading', { level: 2, name: 'Standing, level 3' }).waitFor();
    const reading = await page.locator('.asana-reading p').allTextContents();
    expect(reading.slice(0, 2)).toEqual(['Exhale. Gaze to the hand.', 'Bend the front knee until the shin is vertical']);
    expect(reading.join(' ')).toContain('Working: front of the thighs');
    await expect.poll(() => page.locator('nav a[aria-current]').allTextContents()).toEqual(['Library']);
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
      'Front view, left side.', 'Back view, left side.', 'View from the left, left side.', 'View from the right, left side.',
      'View from the front right, left side.', 'View from above, left side.',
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
    expect(await main.getByRole('button').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label') ?? one.textContent))).toEqual(['Back', 'Share', 'Export', 'Make my ownMaking a copy']);
    expect(await main.getByRole('link').count()).toBe(0);
    const sizes = await main.locator('button, label').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).flatMap(({ width, height }) => [width, height]));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    expect(await hiddenAngles()).toBe(0);
  });

  it('has the figure at the left and the words at the right on a laptop, both without scrolling', async () => {
    await page.setViewportSize(LAPTOP);
    await open(WARRIOR);
    await drawn();
    const [figure, words] = [await page.locator('.asana-stage').boundingBox(), await page.locator('.asana-reading').boundingBox()];
    if (figure === null || words === null) throw new Error('nothing to see');
    expect(words.x).toBeGreaterThanOrEqual(figure.x + figure.width);
    expect(words.y).toBe(figure.y);
    expect(figure.y + figure.height).toBeLessThanOrEqual(LAPTOP.height);
  });

  const wrong = libraryPoses().find(({ pose }) => isDrawnWrong(pose))?.pose.id;
  it.runIf(wrong !== undefined)('that is drawn wrong says so, and no other does', async () => {
    await open(`#/asana/${String(wrong)}`);
    await said('This drawing is not right yet and will be repaired. Go by the words, not by the figure.');
    await open(WARRIOR);
    await heading('Warrior II');
    expect(await page.locator('.message').count()).toBe(0);
  });
});

describe('variations', () => {
  it('stand in a row below the asana they are made from, and lead to each other and back', async () => {
    await addVariation('short', 'Short stance', 'virabhadrasana-b');
    await addVariation('soft', 'Soft arms', 'virabhadrasana-b');
    await addVariation('tall', 'Tall mountain', 'tadasana');
    await open(WARRIOR);
    await variation().nth(1).locator('.figure-drawing > svg').waitFor();
    expect((await variationNames()).sort()).toEqual(['Short stance', 'Soft arms']);
    await variation().filter({ hasText: 'Short stance' }).click();
    await heading('Short stance');
    await titleIs('Short stance');
    expect(await page.locator('nav a[aria-current]').textContent()).toBe('My work');
    expect(await variationNames()).toEqual(['Warrior II', 'Soft arms']);
    await link('From Warrior II').click();
    await heading('Warrior II');
    await titleIs('Warrior II');
  });

  it('appear when another tab makes one', async () => {
    await open(WARRIOR);
    await heading('Warrior II');
    expect(await variation().count()).toBe(0);
    await addVariation('short', 'Short stance', 'virabhadrasana-b');
    await variation().filter({ hasText: 'Short stance' }).waitFor();
  });
});

describe('an asana of the teacher', () => {
  it('that was received says so, and is not called mine among the variations', async () => {
    await addVariation('short', 'Short stance', 'virabhadrasana-b', 'received');
    await open('#/asana/short');
    await heading('Short stance');
    await page.getByText('Shared with you').waitFor();
    await addVariation('soft', 'Soft arms', 'virabhadrasana-b');
    await open(WARRIOR);
    await expect.poll(async () => (await page.locator('.variation-note').allTextContents()).sort()).toEqual(['Mine', 'Shared with you']);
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

  it('names its original without a link when that is not here', async () => {
    await add(`${poseText('mine', 'Mine')}derivedFrom: [{ id: far, name: Far, hash: 'sha256:${'0'.repeat(64)}' }]\n`);
    await open('#/asana/mine');
    await page.getByText('From Far').waitFor();
    expect(await link('From Far').count()).toBe(0);
  });
});

describe('Make my own', () => {
  const command = (): Locator => page.getByRole('button', { name: 'Make my own' });

  /** The asanas that are stored, but for the ones that were there before. */
  const copies = async (...before: readonly string[]): Promise<StoredObject[]> => (await store.list()).objects.filter(({ id }) => !before.includes(id));

  it('stores a variation without a difference that names its exact original, and opens it', async () => {
    await open(WARRIOR);
    await command().click();
    await said('This asana is yours now, and you find it in My work. The original stays as it is.');
    const [copy, ...more] = await copies();
    if (copy === undefined) throw new Error('nothing was stored');
    expect(more).toEqual([]);
    expect(copy).toMatchObject({ kind: 'pose', name: 'Warrior II, variation', origin: 'made-here' });
    expect(copy.text).toBe(`asanakit: 3\nkind: pose\nid: ${copy.id}\nname: Warrior II, variation\nextends:\n  id: virabhadrasana-b\n  hash: ${await libraryHash('virabhadrasana-b')}\n`);
    expect(new URL(page.url()).hash).toBe(`#/asana/${copy.id}`);
    await heading('Warrior II, variation');
    await link('From Warrior II').waitFor();
    expect(await command().count()).toBe(0);
    expect(await page.locator('nav a[aria-current]').textContent()).toBe('My work');
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('H1');
    await page.getByRole('button', { name: 'Close message' }).click();
    expect(await page.locator('.message').count()).toBe(0);
    await page.goBack();
    await heading('Warrior II');
    await command().waitFor();
  });

  it('makes one copy, however often somebody taps', async () => {
    await open(WARRIOR);
    await command().dblclick();
    await said('This asana is yours now');
    expect(await copies()).toHaveLength(1);
  });

  it('done twice gives two asanas with one name, and a new name changes no id', async () => {
    for (let made = 0; made < 2; made += 1) {
      await open(WARRIOR);
      await command().click();
      await said('This asana is yours now');
    }
    const [one, two] = await copies();
    if (one === undefined || two === undefined) throw new Error('two copies are missing');
    expect(one.name).toBe(two.name);
    expect(one.id).not.toBe(two.id);
    const session = await openSessionIn(other, 'pose', one);
    await rename(session, 'Short stance');
    expect((await tell(session, 'close')).stored).toMatchObject({ id: one.id, name: 'Short stance' });
    expect((await copies()).map(({ id, name }) => [id, name]).sort()).toEqual([[one.id, 'Short stance'], [two.id, two.name]].sort());
    await open(`#/asana/${one.id}`);
    await heading('Short stance');
  });

  it('of a received variation leaves that as it came, and brings its base along, which nobody else has', async () => {
    const tree = await add(poseText('tree', 'Tree', 40));
    const received = await add(variationText('low', 'Low tree', { base: 'tree', hash: tree.hash }), 'received');
    await store.change([{ do: 'remove', was: tree }]);
    await open('#/asana/low');
    await command().click();
    await said('This asana is yours now');
    const [copy] = await copies('low');
    expect(copy).toMatchObject({ name: 'Low tree, variation', origin: 'made-here', base: received.base });
    expect(copy?.text).toContain(`extends:\n  id: tree\n  hash: ${tree.hash}\n`);
    expect(await store.read('pose', 'low')).toEqual(received);
    await drawn();
  });

  it('says why when nothing can be stored', async () => {
    await page.goto(`${insecureStudio()}/${WARRIOR}`);
    await command().click();
    await said('Studio can keep your work only on a page whose address begins with https.');
    await heading('Warrior II');
    expect(await command().isEnabled()).toBe(true);
  });

  it('can be reached at once on a phone, and stands beside the figure on a laptop', async () => {
    await open(WARRIOR);
    await drawn();
    const [bar, dock] = [await command().boundingBox(), await page.locator('nav').boundingBox()];
    if (bar === null || dock === null) throw new Error('nothing to see');
    expect(bar.y + bar.height).toBeLessThanOrEqual(dock.y);
    expect(bar.y).toBeGreaterThan(PHONE.height / 2);
    await page.setViewportSize(LAPTOP);
    const [words, wide] = [await page.locator('.asana-reading').boundingBox(), await command().boundingBox()];
    if (words === null || wide === null) throw new Error('nothing to see');
    expect(wide.x).toBe(words.x);
    expect(wide.y).toBeGreaterThanOrEqual(words.y + words.height);
    expect(wide.y + wide.height).toBeLessThanOrEqual(LAPTOP.height);
  });
});

describe('Share and Export', () => {
  const command = (name: string): Locator => page.getByRole('button', { name, exact: true });
  const dialog = (name: string): Locator => page.getByRole('dialog', { name });

  it.each([['Share', 'share', 'What is included'], ['Export', 'export', 'Save SVG']])('%s has an address, and Close and Back lead to the asana', async (name, path, words) => {
    await open(WARRIOR);
    for (const close of [(): Promise<unknown> => command('Close').click(), (): Promise<unknown> => page.goBack()]) {
      await command(name).click();
      await dialog(name).getByText(words).waitFor();
      expect(new URL(page.url()).hash).toBe(`${WARRIOR}/${path}`);
      await titleIs(`${name} Warrior II`);
      await close();
      await dialog(name).waitFor({ state: 'detached' });
      expect(new URL(page.url()).hash).toBe(WARRIOR);
      await titleIs('Warrior II');
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(name);
    }
  });

  it('opened by the address alone stand over the asana, and Close leads to it', async () => {
    await open(`${WARRIOR}/export`);
    await dialog('Export').waitFor();
    await command('Close').click();
    await page.waitForURL(`**/${WARRIOR}`);
    await drawn();
  });

  it('keep the angle: Export shows the one that is seen, and it is still there afterwards', async () => {
    await open(WARRIOR);
    await drawn();
    await angles().getByText('Top', { exact: true }).click();
    await command('Export').click();
    expect(await dialog('Export').locator('.figure').getAttribute('aria-label')).toBe('View from above, left side.');
    await command('Close').click();
    await dialog('Export').waitFor({ state: 'detached' });
    expect(await chosen()).toBe('Top');
  });

  it('stand beside the title on a laptop, before the figure', async () => {
    await page.setViewportSize(LAPTOP);
    await open(WARRIOR);
    await drawn();
    const [title, share, figure] = [await page.locator('h1').boundingBox(), await command('Share').boundingBox(), await page.locator('.asana-stage').boundingBox()];
    if (title === null || share === null || figure === null) throw new Error('nothing to see');
    expect(share.x).toBeGreaterThan(title.x + title.width);
    expect(share.y + share.height).toBeLessThanOrEqual(figure.y);
  });
});

describe('an asana that cannot be shown', () => {
  it('because nobody has it says so and where it may be, also when it is deleted meanwhile', async () => {
    await open('#/asana/monday');
    await page.getByText('This asana is not on this device.').waitFor();
    expect(await page.getByRole('main').getByRole('link').evaluateAll((all) => all.map((one) => [one.textContent, one.getAttribute('href')]))).toEqual([
      ['Open the Library', '#/library'], ['Import a file or a link', '#/import'], ['Look in Recently deleted', '#/my-work/deleted'],
    ]);
    await titleIs('Asana');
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
    expect(await link('Open My work').getAttribute('href')).toBe('#/my-work');
  });

  it('is only an own one when the store is closed: the library can be read, and the page says what is missing', async () => {
    await page.goto(`${insecureStudio()}/${WARRIOR}`);
    await heading('Warrior II');
    await said('Your own asanas cannot be opened, so the variations you made are not shown.');
    await page.goto(`${insecureStudio()}/#/asana/monday`);
    await said('Studio can keep your work only on a page whose address begins with https.');
  });
});
