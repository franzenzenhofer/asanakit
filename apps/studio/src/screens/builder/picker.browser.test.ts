import { beforeEach, describe, expect, it } from 'vitest';
import {
  add, bareSheet, button, closePicker, focusIsOn, open, openForEachTest, page, pick, stepsAre, store, storedWith, title,
} from '../../../tests/browser/builder-tab.js';
import { mine, poseText, variationText } from '../../../tests/store-documents.js';

openForEachTest();

describe('the picker on a phone', () => {
  beforeEach(async () => {
    await add(bareSheet('new', 'New sheet'));
    await open('#/sheet/new/edit');
    await button('Add asanas').click();
  });

  it('stays open, counts, takes back, and gives the focus back at the end', async () => {
    await pick('Tree Pose', 'Tree Pose');
    await page.getByText('2 asanas added').waitFor();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Undo' }).click();
    await page.getByText('1 asana added').waitFor();
    await closePicker();
    await focusIsOn('Add asanas');
    await stepsAre(1);
    expect(new URL(page.url()).hash).toBe('#/sheet/new/edit');
  });

  it('leaves the list where it was', async () => {
    await add(bareSheet('long', 'Long', Array.from({ length: 40 }, (_, n) => `Part ${n}`)));
    await open('#/sheet/long/edit');
    await button('Part 39').waitFor();
    const top = 1200;
    await page.evaluate((to) => window.scrollTo(0, to), top);
    // Playwright scrolls to what it clicks, also when it is in view at the end of the screen.
    await button('Add asanas').evaluate((command: HTMLElement) => {
      command.focus({ preventScroll: true });
      command.click();
    });
    await page.getByRole('dialog').waitFor();
    expect(await page.evaluate(() => window.scrollY)).toBe(top);
    await expect.poll(() => page.title()).toBe('Long, add asanas - asanakit Studio');
    await closePicker();
    await focusIsOn('Add asanas');
    await page.waitForFunction(() => location.hash.endsWith('/edit'));
    expect(await page.evaluate(() => window.scrollY)).toBe(top);
    await expect.poll(() => page.title()).toBe('Long, edit sheet - asanakit Studio');
  });

  it('lists the asanas in the order of the Library', async () => {
    const listed = await page.locator('.pick-name').allTextContents();
    await open('#/library');
    await page.locator('.index-card').first().waitFor();
    expect(listed.length).toBeGreaterThan(100);
    expect(listed).toEqual(await page.locator('.index-card .index-name').allTextContents());
  });

  it('is closed by Back and by Escape, and opened again by its address', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await page.goBack();
    await dialog.waitFor({ state: 'detached' });
    await button('Add asanas').click();
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await open('#/sheet/new/edit/add');
    await page.reload();
    await dialog.waitFor();
    await closePicker();
    await title('New sheet').waitFor();
  });

  it('offers the closest names when nothing is found', async () => {
    await page.getByRole('searchbox').fill('vrksna');
    await page.getByText('No asana has this name.').waitFor();
    await button('Vṛkṣāsana').click();
    await button('Add Tree Pose').waitFor();
  });

  it('has the asanas of the teacher first, and the sheet carries them with their base', async () => {
    const tree = await add(poseText('my-tree', 'Tree for Anna'));
    await store.change([{ do: 'add', ...mine(variationText('low', 'Low tree for Anna', { base: 'my-tree', hash: tree.hash })) }]);
    await page.getByRole('searchbox').fill('anna');
    await button('Add Tree for Anna, mine').click();
    await button('Add Low tree for Anna, mine').click();
    await page.getByText('2 asanas added').waitFor();
    const { text, bases } = await storedWith('new', /low/);
    expect(text).toMatch(/extends:\n\s+id: my-tree/);
    expect(bases).toEqual([expect.stringContaining('name: Tree for Anna')]);
    await page.reload();
    await stepsAre(2);
    expect(await page.locator('.step-missing').count()).toBe(0);
  });
});
