import type { Locator } from 'playwright';
import { describe, expect, it, vi } from 'vitest';
import {
  add, button, field, fillDevice, firstChange, LAPTOP, open, openChoose, openDetails, openForEachTest, openOnSmallDevice, other, page, PHONE, said, store, title,
} from '../../../tests/browser/builder-tab.js';
import { askDatabase } from '../../../tests/browser/store-tab.js';
import { limitStorage } from '../../../tests/browser/studio.js';
import { titleIs } from '../../../tests/browser/window-title.js';
import { libraryHash, mine, poseText, variationText } from '../../../tests/store-documents.js';
import type { StoredObject } from '../../store/record.js';

openForEachTest();

const LOW_PHONE = { width: 390, height: 700 };
const NAME = 'Name of this asana';

/** Warrior II with a straight right leg. */
const addShort = async (name = 'Short stance'): Promise<StoredObject> => add(
  `asanakit: 4\nkind: pose\nid: short\nname: ${name}\nextends:\n  id: virabhadrasana-b\n  hash: ${await libraryHash('virabhadrasana-b')}\nfigure:\n  joints:\n    shinR: 0\n`,
);

/** The name is not in the tab that is open at the start. */
const drawing = (): Locator => page.locator('.editor-stage .figure-drawing');
/** What is drawn, without the name of the asana. */
const picture = (): Promise<string> => drawing().locator('svg').innerHTML();
const addressIs = (hash: string): Promise<unknown> => page.waitForFunction((wanted) => location.hash === wanted, hash);
const storedName = async (id: string): Promise<string | undefined> => (await store.read('pose', id))?.name;
const boxOf = async (what: Locator): Promise<{ x: number; y: number; width: number; height: number }> => {
  const box = await what.boundingBox();
  if (box === null) throw new Error('nothing to see');
  return box;
};

describe('the frame', () => {
  /** How much of the figure lies under the message and the panel, from 0 to 1. */
  const covered = async (): Promise<number> => {
    const figure = await boxOf(page.locator('.editor-stage .figure'));
    const parts = await Promise.all(['.editor-head', '.editor-messages', '.editor-panel'].map((part) => boxOf(page.locator(part))));
    const heights = parts.filter(({ x }) => x < figure.x + figure.width)
      .map(({ y, height }) => Math.max(0, Math.min(y + height, figure.y + figure.height) - Math.max(y, figure.y)));
    return heights.reduce((sum, height) => sum + height, 0) / figure.height;
  };

  it.each([LOW_PHONE, PHONE, LAPTOP])('shows the whole figure and the panel without scrolling at %o', async (size) => {
    await page.setViewportSize(size);
    await add(variationText('short', 'Warrior II, a short stance for tight hips', { base: 'virabhadrasana-b', hash: await libraryHash('virabhadrasana-b') }));
    await open('#/asana/short/edit');
    await picture();
    await expect.poll(covered).toBe(0);
    await openDetails();
    await expect.poll(async () => { const { y, height } = await boxOf(field(NAME)); return y + height; }).toBeLessThanOrEqual(size.height);
    expect(await page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth])).toEqual([0, 0]);
    const sizes = await page.getByRole('main').locator('button, a, label:has(input)').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).flatMap(({ width, height }) => [width, height]));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
  });

  it('keeps the figure free of the panel after a change too', async () => {
    await page.setViewportSize(LOW_PHONE);
    await open('#/asana/virabhadrasana-b');
    await button('Edit').click();
    await openChoose();
    await picture();
    await button('Mirror left and right').click();
    await expect.poll(covered).toBe(0);
    await expect.poll(async () => (await boxOf(page.locator('.editor-panel'))).height).toBeGreaterThanOrEqual(168);
  });

  it('has the panel beside the figure on a laptop, and shows only parts that do something', async () => {
    await page.setViewportSize(LAPTOP);
    await addShort();
    await open('#/asana/short/edit');
    await picture();
    await vi.waitFor(async () => {
      const [figure, panel] = [await boxOf(page.locator('.editor-stage')), await boxOf(page.locator('.editor-panel'))];
      expect(panel.x).toBeGreaterThanOrEqual(figure.x + figure.width);
    }, { timeout: 10_000 });
    expect(await page.getByRole('tab').allTextContents()).toEqual(['Move', 'Choose', 'Details', 'Precise']);
  });
});

describe('the figure', () => {
  const hold = (): Locator => button('Hold to see original');

  it('is the original for as long as somebody holds the button, wherever the finger goes meanwhile', async () => {
    await addShort();
    await open('#/asana/short/edit');
    const own = await picture();
    const { x, y } = await boxOf(hold());
    await page.mouse.move(x + 20, y + 20);
    await page.mouse.down();
    await expect.poll(picture).not.toBe(own);
    const original = await picture();
    await page.mouse.move(x + 20, y - 200);
    expect(await picture()).toBe(original);
    await page.mouse.up();
    await expect.poll(picture).toBe(own);
  });

  it('does not jump when the original takes its place: the ground and the foot that did not move stay', async () => {
    const whereIs = (part: string): ReturnType<typeof boxOf> => boxOf(drawing().locator(part).first());
    await addShort();
    await open('#/asana/short/edit');
    const own = await picture();
    const [mat, foot, moved] = [await whereIs('[data-prop=mat]'), await whereIs('[data-bone=footL]'), await whereIs('[data-bone=footR]')];
    await hold().focus();
    await page.keyboard.press('Enter');
    await expect.poll(picture).not.toBe(own);
    // The line of the floor goes on past the whole figure, so its ends move with an arm. Its height does not.
    expect(Math.abs((await whereIs('[data-prop=mat]')).y - mat.y)).toBeLessThan(1.5);
    const there = await whereIs('[data-bone=footL]');
    expect(Math.abs(there.x - foot.x)).toBeLessThan(0.1);
    // The heel of the other foot carries the original, and that is a hair higher.
    expect(Math.abs(there.y - foot.y)).toBeLessThan(2);
    expect((await whereIs('[data-bone=footR]')).y - moved.y).toBeGreaterThan(20);
  });

  it('is compared with the keys too: Space holds, Enter switches, and leaving the button ends it', async () => {
    await addShort();
    await open('#/asana/short/edit');
    const own = await picture();
    await hold().focus();
    await page.keyboard.down('Space');
    await expect.poll(picture).not.toBe(own);
    await page.getByText('You see the original, Warrior II.').waitFor();
    await page.keyboard.up('Space');
    await expect.poll(picture).toBe(own);
    await page.keyboard.press('Enter');
    await expect.poll(picture).not.toBe(own);
    expect(await hold().getAttribute('aria-pressed')).toBe('true');
    await page.keyboard.press('Enter');
    await expect.poll(picture).toBe(own);
    await page.keyboard.press('Enter');
    await expect.poll(picture).not.toBe(own);
    await page.keyboard.press('Tab');
    await expect.poll(picture).toBe(own);
  });

  it('is seen from the angle that was chosen, and so is the original', async () => {
    await addShort();
    await open('#/asana/short/edit');
    const front = await picture();
    await page.getByText('Left', { exact: true }).click();
    await expect.poll(picture).not.toBe(front);
    const figure = page.locator('.editor-stage .figure');
    expect(await figure.getAttribute('aria-label')).toContain('View from the left');
    await hold().focus();
    await page.keyboard.press('Enter');
    await page.getByText('You see the original').waitFor({ state: 'attached' });
    expect(await figure.getAttribute('aria-label')).toContain('View from the left');
  });

  it('has nothing to be compared with when the asana was made from none', async () => {
    await add(poseText('own', 'Own'));
    await open('#/asana/own/edit');
    await picture();
    expect(await hold().count()).toBe(0);
    expect(await page.getByText(/^From /).count()).toBe(0);
  });

  it('says what it was made from, and that leads to the trail as soon as the copy is stored', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await firstChange().waitFor();
    expect(await page.getByText('From Warrior II').count()).toBe(0);
    await openDetails();
    await field(NAME).fill('Mine');
    await page.getByRole('link', { name: 'From Warrior II' }).click();
    const [copy] = (await store.list()).objects;
    await addressIs(`#/asana/${copy?.id ?? ''}/origin`);
    await title('Mine').waitFor();
  });
});

describe('a change', () => {
  it('is stored by itself, and one step for Undo and Redo', async () => {
    await addShort();
    await open('#/asana/short/edit');
    await openDetails();
    await field(NAME).fill('');
    await page.getByText('A name cannot be empty, so the last one stays.').waitFor();
    await field(NAME).pressSequentially('Hips');
    await page.keyboard.press('Enter');
    await title('Hips').waitFor();
    await expect.poll(() => storedName('short')).toBe('Hips');
    await titleIs(page, 'Hips, edit asana');
    await button('Undo').click();
    await title('Short stance').waitFor();
    await expect.poll(() => storedName('short')).toBe('Short stance');
    await button('Redo').click();
    await title('Hips').waitFor();
    expect(await button('Redo').getAttribute('aria-disabled')).toBe('true');
  });

  it('of an asana of the Library makes a copy, and opening alone makes none', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await title('Warrior II, variation').waitFor();
    await page.waitForTimeout(500);
    expect((await store.list()).objects).toEqual([]);
    await openDetails();
    await field(NAME).fill('Mine');
    await page.waitForFunction(() => !location.hash.includes('/virabhadrasana-b/'));
    const { objects } = await store.list();
    expect(objects.map(({ name, origin }) => [name, origin])).toEqual([['Mine', 'made-here']]);
    expect(await field(NAME).inputValue()).toBe('Mine');
    await button('Done').click();
    await addressIs(`#/asana/${objects[0]?.id ?? ''}`);
  });

  it('goes on in an asana of its own when another tab has changed this one, and the address follows', async () => {
    const was = await addShort();
    await open('#/asana/short/edit');
    await openDetails();
    await field(NAME).waitFor();
    await store.change([{ do: 'replace', was, ...mine(poseText('short', 'Changed there')) }]);
    await field(NAME).fill('Mine');
    await said("'Short stance' was changed in another tab. Your work goes on here in an asana of its own, 'Mine (copy)'.");
    await page.waitForFunction(() => !location.hash.startsWith('#/asana/short/'));
    expect(await storedName('short')).toBe('Changed there');
    expect((await store.list()).objects).toHaveLength(2);
    await button('Close message').click();
    expect(await page.getByText('was changed in another tab').count()).toBe(0);
  });

  it('that cannot be stored keeps the editor open, for Done and for Back, until there is room', async () => {
    await openOnSmallDevice(1_000_000);
    await add(poseText('own', 'Own'));
    await fillDevice();
    await page.evaluate(() => { location.hash = '#/asana/own/edit'; });
    await openDetails();
    await field(NAME).fill('A longer name than before '.repeat(40));
    await button('Done').click();
    await said('Your last changes are only on this page, not in My work. This device has no room left for Studio.');
    await page.evaluate(() => { location.hash = '#/my-work'; });
    await page.getByRole('heading', { level: 1, name: 'My work' }).waitFor();
    await addressIs('#/asana/own/edit');
    await said('Your last changes are only on this page');
    await limitStorage(page, 100_000_000);
    await button('Retry').click();
    await page.locator('.message-error').waitFor({ state: 'detached' });
    expect(await storedName('own')).toMatch(/^A longer name/);
  }, 60_000);

  it('from a moment ago is there when somebody leaves and comes back at once', async () => {
    await add(poseText('own', 'Own'));
    await open('#/asana/own/edit');
    await openDetails();
    await field(NAME).fill('Quick');
    await page.evaluate(() => { location.hash = '#/my-work'; setTimeout(() => { location.hash = '#/asana/own/edit'; }, 20); });
    await page.waitForTimeout(500);
    await title('Quick').waitFor();
    expect(await storedName('own')).toBe('Quick');
  });
});

describe('the way', () => {
  it('leads from Edit to the editor, and Done leads back, so that Back does not come to the asana twice', async () => {
    await addShort();
    await open('#/my-work');
    await page.evaluate(() => { location.hash = '#/asana/short'; });
    await button('Edit').click();
    await addressIs('#/asana/short/edit');
    await openDetails();
    await field(NAME).fill('Hips');
    await button('Done').dblclick();
    await addressIs('#/asana/short');
    await title('Hips').waitFor();
    await page.goBack();
    await addressIs('#/my-work');
  });

  it('leads from Edit of an asana of the Library to its copy, and Back from there to the original', async () => {
    await open('#/asana/virabhadrasana-b');
    await button('Edit').dblclick();
    await firstChange().waitFor();
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('H1');
    expect(await page.getByRole('tab', { name: 'Move' }).getAttribute('aria-selected')).toBe('true');
    await openDetails();
    await field(NAME).fill('Mine');
    await expect.poll(() => firstChange().count()).toBe(0);
    await button('Done').click();
    await title('Mine').waitFor();
    // The editor has the same title, so the title alone does not say that the copy is stored.
    await expect.poll(async () => (await store.list()).objects.length).toBe(1);
    const { objects: [copy] } = await store.list();
    await addressIs(`#/asana/${copy?.id ?? ''}`);
    await page.goBack();
    await title('Warrior II').waitFor();
    await addressIs('#/asana/virabhadrasana-b');
  });

  it.each(['Back', 'Done'])('leads with %s from an unchanged asana to its page, and nothing of it is in My work', async (command) => {
    await open('#/library');
    await page.evaluate(() => { location.hash = '#/asana/virabhadrasana-b'; });
    await button('Edit').click();
    await firstChange().waitFor();
    await button(command).click();
    await addressIs('#/asana/virabhadrasana-b');
    await title('Warrior II').waitFor();
    expect((await store.list()).objects).toEqual([]);
    await page.goBack();
    await addressIs('#/library');
  });

  it('leads with Back to the copy when there is one, in the moment after the first change too', async () => {
    await open('#/asana/virabhadrasana-b');
    await button('Edit').click();
    await openDetails();
    await field(NAME).fill('Mine');
    await button('Back').click();
    await title('Mine').waitFor();
    await button('Edit').waitFor();
    expect((await store.list()).objects.map(({ name }) => name)).toEqual(['Mine']);
  });

  it.each([PHONE, { width: 320, height: 640 }, LAPTOP])('keeps the figure where it is when the first change is made, at %o', async (size) => {
    await page.setViewportSize(size);
    await open('#/asana/virabhadrasana-b/edit');
    await openChoose();
    await firstChange().waitFor();
    const before = await boxOf(drawing());
    await button('Mirror left and right').click();
    await page.getByText('From Warrior II').waitFor();
    expect(await boxOf(drawing())).toEqual(before);
  });

  it.each([['at once', 0], ['when it is stored', 800]])('leads with Back of the browser to the copy too, %s, and further back to where it began', async (_, wait) => {
    await open('#/library');
    await page.evaluate(() => { location.hash = '#/asana/virabhadrasana-b'; });
    await button('Edit').click();
    await openChoose();
    await button('Mirror left and right').click();
    await page.waitForTimeout(wait);
    await page.goBack();
    await title('Warrior II, variation').waitFor();
    await button('Edit').waitFor();
    expect((await store.list()).objects).toHaveLength(1);
    await page.goBack();
    await addressIs('#/library');
  });

  it('a link to the original still leads there', async () => {
    await open('#/asana/virabhadrasana-b');
    await button('Edit').click();
    await openChoose();
    await button('Mirror left and right').click();
    await page.getByRole('link', { name: 'From Warrior II' }).waitFor();
    await page.evaluate(() => { location.hash = '#/asana/virabhadrasana-b'; });
    await title('Warrior II').waitFor();
    await addressIs('#/asana/virabhadrasana-b');
  });

  it('says again what a change will do when the first one was given up before it was stored', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await openChoose();
    await firstChange().waitFor();
    // Faster than the pause after which work is stored.
    await page.evaluate(async () => {
      const press = (name: string): void => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === name)?.click();
      press('Mirror left and right');
      await new Promise((done) => { setTimeout(done, 50); });
      press('Undo');
    });
    await page.waitForTimeout(600);
    await firstChange().waitFor();
    expect((await store.list()).objects).toEqual([]);
  });

  it('ends with the reason when there is no such asana, or when it cannot be read', async () => {
    await open('#/asana/monday/edit');
    await page.getByText('This asana is not on this device.').waitFor();
    const bad = await add(poseText('bad', 'Bad'));
    await askDatabase(other, 'put', { ...bad, name: 'Another' });
    await open('#/asana/bad/edit');
    await said("Studio cannot read the asana 'Another'. It stays on this device as it is.");
    expect(await button('Done').count()).toBe(0);
  });
});
