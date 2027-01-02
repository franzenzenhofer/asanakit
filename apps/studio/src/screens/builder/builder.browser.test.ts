import { beforeEach, describe, expect, it } from 'vitest';
import {
  add, bareSheet, button, closePicker, field, focusIsOn, LAPTOP, newSection, open, openForEachTest, page, PHONE, pick, said, sections, stepNames, stepsAre, store, storedWith, title,
} from '../../../tests/browser/builder-tab.js';
import { libraryHash, mixedSheetText, poseText } from '../../../tests/store-documents.js';

openForEachTest();

const NOBODY_HAS = `sha256:${'0'.repeat(64)}`;

const TWELVE = {
  Standing: ['Mountain Pose', 'Tree Pose', 'Warrior II', 'Extended Triangle'],
  Floor: ['Easy Pose', 'Bound Angle Pose', 'Cobra', 'Bridge Pose'],
  Rest: ['Child\'s Pose', 'Plough Pose', 'Fish Pose', 'Corpse Pose'],
};

describe('a sheet made from nothing', () => {
  it('on a phone gets its name, three sections and twelve steps, and is the same after a reload', async () => {
    await open('#/home');
    await button('New sheet').first().click();
    await field('Name of this sheet').fill('Tuesday beginners');
    await page.keyboard.press('Enter');
    await title('Tuesday beginners').waitFor();
    await button('Practice').click();
    await field('Name of this section').fill('Standing');
    await button('Standing').click();
    for (const [name, asanas] of Object.entries(TWELVE)) {
      if (name !== 'Standing') await newSection(name);
      await button('Add asanas').click();
      await pick(...asanas);
      await page.getByText('4 asanas added').waitFor();
      await closePicker();
    }
    await stepsAre(12);
    // The page is asked, because `page.url()` hears of a way back a moment later.
    await page.waitForFunction(() => location.hash.endsWith('/edit'));
    const id = /sheet\/(.+)\/edit$/.exec(await page.evaluate(() => location.hash))?.[1] ?? '';
    const { text } = await storedWith(id, /savasana/);
    const names = await stepNames();
    expect(text.match(/^name: (.+)$/m)?.[1]).toBe('Tuesday beginners');
    expect([...text.matchAll(/^ {2}- name: (.+)$/gm)].map(([, name]) => name)).toEqual(['Standing', 'Floor', 'Rest']);
    expect(text.match(/- { pose: /g)).toHaveLength(12);
    await page.reload();
    await stepsAre(12);
    expect(await stepNames()).toEqual(names);
    expect(await page.getByRole('heading', { level: 2 }).allTextContents()).toEqual(['Standing', 'Floor', 'Rest']);
    expect((await store.read('sheet', id))?.text).toBe(text);
    expect((await store.list()).objects).toHaveLength(1);
  }, 90_000);

  it('on a phone begins at the top of the screen, and its commands are at the end, also while it is short', async () => {
    await add(bareSheet('new', 'New sheet'));
    await open('#/sheet/new/edit');
    await button('Add asanas').waitFor();
    const [top, toolbar, bar] = await Promise.all(['.top-bar', '.toolbar', '.builder-bar'].map((part) => page.locator(part).boundingBox()));
    expect((toolbar?.y ?? Infinity) - (top?.height ?? 0)).toBeLessThan(40);
    expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBe(PHONE.height);
  });

  it('on a laptop shows every asana on its page as soon as it is added, to the chosen section', async () => {
    await page.setViewportSize(LAPTOP);
    await add(bareSheet('new', 'New sheet', ['Standing', 'Floor']));
    await open('#/sheet/new/edit');
    await pick('Corpse Pose');
    await field('Add to').selectOption({ label: 'Standing' });
    await pick('Tree Pose');
    const paper = page.getByRole('region', { name: 'Pages' });
    await paper.getByText(/Step 3, Corpse Pose/).waitFor({ state: 'attached' });
    expect(await paper.getByRole('heading').allTextContents()).toEqual(['Standing', 'Floor']);
    expect(await stepNames()).toEqual(['1 + 2 Tree Pose', '3 Corpse Pose']);
    expect((await storedWith('new', /vrksasana/)).text).toMatch(/- { pose: vrksasana, side: both }\n/);
  });
});

describe('the name', () => {
  beforeEach(async () => {
    await add(bareSheet('new', 'First name'));
    await open('#/sheet/new/edit');
    await field('Name of this sheet').waitFor();
  });

  it('is one step for undo, however many letters were typed', async () => {
    await field('Name of this sheet').click();
    await page.keyboard.type(' and more');
    await title('First name and more').waitFor();
    await expect.poll(() => page.title()).toBe('First name and more, edit sheet - asanakit Studio');
    await button('Undo').click();
    await title('First name').waitFor();
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
    await focusIsOn('Undo');
    await button('Redo').click();
    await title('First name and more').waitFor();
  });

  it('cannot be empty: the last one stays, and the field says so', async () => {
    await field('Name of this sheet').fill('   ');
    await page.getByText('A name cannot be empty, so the last one stays.').waitFor();
    await title('First name').waitFor();
    await page.keyboard.press('Enter');
    await focusIsOn('Rename');
    await button('Rename').click();
    expect(await field('Name of this sheet').inputValue()).toBe('First name');
    expect((await store.read('sheet', 'new'))?.text).toBe(bareSheet('new', 'First name'));
  });
});

describe('the figures in the list', () => {
  it.each([['phone', PHONE], ['laptop', LAPTOP]])('are 96 px large on a %s, and a name keeps its room beside them, or below with larger text', async (_, size) => {
    await page.setViewportSize(size);
    await open('#/sheet/hatha-beginner/edit');
    await stepsAre(18);
    const rows = page.locator('.builder-section .object-row');
    const boxOf = async (part: string): Promise<{ x: number; y: number; width: number; height: number }> => {
      const box = await rows.first().locator(part).boundingBox();
      if (box === null) throw new Error(`no ${part}`);
      return box;
    };
    await rows.first().locator('.figure-drawing > svg').waitFor();
    expect(await boxOf('.figure-drawing')).toMatchObject({ width: 96, height: 96 });
    const [cover, words] = [await boxOf('.object-cover'), await boxOf('.object-words')];
    expect(words.x).toBeGreaterThan(cover.x + cover.width);
    expect(words.width).toBeGreaterThanOrEqual(180);
    await page.evaluate(() => { document.documentElement.style.setProperty('font-size', '32px', 'important'); });
    await expect.poll(async () => (await boxOf('.object-words')).y).toBeGreaterThanOrEqual(cover.y + 96);
    expect((await boxOf('.object-words')).width).toBeGreaterThanOrEqual(320);
  });
});

describe('sections', () => {
  beforeEach(async () => {
    await add(mixedSheetText({ pin: await libraryHash('tadasana'), base: (await add(poseText('tree', 'Tree'))).hash }));
    await open('#/sheet/mixed/edit');
    await stepsAre(3);
  });

  it('are practised in rounds', async () => {
    await button('Practice').click();
    await button('More, Rounds').click();
    await button('More, Rounds').click();
    await button('Practice 3 rounds').waitFor();
    await storedWith('mixed', /repeat: 3/);
    await button('Less, Rounds').click();
    await button('Less, Rounds').click();
    await button('Practice').waitFor();
    expect(await button('Less, Rounds').getAttribute('aria-disabled')).toBe('true');
  });

  it('are removed with their steps, and Undo brings all of it back', async () => {
    await newSection('Rest');
    const before = (await storedWith('mixed', /Rest/)).text;
    await button('Practice').click();
    await button('Remove section').click();
    await said("'Practice' is removed with 3 steps.");
    expect(await sections().count()).toBe(1);
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Sections');
    await page.locator('.message').getByRole('button', { name: 'Undo' }).click();
    await stepsAre(3);
    expect(await page.locator('.message').count()).toBe(0);
    await page.waitForTimeout(500);
    expect((await store.read('sheet', 'mixed'))?.text).toBe(before);
  });

  it('that are empty say so, stay, and the last one can go too', async () => {
    await newSection('Later');
    await page.getByText('No asanas yet.').waitFor();
    expect((await storedWith('mixed', /Later/)).text).toMatch(/name: Later\n\s+steps: \[\]/);
    for (const name of ['Practice', 'Later']) {
      await button(name).click();
      await button('Remove section').click();
    }
    expect(await sections().count()).toBe(0);
    await button('Add asanas').click();
    await pick('Tree Pose');
    await closePicker();
    await button('Practice').waitFor();
    await stepsAre(1);
  });
});

describe('what a sheet can have', () => {
  it('a step whose asana is missing keeps its place, name and reason, and the page says what is missing', async () => {
    await add(mixedSheetText({ pin: NOBODY_HAS, base: (await add(poseText('tree', 'Tree'))).hash }));
    await open('#/sheet/mixed/edit');
    await stepsAre(3);
    expect(await stepNames()).toEqual(['1 Mountain Pose', '2 Palm', '3 Low tree']);
    expect(await page.locator('.step-missing').allTextContents()).toEqual([expect.stringContaining('The Library has another drawing of this asana')]);
    await page.setViewportSize(LAPTOP);
    await said('1 step of this sheet has no figure on this device, so its pages cannot be shown.');
    await pick('Tree Pose');
    await stepsAre(4);
    expect((await storedWith('mixed', /vrksasana/)).text).toContain(NOBODY_HAS);
  });

  it('a hundred sections and very long names fit on both screens', async () => {
    const long = 'Surya Namaskara with a very long name that goes on and on '.repeat(4).trim();
    await add(bareSheet('long', long, [`${'x'.repeat(200)}`, ...Array.from({ length: 98 }, (_, n) => `Section number ${n}`), "''"]));
    for (const size of [PHONE, LAPTOP]) {
      await page.setViewportSize(size);
      await open('#/sheet/long/edit');
      await title(long).waitFor();
      expect(await sections().count()).toBe(100);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    }
    await button('Section 100').click();
    await field('Name of this section').fill('Last');
    await button('Last').waitFor();
    await newSection('One more');
    await pick('Corpse Pose');
    const step = page.locator('.builder-section .object-row');
    await expect.poll(async () => (await step.boundingBox())?.y ?? Infinity).toBeLessThan(LAPTOP.height);
  });
});

describe('for every hand', () => {
  it('all commands are large enough for a finger, on both screens and with everything open', async () => {
    await add(bareSheet('new', 'New sheet', ['Standing', 'Floor']));
    for (const size of [PHONE, LAPTOP]) {
      await page.setViewportSize(size);
      await open('#/sheet/new/edit');
      await button('Standing').click();
      if (size === PHONE) await button('Add asanas').click();
      await page.locator('.pick').first().waitFor();
      const small = await page.locator('main :is(button, input:not([type="number"]), select, a)').evaluateAll((all) =>
        all.map((one) => ({ name: one.textContent, height: one.getBoundingClientRect().height })).filter(({ height }) => height < 44));
      expect(small).toEqual([]);
      if (size === PHONE) await closePicker();
      await page.reload();
    }
  });

  it('a keyboard is enough to add an asana and to name a section', async () => {
    await page.setViewportSize(LAPTOP);
    await add(bareSheet('new', 'New sheet'));
    await open('#/sheet/new/edit');
    await page.locator('.pick').first().waitFor();
    await page.getByRole('searchbox').focus();
    await page.keyboard.type('corpse');
    await page.waitForFunction(() => document.querySelectorAll('.pick').length === 1);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await stepsAre(1);
    await button('Practice').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.type('Rest');
    await page.keyboard.press('Enter');
    await button('Rest').waitFor();
    await focusIsOn('Rest');
  });
});
