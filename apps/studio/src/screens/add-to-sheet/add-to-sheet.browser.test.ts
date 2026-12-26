import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  add, bareSheet, button, LAPTOP, open, openForEachTest, other, page, PHONE, said, stepNames, stepsAre, store, storedWith,
} from '../../../tests/browser/builder-tab.js';
import { insecureStudio } from '../../../tests/browser/studio.js';
import { mine, poseText } from '../../../tests/store-documents.js';

openForEachTest();

const dialog = (): Locator => page.getByRole('dialog', { name: 'Add to sheet' });

const sheetNames = (): Promise<string[]> => dialog().locator('.object-name').allTextContents();

const plus = (name: string): Locator => page.getByRole('button', { name: `Add ${name} to a sheet`, exact: true });

const card = (name: string): Locator => page.locator('.index-card', { hasText: name });

const inMessage = (name: string): Locator => page.locator('.message').getByRole('button', { name });

/** A finger that rests on this element for so many milliseconds, and moves by so many pixels. */
const rest = async (on: Locator, time: number, moves = 0): Promise<void> => {
  await on.scrollIntoViewIfNeeded();
  const box = await on.boundingBox();
  if (box === null) throw new Error('nothing to touch');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  if (moves > 0) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + moves, y }] });
  await page.waitForTimeout(time);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.detach();
};

describe('the plus on a card', () => {
  it('puts the asana into the chosen sheet, the last one first, and Undo takes it out again', async () => {
    const old = await add(bareSheet('old', 'Old one', ['Standing', 'Floor']));
    await add(bareSheet('last', 'Last one'));
    await add(bareSheet('friday', 'From a friend'), 'received');
    await open('#/library');
    await plus('Corpse Pose').click();
    await dialog().getByText('Corpse Pose goes to the end of the sheet.').waitFor();
    await dialog().locator('.object-name').first().waitFor();
    expect(await sheetNames()).toEqual(['Last one', 'Old one']);
    await dialog().getByRole('button', { name: 'Old one' }).click();
    await said("Corpse Pose is in 'Old one'.");
    expect(await dialog().count()).toBe(0);
    expect(new URL(page.url()).hash).toBe('#/library');
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Add Corpse Pose to a sheet');
    expect((await store.read('sheet', 'old'))?.text).toMatch(/name: Floor\n\s+steps:\n\s+- { pose: savasana }/);
    await inMessage('Undo').click();
    await said("Corpse Pose is not in 'Old one' any more.");
    expect((await store.read('sheet', 'old'))?.text).toBe(old.text);
  });

  it('makes a new sheet, which opens from the message, and which Undo takes away', async () => {
    await open('#/library');
    await plus('Tree Pose').click();
    await dialog().getByText('You have no sheet yet. Tree Pose can be the first step of a new one.').waitFor();
    await dialog().getByRole('button', { name: 'New sheet' }).click();
    await said("Tree Pose is in 'New sheet'.");
    await inMessage('Undo').click();
    await said("'New sheet' is gone again.");
    expect((await store.list()).objects).toEqual([]);
    expect(await store.deleted()).toEqual([]);
    await plus('Tree Pose').click();
    await dialog().getByRole('button', { name: 'New sheet' }).click();
    await inMessage('Open').click();
    await stepsAre(1);
    expect(await stepNames()).toEqual(['1 + 2 Tree Pose']);
  });

  it('works for an own asana, which goes along whole', async () => {
    await add(poseText('my-tree', 'Tree of mine'));
    await add(bareSheet('new', 'Tuesday'));
    await open('#/library');
    await page.getByRole('searchbox').fill('tree of mine');
    await plus('Tree of mine').click();
    await dialog().getByRole('button', { name: 'Tuesday' }).click();
    await said("Tree of mine is in 'Tuesday'.");
    expect((await storedWith('new', 'my-tree')).text).toContain('shinL: 10');
  });

  it('changes nothing when the sheet has gone on meanwhile', async () => {
    const was = await add(bareSheet('new', 'Tuesday'));
    await open('#/library');
    await plus('Tree Pose').click();
    await dialog().getByRole('button', { name: 'Tuesday' }).click();
    await said("Tree Pose is in 'Tuesday'.");
    const now = await storedWith('new', 'vrksasana');
    await store.change([{ do: 'replace', was: now, ...mine(was.text.replace('Practice', 'Changed there')) }]);
    await inMessage('Undo').click();
    await said("'Tuesday' was changed in another tab meanwhile, so nothing was changed here.");
    expect((await store.read('sheet', 'new'))?.text).toContain('Changed there');
  });

  it('says why there are no sheets on a page without https', async () => {
    await page.goto(`${insecureStudio()}/#/library`);
    await plus('Tree Pose').click();
    await dialog().getByText('Studio can keep your work only on a page whose address begins with https.').waitFor();
    await dialog().getByRole('button', { name: 'Close' }).click();
    expect(await dialog().count()).toBe(0);
  });
});

describe('a finger that rests on a card', () => {
  it('opens the sheets, and lifting it neither follows the link nor picks a sheet', async () => {
    for (let n = 0; n < 12; n += 1) await add(bareSheet(`sheet-${n}`, `Sheet ${n}`));
    await open('#/library');
    await rest(card('Tree Pose').first(), 900);
    await dialog().locator('.object-name').nth(11).waitFor();
    await page.waitForTimeout(300);
    expect(new URL(page.url()).hash).toBe('#/library');
    expect(await page.locator('.message').count()).toBe(0);
    await dialog().getByRole('button', { name: 'Sheet 3', exact: true }).click();
    await said("Tree Pose is in 'Sheet 3'.");
  });

  it('that only taps opens the asana, and one that moves does nothing', async () => {
    await open('#/library');
    await rest(card('Tree Pose').first(), 900, 40);
    expect(await dialog().count()).toBe(0);
    expect(new URL(page.url()).hash).toBe('#/library');
    await rest(card('Tree Pose').first(), 50);
    await page.getByRole('heading', { level: 1, name: 'Tree Pose' }).waitFor();
    expect(await dialog().count()).toBe(0);
  });
});

describe('for every hand', () => {
  it('the plus is large enough, beside the link, and the message is in view above the dock', async () => {
    await add(bareSheet('new', 'Tuesday'));
    for (const size of [PHONE, LAPTOP]) {
      await page.setViewportSize(size);
      await open('#/library');
      await page.reload();
      const box = await plus('Tree Pose').boundingBox();
      expect([box?.width, box?.height]).toEqual([44, 44]);
      expect(await page.locator('a button').count()).toBe(0);
      await plus('Tree Pose').click();
      await dialog().getByRole('button', { name: 'Tuesday' }).click();
      await said("Tree Pose is in 'Tuesday'.");
      const undo = await inMessage('Undo').boundingBox();
      if (undo === null) throw new Error('no Undo');
      const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent, [undo.x + undo.width / 2, undo.y + undo.height - 2] as const);
      expect(hit).toBe('Undo');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    }
  });

  it('a keyboard is enough, and the second tab knows the new step at once', async () => {
    await add(bareSheet('new', 'Tuesday'));
    await other.goto(`${new URL(page.url() === 'about:blank' ? other.url() : page.url()).origin}/#/sheet/new`);
    await open('#/library');
    await plus('Tree Pose').focus();
    await page.keyboard.press('Enter');
    await dialog().getByRole('button', { name: 'Tuesday' }).focus();
    await page.keyboard.press('Enter');
    await said("Tree Pose is in 'Tuesday'.");
    await other.getByText('Tree Pose').first().waitFor();
    expect(await button('Close message').count()).toBe(1);
  });
});
