import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launch } from '../../../tests/browser/chromium.js';
import { askDatabase, openTab } from '../../../tests/browser/store-tab.js';
import { insecureStudio, secureStudio } from '../../../tests/browser/studio.js';
import { libraryHash, poseText, variationText } from '../../../tests/store-documents.js';
import type { ObjectStore } from '../../store/objects.js';
import type { Origin, StoredObject } from '../../store/record.js';

const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };
const NOBODY_HAS = `sha256:${'0'.repeat(64)}`;

/** A shorter stance than that of the asana. */
const SHORT = `figure:
  aim:
    thighL: { azimuth: 90, elevation: -59 }
    shinL: { azimuth: 90, elevation: -59 }
    thighR: { azimuth: -90, elevation: -42 }
`;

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

const button = (name: string): Locator => page.getByRole('button', { name, exact: true });

const link = (name: string): Locator => page.getByRole('link', { name, exact: true });

const add = async (text: string, origin: Origin = 'made-here'): Promise<StoredObject> => (await store.change([{ do: 'add', text, origin }]))[0];

/** Every row as its name and what is said below it. */
const trailIs = (rows: readonly string[]): Promise<void> =>
  expect.poll(() => page.locator('.origin-trail li').evaluateAll((all) => all.map((row) => [...row.children].map((part) => part.textContent).join(': ')))).toEqual(rows);

const linked = (): Promise<(string | null)[]> => page.locator('.origin-trail li a').evaluateAll((all) => all.map((one) => one.getAttribute('href')));

const differences = (): Promise<string[]> => page.locator('.differences li').allTextContents();

const drawn = (): Promise<void> => page.locator('.version .figure-drawing > svg').nth(1).waitFor();

const addShortWarrior = async (): Promise<StoredObject> =>
  add(`${variationText('short', 'Short stance', { base: 'virabhadrasana-b', hash: await libraryHash('virabhadrasana-b') })}${SHORT}`);

/** "Make my own" of what is at this address, and what was stored by it. */
const makeOwn = async (address: string): Promise<StoredObject> => {
  const known = new Set((await store.list()).objects.map(({ id }) => id));
  await open(address);
  await button('Make my own').click();
  await page.locator('.message', { hasText: 'is yours now' }).waitFor();
  const made = (await store.list()).objects.find(({ id }) => !known.has(id));
  if (made === undefined) throw new Error('nothing was stored');
  return made;
};

/** A copy of a copy. The first one is turned into a received one, because an own one has no "Make my own". */
const copyTwice = async (address: string): Promise<{ readonly first: StoredObject; readonly last: StoredObject }> => {
  const first = await makeOwn(address);
  await askDatabase(other, 'put', { ...first, origin: 'received' });
  // The page heard nothing of that, and may be at the address of the first copy already: so it starts anew.
  await page.goto('about:blank');
  return { first, last: await makeOwn(`#/${first.kind === 'pose' ? 'asana' : 'sheet'}/${first.id}`) };
};

describe('the trail', () => {
  it('of a copy of a copy shows both parents, the nearest first, and leads to them', async () => {
    const { first, last } = await copyTwice('#/asana/virabhadrasana-b');
    await open(`#/asana/${last.id}`);
    await link('From Warrior II, variation').click();
    await page.waitForURL(new RegExp(`#/asana/${last.id}/origin$`));
    await heading('Warrior II, variation');
    await trailIs(['Warrior II, variation: Made here today', 'Warrior II, variation: In My work', 'Warrior II: asanakit library']);
    expect(await linked()).toEqual([`#/asana/${first.id}`, '#/asana/virabhadrasana-b']);
    await expect.poll(() => page.title()).toBe('Origin of Warrior II, variation - asanakit Studio');
    await link('Warrior II').click();
    await heading('Warrior II');
    await page.goBack();
    await button('Back').click();
    await page.waitForURL(new RegExp(`#/asana/${last.id}$`));
  });

  it('of a sheet is the same, and follows when a parent is deleted meanwhile', async () => {
    const { first, last } = await copyTwice('#/sheet/hatha-beginner');
    await open(`#/sheet/${last.id}`);
    await link('From Hatha Beginner Flow').click();
    const name = 'Hatha Beginner Flow';
    await trailIs([`${name}: Made here today`, `${name}: In My work`, `${name}: asanakit library`]);
    await page.getByText(`Nothing is different from '${name}'.`).waitFor();
    expect(await page.locator('.version').count()).toBe(0);
    const stored = await store.read('sheet', first.id);
    if (stored === undefined) throw new Error('the first copy is gone');
    await store.change([{ do: 'remove', was: stored }]);
    await trailIs([`${name}: Made here today`, `${name}: Not on this device`, `${name}: asanakit library`]);
    await page.getByText(`The version of '${name}' that this was made from is not on this device`).waitFor();
  });

  it('is there when neither parent is on the device', async () => {
    const trail = `derivedFrom:\n  - { id: near, name: Near, hash: '${NOBODY_HAS}', by: Ada }\n  - { id: far, name: Far, hash: '${NOBODY_HAS}' }\n`;
    await add(`${poseText('mine', 'Mine')}${trail}`);
    await open('#/asana/mine');
    await link('From Near').click();
    await trailIs(['Mine: Made here today', 'Near: Not on this device. By Ada', 'Far: Not on this device']);
    expect(await linked()).toEqual([]);
    await page.getByText("The version of 'Near' that this was made from is not on this device, so there is nothing to compare.").waitFor();
    expect(await button('Go back to the original').count()).toBe(0);
  });

  it('is there for a variation of a variation when both are gone, and the original came along', async () => {
    const tree = await add(poseText('tree', 'Tree', 40));
    await add(`${variationText('low', 'Low tree', { base: 'tree', hash: tree.hash })}derivedFrom: [{ id: lower, name: Lower tree, hash: '${NOBODY_HAS}' }]\n`, 'received');
    await store.change([{ do: 'remove', was: tree }]);
    await open('#/asana/low/origin');
    await trailIs(['Low tree: Received today', 'Lower tree: Not on this device', 'Tree: Not on this device']);
    expect(await linked()).toEqual([]);
    await drawn();
    expect(await page.locator('.version figcaption').allTextContents()).toEqual(['Original', 'Shared with you']);
    expect(await differences()).toEqual(['Also different: difficulty']);
    expect(await button('Go back to the original').count()).toBe(0);
  });

  it('is one sentence for what was made from nothing', async () => {
    await add(poseText('mine', 'Mine'));
    await open('#/asana/mine/origin');
    await page.getByText('Made from scratch here.').waitFor();
    expect(await page.locator('.origin-compared').count()).toBe(0);
  });
});

describe('Original and Mine', () => {
  interface Measure {
    /** How large the head is drawn: it is the same head on both. */
    readonly head: number;
    /** The lowest point of a foot, from the upper edge of the picture. */
    readonly floor: number;
  }

  const measures = (): Promise<Measure[]> => page.locator('.version .figure-drawing > svg').evaluateAll((all) => all.map((svg) => {
    const { top } = svg.getBoundingClientRect();
    const feet = [...svg.querySelectorAll('[data-bone="footL"], [data-bone="footR"]')].map((foot) => foot.getBoundingClientRect().bottom - top);
    return { head: svg.querySelector('[data-part="head-rim"]')?.getBoundingClientRect().height ?? 0, floor: Math.max(...feet) };
  }));

  it.each([['a phone', PHONE], ['a laptop', LAPTOP]] as const)('stand at one scale on one floor on %s, with the differences in words', async (_, size) => {
    await page.setViewportSize(size);
    await addShortWarrior();
    await open('#/asana/short/origin');
    await drawn();
    expect(await page.locator('.version figcaption').allTextContents()).toEqual(['Original', 'Mine']);
    const [original, mine] = await measures();
    if (original === undefined || mine === undefined) throw new Error('two figures are missing');
    expect(original.head).toBeGreaterThan(5);
    expect(Math.abs(original.head - mine.head)).toBeLessThan(0.5);
    expect(Math.abs(original.floor - mine.floor)).toBeLessThan(1.5);
    await page.getByText("Compared with 'Warrior II':").waitFor();
    const [joints, fields] = await differences();
    expect(joints).toMatch(/^Bent or turned another way: .*knee by \d+ degrees/);
    expect(fields).toBe('Also different: difficulty');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });

  it('has the comparison at the left and the trail at the right on a laptop', async () => {
    await page.setViewportSize(LAPTOP);
    await addShortWarrior();
    await open('#/asana/short/origin');
    await drawn();
    const parts = [page.locator('.origin-compared'), page.locator('.origin-trail'), button('Go back to the original')];
    const [compared, trail, command] = await Promise.all(parts.map((part) => part.boundingBox()));
    if (!compared || !trail || !command) throw new Error('nothing to see');
    expect(trail.x).toBeGreaterThanOrEqual(compared.x + compared.width);
    expect(trail.y).toBe(compared.y);
    expect(command.x).toBe(trail.x);
    expect(command.y).toBeGreaterThanOrEqual(trail.y + trail.height);
  });

  it('are compared with the version it was made from, when the parent was changed since', async () => {
    const tree = await add(poseText('tree', 'Tree', 40));
    await add(`${poseText('mine', 'Mine', 60)}derivedFrom: [{ id: tree, name: Tree, hash: '${tree.hash}' }]\n`);
    await store.change([{ do: 'replace', was: tree, origin: 'made-here', text: poseText('tree', 'Tree', 60) }]);
    await open('#/asana/mine/origin');
    await expect.poll(differences).toEqual(['Bent or turned another way: left knee by 20 degrees']);
  });
});

describe('Go back to the original', () => {
  const command = (): Locator => button('Go back to the original');

  it('takes the changes out in one step, keeps them as an earlier version, and can be undone', async () => {
    const mine = await addShortWarrior();
    await open('#/asana/short/origin');
    await command().click();
    await page.locator('.message', { hasText: "'Short stance' is as it is in 'Warrior II' again. What you had stays under Earlier versions." }).waitFor();
    await page.getByText("Only the name is different from 'Warrior II'.").waitFor();
    expect(await command().count()).toBe(0);
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('H1');
    const now = await store.read('pose', 'short');
    expect(now).toMatchObject({ name: 'Short stance', origin: 'made-here', earlierHashes: [mine.hash], createdAt: mine.createdAt });
    expect(now?.text).toBe(`asanakit: 3\nkind: pose\nid: short\nname: Short stance\nextends:\n  id: virabhadrasana-b\n  hash: ${await libraryHash('virabhadrasana-b')}\n`);
    expect(await store.versions('pose', 'short')).toMatchObject([{ text: mine.text, hash: mine.hash }]);
    await button('Undo').click();
    await command().waitFor();
    expect(await store.read('pose', 'short')).toMatchObject({ text: mine.text, hash: mine.hash });
    expect(await page.locator('.message').count()).toBe(0);
  });

  it('gives a sheet the steps of its original, and leaves it its name', async () => {
    const copy = await makeOwn('#/sheet/hatha-beginner');
    const text = copy.text.replace(/^name: .*$/m, 'name: Tuesday\nfooter: Bye');
    await store.change([{ do: 'replace', was: copy, origin: 'made-here', text }]);
    await open(`#/sheet/${copy.id}/origin`);
    await expect.poll(differences).toEqual(['Also different: footer']);
    await command().click();
    await page.getByText("Only the name is different from 'Hatha Beginner Flow'.").waitFor();
    const now = await store.read('sheet', copy.id);
    expect(now?.name).toBe('Tuesday');
    expect(now?.text).not.toContain('footer');
    expect(now?.text).toContain('- id: hatha-beginner');
    expect((await store.versions('sheet', copy.id))[0]).toMatchObject({ text });
  });

  it('changes nothing when another tab was faster, and says so', async () => {
    const mine = await addShortWarrior();
    await open('#/asana/short/origin');
    await command().waitFor();
    // Past the store, so that this tab hears nothing of it.
    const text = mine.text.replace('difficulty: 1', 'difficulty: 2');
    await askDatabase(other, 'put', { ...mine, text });
    await command().click();
    await page.locator('.message', { hasText: "'Short stance' was changed in another tab meanwhile, so nothing was changed here." }).waitFor();
    expect((await store.read('pose', 'short'))?.text).toBe(text);
    expect(await store.versions('pose', 'short')).toEqual([]);
  });
});

describe('an address without an object', () => {
  it.each([
    ['#/asana/monday/origin', 'This asana is not on this device.'], ['#/sheet/monday/origin', 'This sheet is not on this device.'],
  ])('%s says so', async (address, words) => {
    await open(address);
    await page.getByText(words).waitFor();
    await heading('Origin');
  });

  it('says why when the store cannot be used', async () => {
    await page.goto(`${insecureStudio()}/#/asana/monday/origin`);
    await page.locator('.message', { hasText: 'Studio can keep your work only on a page whose address begins with https.' }).waitFor();
  });
});
