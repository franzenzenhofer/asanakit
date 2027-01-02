import { describe, expect, it } from 'vitest';
import {
  add, bareSheet, button, closePicker, field, fillDevice, firstChange, newSection, open, openForEachTest, openOnSmallDevice, other, page, pick, said, sections, stepsAre, store,
  storedWith, title,
} from '../../../tests/browser/builder-tab.js';
import { askDatabase } from '../../../tests/browser/store-tab.js';
import { limitStorage } from '../../../tests/browser/studio.js';
import { olderAsana } from '../../../tests/older-asana.js';
import { mine } from '../../../tests/store-documents.js';

openForEachTest();

describe('nothing is lost', () => {
  it('when somebody leaves within a moment, or comes back at once', async () => {
    await add(bareSheet('new', 'New sheet'));
    await open('#/sheet/new/edit');
    await field('Name of this sheet').fill('Quick');
    await page.evaluate(() => { location.hash = '#/home'; });
    await page.getByRole('link', { name: 'Quick' }).waitFor();
    await page.evaluate(() => { location.hash = '#/sheet/new/edit'; });
    await field('Name of this sheet').fill('Quicker');
    await page.evaluate(() => { location.hash = '#/home'; setTimeout(() => { location.hash = '#/sheet/new/edit'; }, 20); });
    await page.waitForTimeout(500);
    await title('Quicker').waitFor();
    expect((await storedWith('new', /Quicker/)).name).toBe('Quicker');
    expect((await store.list()).objects).toHaveLength(1);
  });

  it('when an asana waits for a drawing that is on its way: the window asks before it closes, and leaving stores it', async () => {
    const older = `{ id: ${olderAsana.id}, hash: '${olderAsana.hash}' }`;
    await page.route('**/revisions/*', (route) => route.abort('internetdisconnected'));
    await add(`asanakit: 4\nkind: sheet\nid: old\nname: Old\nsections: [{ name: A, steps: [{ pose: ${olderAsana.id} }] }]\nposes: [${older}]\n`);
    await open('#/sheet/old/edit');
    await stepsAre(1);
    let release = (): void => undefined;
    const isReleased = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/revisions/*', async (route) => {
      await isReleased;
      await route.abort('internetdisconnected');
    });
    await button('Add asanas').click();
    await page.getByRole('searchbox').fill('Tree Pose');
    await button('Add Tree Pose').first().click();
    const question = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    await (await question).dismiss();
    await page.evaluate(() => { location.hash = '#/home'; });
    release();
    await storedWith('old', 'pose: vrksasana');
  });

  it('when another tab changes the sheet: the work goes on in a sheet of its own, and the address follows', async () => {
    const was = await add(bareSheet('new', 'Tuesday'));
    await open('#/sheet/new/edit');
    await field('Name of this sheet').waitFor();
    await store.change([{ do: 'replace', was, ...mine(bareSheet('new', 'Changed there')) }]);
    await button('Add asanas').click();
    await pick('Tree Pose');
    await page.waitForFunction(() => !location.hash.startsWith('#/sheet/new/'));
    await closePicker();
    await said("'Tuesday' was changed in another tab. Your work goes on here in a sheet of its own, 'Tuesday (copy)'.");
    await stepsAre(1);
    // The page is asked, because `page.url()` hears of a way back a moment later.
    await page.waitForFunction(() => /^#\/sheet\/(?!new\/)[^/]+\/edit$/.test(location.hash));
    await button('Undo').click();
    await stepsAre(0);
    await button('Redo').click();
    await stepsAre(1);
    expect((await store.read('sheet', 'new'))?.name).toBe('Changed there');
    expect((await store.list()).objects).toHaveLength(2);
    await button('Close message').click();
    expect(await page.locator('.message').count()).toBe(0);
  });

  it('when the device is full: the sheet stays open, says why, and is stored after room was made', async () => {
    await openOnSmallDevice(1_000_000);
    await add(bareSheet('new', 'New sheet'));
    await fillDevice();
    await page.evaluate(() => { location.hash = '#/sheet/new/edit'; });
    await field('Name of this sheet').fill('A longer name than before '.repeat(40));
    await page.evaluate(() => { location.hash = '#/home'; });
    await said('Your last changes are only on this page. This device has no room left for Studio.');
    await page.waitForFunction(() => location.hash === '#/sheet/new/edit');
    await button('Preview').click();
    await page.waitForTimeout(300);
    expect(new URL(page.url()).hash).toBe('#/sheet/new/edit');
    await limitStorage(page, 100_000_000);
    await button('Retry').click();
    await page.locator('.message').waitFor({ state: 'detached' });
    expect((await store.read('sheet', 'new'))?.name).toMatch(/^A longer name/);
  }, 60_000);
});

describe('a sheet that is not the teacher\'s', () => {
  it('of the Library stays as it is: opening stores nothing, and the first change makes a copy', async () => {
    await open('#/sheet/hatha-beginner/edit');
    await stepsAre(18);
    await page.waitForTimeout(500);
    expect((await store.list()).objects).toEqual([]);
    await newSection('More');
    await page.waitForFunction(() => !location.hash.includes('hatha-beginner/'));
    const { objects: [copy], objects } = await store.list();
    expect(objects).toHaveLength(1);
    expect(copy).toMatchObject({ kind: 'sheet', origin: 'made-here' });
    expect(copy?.text).toContain('- id: hatha-beginner');
    await page.getByRole('link', { name: 'From Hatha Beginner Flow' }).waitFor();
    expect(await sections().count()).toBe(6);
  });

  it('of a series becomes "Your copy of" it with the first change, and a line says so at once', async () => {
    await open('#/sheet/hatha-beginner/edit');
    await title('Hatha Beginner Flow').waitFor();
    await page.getByText('A series of the Library. It stays as it is.').waitFor();
    await newSection('More');
    await title('Your copy of Hatha Beginner Flow').waitFor();
    await page.getByText('This is your copy.').waitFor();
    await button('Rename').click();
    await field('Name of this sheet').fill('Morning');
    await title('Morning').waitFor();
    await expect.poll(async () => (await store.list()).objects.map(({ name }) => name)).toEqual(['Morning']);
    await page.reload();
    await title('Morning').waitFor();
  });

  it('of a series has the same name on its pages as above them, before the first change and after it', async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open('#/sheet/hatha-beginner/edit');
    const onPaper = async (): Promise<string> => await page.locator('.paper-picture').first().textContent() ?? '';
    await expect.poll(onPaper).toContain('Hatha Beginner Flow');
    expect(await onPaper()).not.toContain('Your copy of');
    await newSection('More');
    await title('Your copy of Hatha Beginner Flow').waitFor();
    await expect.poll(onPaper).toContain('Your copy of Hatha Beginner Flow');
  });

  it('can be renamed before anything else, and a second copy of the series is called 2', async () => {
    const names = async (): Promise<readonly string[]> => (await store.list()).objects.map(({ name }) => name).toSorted();
    await open('#/sheet/hatha-beginner/edit');
    await newSection('More');
    await expect.poll(names).toEqual(['Your copy of Hatha Beginner Flow']);
    await open('#/home');
    await open('#/sheet/hatha-beginner/edit');
    await title('Hatha Beginner Flow').waitFor();
    await newSection('More');
    await expect.poll(names).toEqual(['Your copy of Hatha Beginner Flow', 'Your copy of Hatha Beginner Flow 2']);
    await open('#/home');
    await open('#/sheet/hatha-beginner/edit');
    await button('Rename').click();
    await field('Name of this sheet').fill('Evening');
    await title('Evening').waitFor();
    await expect.poll(names).toEqual(['Evening', 'Your copy of Hatha Beginner Flow', 'Your copy of Hatha Beginner Flow 2']);
  });

  it('stays where it was on the screen when its copy gets the address, and keeps its name in the title of the window', async () => {
    await open('#/sheet/hatha-beginner/edit');
    await button('Floor').click();
    await button('More, Rounds').scrollIntoViewIfNeeded();
    await button('More, Rounds').click();
    // Safari gives a tapped button no focus.
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(300);
    await page.waitForFunction(() => !location.hash.includes('hatha-beginner/'));
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await expect.poll(() => page.title()).toBe(`${await page.getByRole('heading', { level: 1 }).textContent() ?? ''}, edit sheet - asanakit Studio`);
    await button('Floor 2 rounds').waitFor();
  });

  it('is opened here by Edit, which says what the first change does until that is made', async () => {
    const received = await add(bareSheet('friday', 'Friday'), 'received');
    await open('#/sheet/friday');
    await button('Edit').click();
    await firstChange().waitFor();
    expect(new URL(page.url()).hash).toBe('#/sheet/friday/edit');
    expect(await store.list()).toMatchObject({ objects: [{ id: 'friday' }] });
    // The field for the name is open from the start, because nothing is in this sheet.
    await field('Name of this sheet').fill('My Friday');
    await expect.poll(() => firstChange().count()).toBe(0);
    await page.getByRole('link', { name: 'From Friday' }).waitFor();
    await button('Undo').click();
    expect(await firstChange().count()).toBe(0);
    await button('Redo').click();
    await page.waitForTimeout(500);
    expect(await store.read('sheet', 'friday')).toEqual(received);
    expect((await store.list()).objects.map(({ name }) => name).sort()).toEqual(['Friday', 'My Friday']);
  });

  it('leads with Back to its page, and after a change to the copy', async () => {
    await open('#/sheet/hatha-beginner');
    await button('Edit').click();
    await title('Hatha Beginner Flow').waitFor();
    await page.getByText('A series of the Library. It stays as it is.').waitFor();
    await button('Back').click();
    await page.waitForFunction(() => location.hash === '#/sheet/hatha-beginner');
    await button('Edit').click();
    await newSection('More');
    await button('Back').click();
    await page.waitForFunction(() => /^#\/sheet\/your-copy-of-hatha-beginner-flow-[a-z2-9]{5}$/.test(location.hash));
    await page.getByRole('heading', { name: 'Your copy of Hatha Beginner Flow' }).waitFor();
    expect((await store.list()).objects).toHaveLength(1);
  });
});

describe('the way there', () => {
  it('goes on to the pages, and Back leads to the same sheet', async () => {
    await open('#/sheet/hatha-beginner/edit');
    await button('Preview').click();
    await title('Print preview').waitFor();
    expect(new URL(page.url()).hash).toBe('#/sheet/hatha-beginner/print');
    await page.locator('.paper').first().waitFor();
    await button('Back').click();
    await stepsAre(18);
    await newSection('More');
    await button('Preview').click();
    await title('Print preview').waitFor();
    await page.locator('.paper').first().waitFor();
    const [copy] = (await store.list()).objects;
    expect(new URL(page.url()).hash).toBe(`#/sheet/${copy?.id ?? ''}/print`);
  });

  it.each([['of the Library', 'hatha-beginner', 5], ['of the teacher', 'new', 1]])('goes on to the pages of a sheet %s in the moment after a change, and back', async (_, id, count) => {
    await add(bareSheet('new', 'New sheet'));
    await open(`#/sheet/${id}/edit`);
    await sections().nth(count - 1).waitFor();
    const seen = page.getByText('is not on this device').waitFor({ timeout: 3000 }).then(() => 'seen', () => 'never');
    await page.evaluate(() => {
      const press = (name: string): void => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === name)?.click();
      press('New section');
      press('Preview');
    });
    await title('Print preview').waitFor();
    expect(await seen).toBe('never');
    const stored = (await store.list()).objects.find(({ text }) => text.includes('name: New section'));
    expect(new URL(page.url()).hash).toBe(`#/sheet/${stored?.id ?? ''}/print`);
    expect(stored?.id === 'new').toBe(id === 'new');
    await button('Back').click();
    await page.getByRole('heading', { level: 2, name: 'New section' }).waitFor();
    expect(new URL(page.url()).hash).toBe(`#/sheet/${stored?.id ?? ''}/edit`);
  });

  it('hands on what was changed a moment ago, over the builder, which is there again afterwards', async () => {
    await open('#/sheet/hatha-beginner/edit');
    await stepsAre(18);
    const dialog = page.getByRole('dialog', { name: 'Share' });
    await button('Share').click();
    await dialog.getByRole('heading', { name: 'What is included' }).waitFor();
    expect(new URL(page.url()).hash).toBe('#/sheet/hatha-beginner/edit/share');
    expect((await store.list()).objects).toEqual([]);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await newSection('Later today');
    await page.evaluate(() => {
      const press = (name: string): void => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === name)?.click();
      press('New section');
      press('Share');
    });
    await dialog.getByRole('heading', { name: 'What is included' }).waitFor();
    const [copy] = (await store.list()).objects;
    expect(copy?.text).toContain('name: Later today');
    expect(copy?.text).toContain('name: New section');
    expect(new URL(page.url()).hash).toBe(`#/sheet/${copy?.id ?? ''}/edit/share`);
    await page.goBack();
    await dialog.waitFor({ state: 'detached' });
    await page.getByRole('heading', { level: 2, name: 'New section' }).waitFor();
    await expect.poll(() => new URL(page.url()).hash).toBe(`#/sheet/${copy?.id ?? ''}/edit`);
    await open(`#/sheet/${copy?.id ?? ''}/edit/share`);
    await page.reload();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await dialog.waitFor({ state: 'detached' });
    await expect.poll(() => new URL(page.url()).hash).toBe(`#/sheet/${copy?.id ?? ''}/edit`);
  });

  it('leads from the view of an own sheet, also from one without steps', async () => {
    await add(bareSheet('new', 'New sheet'));
    await open('#/sheet/new');
    await page.getByText('This sheet has no steps yet.').waitFor();
    await button('Edit').click();
    await field('Name of this sheet').waitFor();
    expect(new URL(page.url()).hash).toBe('#/sheet/new/edit');
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('H1');
    await button('Back').click();
    await button('Edit').waitFor();
  });

  it('leads from one sheet to another, and each keeps what was done to it', async () => {
    await add(bareSheet('one', 'One'));
    await add(bareSheet('two', 'Two'));
    await open('#/sheet/one/edit');
    await field('Name of this sheet').fill('One more');
    await open('#/sheet/two/edit');
    await title('Two').waitFor();
    await newSection('Rest');
    await page.goBack();
    await title('One more').waitFor();
    expect(await sections().count()).toBe(1);
    expect((await storedWith('two', /Rest/)).name).toBe('Two');
    expect((await store.list()).objects).toHaveLength(2);
  });

  it('ends with the reason when there is no such sheet, or when it cannot be read', async () => {
    await open('#/sheet/monday/edit');
    await page.getByText('This sheet is not on this device.').waitFor();
    const bad = await add(bareSheet('bad', 'Bad'));
    await askDatabase(other, 'put', { ...bad, name: 'Another' });
    await open('#/sheet/bad/edit');
    await said("Studio cannot read the sheet 'Another'. It stays on this device as it is.");
    expect(await button('Add asanas').count()).toBe(0);
  });
});
