import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import { add, bareSheet, button, LAPTOP, open, openForEachTest, page, said, store, title } from '../../../tests/browser/builder-tab.js';
import { addDraft, addFlow } from '../../../tests/browser/access/fixtures.js';
import { insecureStudio } from '../../../tests/browser/studio.js';
import { poseText } from '../../../tests/store-documents.js';
import { looksAlongFloor } from '../../engine/render.js';
import { allSeries } from '../../engine/series.js';

openForEachTest();

const link = (name: string): Locator => page.getByRole('link', { name, exact: true });

const rowOf = (name: string): Locator => page.locator('.continue .card', { hasText: name });

const heading = (name: string): Locator => page.getByRole('heading', { level: 2, name, exact: true });

const continued = (): Promise<string[]> => page.locator('.continue .card-name').allTextContents();

const topOf = async (place: Locator): Promise<number> => (await place.boundingBox())?.y ?? Number.NaN;

describe('on a first visit', () => {
  it('a new sheet is one tap away, and so is every series, the easiest first', async () => {
    await open('#/');
    await heading('Or begin with a series').waitFor();
    expect(await page.locator('.series-list .card-name').allTextContents()).toEqual(allSeries().map(({ name }) => name));
    expect(await page.locator('.series-list .card-name').first().getAttribute('href')).toBe(`#/sheet/${allSeries()[0]?.id ?? ''}`);
    expect(await heading('Continue').count()).toBe(0);
    expect(await link('All sheets').count()).toBe(0);
    await button('New sheet').click();
    await title('New sheet').waitFor();
    const { objects: [sheet] } = await store.list();
    expect(sheet).toMatchObject({ kind: 'sheet', name: 'New sheet', origin: 'made-here' });
    expect(new URL(page.url()).hash).toBe(`#/sheet/${sheet?.id ?? ''}/edit`);
    await page.goBack();
    await rowOf('New sheet').getByText('No steps yet').waitFor();
  });

  it('a file can be brought in, and what was deleted can be found', async () => {
    await open('#/home');
    expect(await link('Import').getAttribute('href')).toBe('#/import');
    expect(await link('Recently deleted').getAttribute('href')).toBe('#/home/deleted');
  });

  it('all figures of a line stand on one ground, which goes from edge to edge', async () => {
    for (const size of [{ width: 390, height: 844 }, LAPTOP]) {
      await page.setViewportSize(size);
      await open('#/home');
      await page.locator('.series-list .card-figure svg').nth(2).waitFor();
      const figures = await page.locator('.series-figure').evaluateAll((all) => all.map((one) => {
        const ground = one.querySelector('.ground')?.getBoundingClientRect();
        const feet = Math.max(...[...one.querySelectorAll('[data-bone]')].map((bone) => bone.getBoundingClientRect().bottom));
        return ground && { left: ground.left, right: ground.right, above: ground.top + ground.height / 2 - feet };
      }));
      const standing = figures.filter((one) => one !== undefined);
      // Whoever is seen from above lies on the own mat, and has no ground.
      expect(standing.length).toBe(allSeries().flatMap(({ sample }) => sample).filter(looksAlongFloor).length);
      expect(Math.min(...standing.map(({ left }) => left))).toBeLessThanOrEqual(0);
      expect(Math.max(...standing.map(({ right }) => right))).toBeGreaterThanOrEqual(size.width);
      // Those further down are not drawn yet.
      const drawn = standing.filter(({ above }) => Number.isFinite(above));
      expect(drawn.length).toBeGreaterThan(3);
      expect(drawn.filter(({ above }) => Math.abs(above) >= 3)).toEqual([]);
    }
  });
});

describe('on a later visit', () => {
  it('of 37 sheets the three that were opened last come first, and one tap leads to all of them', async () => {
    for (let n = 1; n <= 37; n += 1) await add(bareSheet(`class-${n}`, `Class ${n}`));
    for (const id of ['class-5', 'class-20', 'class-11']) {
      await open(`#/sheet/${id}`);
      await title(`Class ${id.slice(6)}`).waitFor();
      await page.waitForTimeout(50);
    }
    await open('#/home');
    await heading('Continue').waitFor();
    expect(await continued()).toEqual(['Class 11', 'Class 20', 'Class 5']);
    expect(await topOf(heading('Continue'))).toBeLessThan(await topOf(button('New sheet')));
    expect(await topOf(button('New sheet'))).toBeLessThan(await topOf(heading('Series')));
    await link('All sheets').click();
    await title('My work').waitFor();
    await page.getByText('37 sheets', { exact: true }).waitFor();
    await button('Back').click();
    await heading('Continue').waitFor();
    await link('Class 20').click();
    await title('Class 20').waitFor();
    await page.goBack();
    await expect.poll(continued).toEqual(['Class 20', 'Class 11', 'Class 5']);
  });

  it('a row says what it is: a version of a series, a length, what was shared, or a draft that goes on where it was begun', async () => {
    await addFlow();
    await add(bareSheet('monday', 'Monday'), 'received');
    await addDraft();
    await open('#/home');
    await rowOf('Tuesday beginners').getByText('Your copy of Hatha Beginner Flow').waitFor();
    await rowOf('Monday').getByText('Shared with you').waitFor();
    await rowOf('Tree Pose').getByText('Draft', { exact: true }).waitFor();
    await rowOf('Tree Pose').locator('.figure svg').first().waitFor();
    expect(await link('Tree Pose').getAttribute('href')).toBe('#/asana/vrksasana/edit');
    expect((await continued()).at(-1)).toBe('Tree Pose');
  });

  it('the figure of each row stands on the ground of its row', async () => {
    await addFlow();
    await addDraft();
    for (const size of [{ width: 390, height: 844 }, LAPTOP]) {
      await page.setViewportSize(size);
      await open('#/home');
      for (const name of ['Tuesday beginners', 'Tree Pose']) await rowOf(name).locator('.figure svg').first().waitFor();
      const above = await page.locator('.continue > li').evaluateAll((rows) => rows.map((row) => {
        const ground = row.querySelector('.ground')?.getBoundingClientRect();
        const feet = Math.max(...[...row.querySelectorAll('[data-bone]')].map((bone) => bone.getBoundingClientRect().bottom));
        return ground === undefined ? Number.NaN : ground.top + ground.height / 2 - feet;
      }));
      expect(above.length).toBe(2);
      expect(above.filter((distance) => !(Math.abs(distance) < 3))).toEqual([]);
    }
  });

  it('who has asanas and no sheet finds the way to them', async () => {
    await add(poseText('tree', 'Tree'));
    await open('#/home');
    await heading('Start your own').waitFor();
    await link('Your asanas').click();
    await link('Tree').waitFor();
  });
});

it('a backup that is due is asked for here, and what became of it is said here', async () => {
  for (let n = 0; n < 10; n += 1) await add(bareSheet(`day-${n}`, `Day ${n}`));
  await open('#/home');
  await Promise.all([page.waitForEvent('download'), button('Back up now').click()]);
  await said('Your backup is the file');
  await page.reload();
  await heading('Continue').waitFor();
  expect(await button('Back up now').count()).toBe(0);
});

it('without a store it says why, can be tried again, and has the series all the same', async () => {
  await page.goto(`${insecureStudio()}/#/home`);
  await said('Studio can keep your work only on a page whose address begins with https.');
  await button('Retry').click();
  await said('Studio can keep your work only on a page whose address begins with https.');
  expect(await page.locator('.series-list .card').count()).toBe(allSeries().length);
  expect(await page.locator('nav a[aria-current]').allTextContents()).toEqual(['Home']);
});
