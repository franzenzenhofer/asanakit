import type { Locator } from 'playwright';
import { describe, expect, it, vi } from 'vitest';
import {
  add, button, field, fillDevice, LAPTOP, open, openChoose, openDetails, openForEachTest, openOnSmallDevice, other, page, PHONE, said, saveChanges, SAVED, store, title,
} from '../../../tests/browser/builder-tab.js';
import { askDatabase } from '../../../tests/browser/store-tab.js';
import { limitStorage } from '../../../tests/browser/studio.js';
import { titleIs } from '../../../tests/browser/window-title.js';
import { libraryHash, poseText, variationText } from '../../../tests/store-documents.js';
import type { StoredObject } from '../../store/record.js';

openForEachTest();

const LOW_PHONE = { width: 390, height: 700 };
const NAME = 'Name';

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
    expect(await whereIs('[data-prop=mat]')).toEqual(mat);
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
    expect(await page.getByRole('link', { name: 'View original' }).count()).toBe(0);
  });

  it('has no mark as it is in the Library, and says that it is a draft from the first change on', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await picture();
    expect(await page.locator('.editor-head .owner-mark').count()).toBe(0);
    await field(NAME).fill('Mine');
    await page.getByText('Not finished', { exact: true }).waitFor();
    expect(await page.getByRole('link', { name: 'View original' }).getAttribute('href')).toBe('#/asana/virabhadrasana-b');
  });
});

/** The list over the editor. */
const list = (): Locator => page.getByRole('dialog', { name: 'Save to' });
const draftNames = async (): Promise<readonly string[]> => (await store.drafts()).drafts.map(({ name }) => name);
const mirror = async (): Promise<void> => { await openChoose(); await button('Mirror left and right').click(); };
const goTo = (hash: string): Promise<void> => page.evaluate((to) => { location.hash = to; }, hash);

it('has the focus on its heading when it was opened, so a screen reader says what can be changed', async () => {
  await open('#/asana/virabhadrasana-b');
  await button('Edit').click();
  await title('Edit Warrior II').waitFor();
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe('Edit Warrior II');
});

describe('a change', () => {
  it('is a draft, and one step for Undo and Redo: the asana stays as it is stored', async () => {
    await addShort();
    await open('#/asana/short/edit');
    await field(NAME).fill('');
    await page.getByText('A name cannot be empty, so the last one stays.').waitFor();
    await field(NAME).pressSequentially('Hips');
    await page.keyboard.press('Enter');
    await title('Edit Hips').waitFor();
    await expect.poll(draftNames).toEqual(['Hips']);
    await titleIs(page, 'Hips, edit asana');
    await button('Undo').click();
    await title('Edit Short stance').waitFor();
    // What is again as it was is no draft.
    await expect.poll(draftNames).toEqual([]);
    await button('Redo').click();
    await expect.poll(draftNames).toEqual(['Hips']);
    expect(await button('Redo').getAttribute('aria-disabled')).toBe('true');
    expect(await storedName('short')).toBe('Short stance');
  });

  it('of an asana of the Library keeps the name and makes no asana, and opening alone makes no draft', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await title('Edit Warrior II').waitFor();
    await page.waitForTimeout(500);
    expect(await draftNames()).toEqual([]);
    await mirror();
    await expect.poll(draftNames).toEqual(['Warrior II']);
    expect((await store.list()).objects).toEqual([]);
    await addressIs('#/asana/virabhadrasana-b/edit');
  });

  it('can be discarded, and Undo brings it back', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await field(NAME).fill('Mine');
    await expect.poll(draftNames).toEqual(['Mine']);
    await button('Discard changes').click();
    await said('Changes discarded.');
    expect(await field(NAME).inputValue()).toBe('Warrior II');
    await expect.poll(draftNames).toEqual([]);
    await page.locator('.editor-messages').getByRole('button', { name: 'Undo' }).click();
    expect(await field(NAME).inputValue()).toBe('Mine');
    await expect.poll(draftNames).toEqual(['Mine']);
    expect(await page.getByText('Changes discarded.').count()).toBe(0);
  });

  it('that another tab has changed too is only on this page, until somebody says that it counts', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await field(NAME).fill('Mine');
    await expect.poll(draftNames).toEqual(['Mine']);
    const [was] = (await store.drafts()).drafts;
    if (was === undefined) throw new Error('no draft');
    await store.change([{ do: 'keep-draft', was, draft: { ...was, name: 'Theirs', changedAt: new Date().toISOString() } }]);
    await field(NAME).fill('Mine after all');
    await said('Another tab has changed this draft too. What you see here is only on this page.');
    expect(await draftNames()).toEqual(['Theirs']);
    await button('Keep this one').click();
    await page.locator('.message-error').waitFor({ state: 'detached' });
    await expect.poll(draftNames).toEqual(['Mine after all']);
  });

  it('that cannot be stored keeps the editor open, for Save and for every way out, until there is room', async () => {
    await openOnSmallDevice(1_000_000);
    await add(poseText('own', 'Own'));
    await fillDevice();
    await goTo('#/asana/own/edit');
    await field(NAME).fill('A longer name than before '.repeat(40));
    await button('Save').click();
    await said('Your last changes are only on this page. This device has no room left for Studio.');
    await addressIs('#/asana/own/edit');
    await goTo('#/home');
    await page.getByRole('heading', { level: 1, name: 'Home' }).waitFor();
    await addressIs('#/asana/own/edit');
    await said('Your last changes are only on this page');
    await limitStorage(page, 100_000_000);
    await button('Retry').click();
    await page.locator('.message-error').waitFor({ state: 'detached' });
    expect((await draftNames())[0]).toMatch(/^A longer name/);
  }, 60_000);
});

describe('leaving', () => {
  it.each([
    ['with Back', () => button('Back').click()], ['with Back of the browser', () => page.goBack().then(() => undefined)], ['for another page', () => goTo('#/asana/virabhadrasana-b')],
  ])('%s asks nothing, and the asana says "Continue editing"', async (_, leave) => {
    await open('#/asanas');
    await goTo('#/asana/virabhadrasana-b');
    await button('Edit').click();
    await field(NAME).fill('Mine');
    await leave();
    await title('Warrior II').waitFor();
    await button('Continue editing').click();
    await expect.poll(() => field(NAME).inputValue()).toBe('Mine');
    await button('Save').waitFor();
    expect(await draftNames()).toEqual(['Mine']);
  });

  it('with nothing changed leaves nothing behind', async () => {
    await open('#/asana/virabhadrasana-b');
    await button('Edit').click();
    await title('Edit Warrior II').waitFor();
    await button('Back').click();
    await button('Edit').waitFor();
    await addressIs('#/asana/virabhadrasana-b');
    expect(await draftNames()).toEqual([]);
  });

  it('in the moment of a change and coming back at once loses nothing', async () => {
    await add(poseText('own', 'Own'));
    await open('#/asana/own/edit');
    await field(NAME).fill('Quick');
    await page.evaluate(() => { location.hash = '#/home'; setTimeout(() => { location.hash = '#/asana/own/edit'; }, 20); });
    await page.waitForTimeout(500);
    await title('Edit Quick').waitFor();
    expect(await draftNames()).toEqual(['Quick']);
  });

  it('by loading the page again loses nothing', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await mirror();
    const own = await picture();
    await expect.poll(draftNames).toEqual(['Warrior II']);
    await page.reload();
    await button('Discard changes').waitFor();
    expect(await picture()).toBe(own);
  });
});

describe('Save', () => {
  it('opens the list with General ticked, and then the variation is shown with its message', async () => {
    await open('#/asanas');
    await goTo('#/asana/virabhadrasana-b');
    await button('Edit').click();
    await field(NAME).fill('Mine');
    await button('Save').click();
    await addressIs('#/asana/virabhadrasana-b/edit/save');
    await list().getByRole('heading', { name: 'Mine' }).waitFor();
    expect(await list().getByRole('checkbox', { name: 'General' }).isChecked()).toBe(true);
    await list().getByRole('button', { name: 'Save' }).click();
    await said('Saved to General.');
    await title('Mine').waitFor();
    await button(SAVED).waitFor();
    expect(await draftNames()).toEqual([]);
    const own = (await store.list()).objects.filter(({ kind }) => kind === 'pose');
    expect(own.map(({ name }) => name)).toEqual(['Mine']);
    await addressIs(`#/asana/${own[0]?.id ?? ''}`);
    await page.goBack();
    await title('Warrior II').waitFor();
    await button('Edit').waitFor();
    await page.goBack();
    await addressIs('#/asanas');
  });

  it('can be undone: the variation is a draft again, in the editor', async () => {
    await open('#/asana/virabhadrasana-b');
    await button('Edit').click();
    await field(NAME).fill('Mine');
    await saveChanges();
    await title('Mine').waitFor();
    await button('Undo').click();
    await addressIs('#/asana/virabhadrasana-b/edit');
    await said('Undone. Everything is as it was before.');
    expect(await field(NAME).inputValue()).toBe('Mine');
    expect((await store.list()).objects).toEqual([]);
    expect(await draftNames()).toEqual(['Mine']);
  });

  it('of an own variation leads back to its page, and nobody meets that twice', async () => {
    await addShort();
    await open('#/home');
    await goTo('#/asana/short');
    await button('Edit').click();
    await field(NAME).fill('Hips');
    await saveChanges();
    await addressIs('#/asana/short');
    await title('Hips').waitFor();
    expect(await storedName('short')).toBe('Hips');
    await button('Undo').click();
    await title('Short stance').waitFor();
    await button('Continue editing').waitFor();
    await page.goBack();
    await addressIs('#/home');
  });

  it('closed without a tap on Save leaves the draft as it was', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await field(NAME).fill('Mine');
    await button('Save').click();
    await list().getByRole('button', { name: 'Close' }).click();
    await addressIs('#/asana/virabhadrasana-b/edit');
    await button('Save').waitFor();
    expect(await draftNames()).toEqual(['Mine']);
    expect((await store.list()).objects).toEqual([]);
  });

  it('is there again in the list after the page was loaded again', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await field(NAME).fill('Mine');
    await button('Save').click();
    await list().waitFor();
    await page.reload();
    await list().getByRole('heading', { name: 'Mine' }).waitFor();
    await list().getByRole('button', { name: 'Save' }).click();
    await title('Mine').waitFor();
    await said('Saved to General.');
  });

  it('with nothing changed is the one of the page: one tap, and then it says Saved', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await button('Save').click();
    await said('Saved to General.');
    await button(SAVED).waitFor();
    await addressIs('#/asana/virabhadrasana-b/edit');
    await field(NAME).fill('Mine');
    await button('Save').waitFor();
  });

  it.each([PHONE, { width: 320, height: 640 }, LAPTOP])('and the draft move nothing when the first change is made, at %o', async (size) => {
    await page.setViewportSize(size);
    await open('#/asana/virabhadrasana-b/edit');
    await openChoose();
    await button('Save').waitFor();
    // On the page and not in the window: a low phone scrolls to what is tapped.
    const onPage = async (what: Locator): ReturnType<typeof boxOf> => {
      const box = await boxOf(what);
      return { ...box, y: box.y + await page.evaluate(() => scrollY) };
    };
    const [before, undo] = [await onPage(drawing()), await onPage(button('Undo'))];
    await button('Mirror left and right').click();
    await button('Discard changes').waitFor();
    expect(await onPage(drawing())).toEqual(before);
    expect(await onPage(button('Undo'))).toEqual(undo);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
});

it('ends with the reason when there is no such asana, or when it cannot be read', async () => {
  await open('#/asana/monday/edit');
  await page.getByText('This asana is not on this device.').waitFor();
  const bad = await add(poseText('bad', 'Bad'));
  await askDatabase(other, 'put', { ...bad, name: 'Another' });
  await open('#/asana/bad/edit');
  await said("Studio cannot read the asana 'Another'. It stays on this device as it is.");
  expect(await button('Save').count()).toBe(0);
});
