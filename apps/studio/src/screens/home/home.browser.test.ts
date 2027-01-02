import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import { add, bareSheet, button, LAPTOP, open, openForEachTest, page, said, store, title } from '../../../tests/browser/builder-tab.js';
import { addDraft, addFlow } from '../../../tests/browser/access/fixtures.js';
import { insecureStudio } from '../../../tests/browser/studio.js';
import { allSeries } from '../../engine/series.js';

openForEachTest();

const PHONE = { width: 390, height: 844 };

const link = (name: string): Locator => page.getByRole('link', { name, exact: true });

const heading = (name: string): Locator => page.getByRole('heading', { level: 2, name, exact: true });

/** The one card below the painting. */
const first = (): Locator => page.locator('.home-card .object-card');

const firstName = async (): Promise<string | null> => first().locator('.card-name').textContent();

const listOf = (name: string): Locator => page.locator('section', { has: heading(name) });

const namesIn = (name: string): Promise<string[]> => listOf(name).locator('.card-name').allTextContents();

const boxOf = async (place: Locator): Promise<{ readonly x: number; readonly y: number; readonly width: number; readonly height: number }> => {
  const box = await place.boundingBox();
  if (box === null) throw new Error('it is not on the page');
  return box;
};

/** Five sheets, of which Class 5 and then Class 2 were opened. */
const openWithFive = async (): Promise<void> => {
  for (let n = 1; n <= 5; n += 1) await add(bareSheet(`class-${n}`, `Class ${n}`));
  for (const n of [5, 2]) {
    await open(`#/sheet/class-${n}`);
    await title(`Class ${n}`).waitFor();
    await page.waitForTimeout(50);
  }
  await open('#/home');
  await first().waitFor();
};

describe('on a first visit', () => {
  it('the card offers the series to begin with, and every other one stands below', async () => {
    await open('#/');
    await first().waitFor();
    const [begin = '', ...others] = allSeries().map(({ name }) => name);
    expect(await firstName()).toBe(begin);
    expect(await namesIn('Series')).toEqual(others);
    expect([await heading('Your sheets').count(), await heading('Not finished').count()]).toEqual([0, 0]);
    await first().click({ position: { x: 8, y: 8 } });
    await title(begin).waitFor();
  });

  it('a new sheet is one tap away', async () => {
    await open('#/home');
    await button('New sheet').click();
    await title('New sheet').waitFor();
    const { objects: [sheet] } = await store.list();
    expect(sheet).toMatchObject({ kind: 'sheet', name: 'New sheet', origin: 'made-here' });
    expect(new URL(page.url()).hash).toBe(`#/sheet/${sheet?.id ?? ''}/edit`);
    await page.goBack();
    await first().getByText('No asanas yet').waitFor();
  });

  it('a phone shows the painting and the whole card without scrolling, and a tall one the next heading too', async () => {
    for (const size of [PHONE, { width: 320, height: 568 }]) {
      await page.setViewportSize(size);
      await open('#/home');
      await first().locator('[data-bone]').first().waitFor();
      const bar = await boxOf(page.locator('.tab-bar'));
      const [painting, card, next] = [await boxOf(page.locator('.painting')), await boxOf(first()), await boxOf(heading('Series'))];
      expect(painting.height).toBeGreaterThan(90);
      expect(card.y).toBeGreaterThanOrEqual(painting.y + painting.height);
      const last = size === PHONE ? next : card;
      expect(last.y + last.height).toBeLessThanOrEqual(bar.y);
      expect(bar.y + bar.height).toBeCloseTo(size.height, 0);
    }
  });

  it('a laptop has the painting beside the card, and the button beside the settings', async () => {
    await page.setViewportSize(LAPTOP);
    await open('#/home');
    await first().waitFor();
    const [painting, card, main] = [await boxOf(page.locator('.painting')), await boxOf(first()), await boxOf(button('New sheet'))];
    expect(painting.x + painting.width).toBeLessThan(card.x);
    const settings = await boxOf(page.getByRole('link', { name: 'Settings', exact: true }));
    expect(main.x + main.width).toBeLessThanOrEqual(settings.x);
    expect(main.y + main.height).toBeLessThan(card.y);
  });
});

describe('the main button of a laptop', () => {
  it.each(['#/home', '#/asanas'])('stays where it is while %s scrolls, and lies on nothing of it', async (address) => {
    await page.setViewportSize(LAPTOP);
    await open(address);
    await button('New sheet').waitFor();
    await page.locator('.card').first().waitFor();
    const before = await boxOf(button('New sheet'));
    await page.evaluate(() => { scrollTo(0, 300); });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    const [after, header] = [await boxOf(button('New sheet')), await boxOf(page.locator('.shell > header'))];
    expect(after).toEqual(before);
    expect(after.y + after.height).toBeLessThanOrEqual(header.y + header.height);
  });
});

describe('on a later visit', () => {
  it('the card is the sheet that was opened last, and the others follow in that order', async () => {
    await openWithFive();
    expect(await firstName()).toBe('Class 2');
    expect((await namesIn('Your sheets'))[0]).toBe('Class 5');
    expect(await namesIn('Your sheets')).toHaveLength(4);
    expect(await namesIn('Series')).toEqual(allSeries().map(({ name }) => name));
    await link('Class 5').click();
    await title('Class 5').waitFor();
    await page.goBack();
    await expect.poll(firstName).toBe('Class 5');
  });

  it('the card is an asana that is not finished, and goes on where that was begun', async () => {
    await addFlow();
    await addDraft();
    await open('#/home');
    await first().getByText('Not finished', { exact: true }).waitFor();
    await first().locator('.figure svg').waitFor();
    expect(await link('Tree Pose').getAttribute('href')).toBe('#/asana/vrksasana/edit');
    expect(await namesIn('Your sheets')).toEqual(['Tuesday beginners']);
    await open('#/sheet/flow');
    await title('Tuesday beginners').waitFor();
    await open('#/home');
    await listOf('Not finished').getByText('Changed today').waitFor();
    expect(await firstName()).toBe('Tuesday beginners');
  });

  it('a card shows the figures of its sheet that are not seen from above, and says what was shared', async () => {
    await addFlow();
    await add(bareSheet('monday', 'Monday'), 'received');
    await open('#/sheet/flow');
    await title('Tuesday beginners').waitFor();
    await open('#/home');
    await expect.poll(() => first().locator('.figure').count()).toBe(3);
    await listOf('Your sheets').getByText('No asanas yet, shared with you').waitFor();
  });

  it('eight sheets can be searched, and seven are seen', async () => {
    for (let n = 1; n <= 7; n += 1) await add(bareSheet(`class-${n}`, `Class ${n}`));
    await open('#/home');
    await heading('Your sheets').waitFor();
    expect(await page.getByRole('searchbox').count()).toBe(0);
    await add(bareSheet('hips', 'Hips and twists'));
    await add(bareSheet('last', 'Last'));
    await page.getByRole('searchbox', { name: 'Search your sheets' }).fill('hip');
    await expect.poll(() => namesIn('Your sheets')).toEqual(['Hips and twists']);
    await page.getByRole('searchbox').fill('zzz');
    await page.getByText('No sheet of this name').waitFor();
  });
});

describe('sheets are selected', () => {
  /** The whole card takes the tap. */
  const pick = (name: string): Promise<void> => page.locator('.task .check-row', { hasText: name }).click();

  it('to delete some together, which can be undone', async () => {
    await openWithFive();
    await button('Select').click();
    await page.getByRole('heading', { name: '0 chosen' }).waitFor();
    expect([await page.locator('.tab-bar').isVisible(), await page.locator('.top-bar').isVisible()]).toEqual([false, false]);
    expect(await page.locator('.task .check-row').count()).toBe(5);
    expect(await button('Delete').getAttribute('aria-disabled')).toBe('true');
    await pick('Class 2');
    await pick('Class 4');
    await page.getByRole('heading', { name: '2 chosen' }).waitFor();
    await button('Delete').click();
    await said('2 deleted');
    await expect.poll(async () => (await store.list()).objects.length).toBe(3);
    await button('Undo').click();
    await said('2 restored');
    expect((await store.list()).objects).toHaveLength(5);
  });

  it('two sheets stand together below the bar, without a hole between them', async () => {
    for (const n of [1, 2]) await add(bareSheet(`class-${n}`, `Class ${n}`));
    await page.setViewportSize(PHONE);
    await open('#/home');
    await button('Select').click();
    const [bar, one, other] = [await boxOf(page.locator('.task-bar')), await boxOf(page.locator('.object-card').first()), await boxOf(page.locator('.object-card').nth(1))];
    expect(one.y - bar.y - bar.height).toBeLessThan(24);
    expect(other.y - one.y - one.height).toBeLessThan(24);
  });

  it('Close and Escape lead back, and nothing was changed', async () => {
    await openWithFive();
    for (const leave of [(): Promise<void> => button('Close').click(), (): Promise<void> => page.keyboard.press('Escape')]) {
      await button('Select').click();
      await pick('Class 1');
      await leave();
      await heading('Your sheets').waitFor();
    }
    expect((await store.list()).objects).toHaveLength(5);
  });
});

it('a backup that is due is asked for here, and what became of it is said here', async () => {
  for (let n = 0; n < 10; n += 1) await add(bareSheet(`day-${n}`, `Day ${n}`));
  await open('#/home');
  await Promise.all([page.waitForEvent('download'), button('Back up now').click()]);
  await said('Your backup is the file');
  await page.reload();
  await heading('Your sheets').waitFor();
  expect(await button('Back up now').count()).toBe(0);
});

it('without a store it says why, can be tried again, and has the series all the same', async () => {
  await page.goto(`${insecureStudio()}/#/home`);
  await said('Studio can keep your work only on a page whose address begins with https.');
  await button('Try again').click();
  await said('Studio can keep your work only on a page whose address begins with https.');
  expect(await page.locator('.object-card').count()).toBe(allSeries().length);
  expect(await page.locator('nav a[aria-current]').allTextContents()).toEqual(['Home']);
});
