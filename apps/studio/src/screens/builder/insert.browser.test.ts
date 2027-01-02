import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  add, bareSheet, button, field, focusIsOn, LAPTOP, open, openForEachTest, page, PHONE, pickerIsGone, said, sections, stepNames, stepsAre, store, storedWith,
} from '../../../tests/browser/builder-tab.js';
import { olderAsana } from '../../../tests/older-asana.js';
import { bundledText, libraryHash } from '../../../tests/store-documents.js';

openForEachTest();

const TREE = bundledText('vrksasana');

/** A variation that each sheet carries itself, always with the id "low". */
const low = async (name: string, knee: number): Promise<string> =>
  `  - { id: low, name: ${name}, extends: { id: vrksasana, hash: "${await libraryHash('vrksasana')}" }, figure: { joints: { shinL: ${knee}, shinR: ${knee} } } }\n`;

const pin = async (id: string, hash?: string): Promise<string> => `  - { id: ${id}, hash: "${hash ?? await libraryHash(id)}" }\n`;

const sheet = (id: string, name: string, body: string, poses: string): string =>
  `asanakit: 4\nkind: sheet\nid: ${id}\nname: ${name}\nsections:\n${body}poses:\n${poses}`;

const addTuesday = async (): Promise<string> => (await add(sheet('tuesday', 'Tuesday beginners',
  '  - name: Standing\n    steps:\n      - { pose: low, side: both, count: 5 }\n      - { pose: savasana }\n  - name: Floor\n    steps: [{ pose: savasana, seconds: 300 }]\n',
  `${await low('Low tree', 10)}${await pin('savasana')}`))).text;

const addThursday = async (): Promise<string> => (await add(sheet('thursday', 'Thursday slow',
  '  - name: Hips\n    repeat: 2\n    steps:\n      - { pose: low, side: left, note: Slowly }\n      - { pose: tadasana }\n  - name: Rest\n    steps: [{ pose: savasana, seconds: 60 }]\n',
  `${await low('High tree', 80)}${await pin('tadasana')}${await pin('savasana')}`))).text;

const dialog = (): Locator => page.getByRole('dialog');
const box = (name: string): Locator => dialog().getByRole('checkbox', { name, exact: true });
/** By its label, which covers the whole row of a step. */
const tick = (name: string): Promise<void> => dialog().locator('.check-row').filter({ has: page.getByRole('checkbox', { name, exact: true }) }).click();
const insertButton = (): Locator => dialog().getByRole('button', { name: 'Insert', exact: true });
const isMixed = (name: string): Promise<boolean> => box(name).evaluate((one: HTMLInputElement) => one.indeterminate);

const openBuilder = async (id: string, steps: number): Promise<void> => {
  await open(`#/sheet/${id}/edit`);
  await page.locator('.builder').waitFor();
  await stepsAre(steps);
};

const choose = async (name: string): Promise<void> => {
  await button('Insert from a sheet').click();
  await dialog().getByRole('button', { name, exact: true }).click();
  await dialog().getByRole('heading', { name: `Insert from ${name}` }).waitFor();
  await box('The whole sheet').waitFor();
};

const insert = async (): Promise<void> => {
  await insertButton().click();
  await pickerIsGone();
};

const names = (): Promise<string[]> => page.locator('.builder-section .section-name').allTextContents();

/**
 * The figures of the list as they are drawn. One far from the screen waits until somebody comes near. The id of the asana is
 * left out: that is what an insertion may change.
 */
const drawnFigures = async (): Promise<string[]> => {
  const figures: string[] = [];
  for (const figure of await page.locator('.builder-section .object-cover .figure-drawing').all()) {
    await figure.scrollIntoViewIfNeeded();
    await figure.locator('svg').waitFor();
    figures.push((await figure.innerHTML()).replace(/ data-pose="[^"]*"/, ''));
  }
  return figures;
};

const textIs = (text: string): Promise<void> => expect.poll(async () => (await store.read('sheet', 'tuesday'))?.text).toBe(text);

describe('merging two sheets', () => {
  it('that have different asanas under one id draws each as it was, and says where the sections come from', async () => {
    await addTuesday();
    await addThursday();
    await openBuilder('thursday', 3);
    await page.getByRole('heading', { level: 1, name: 'Thursday slow' }).waitFor();
    const theirs = await drawnFigures();
    await openBuilder('tuesday', 3);
    await page.getByRole('heading', { level: 1, name: 'Tuesday beginners' }).waitFor();
    const mine = await drawnFigures();
    // The same id, and two drawings.
    expect(mine[0]).not.toBe(theirs[0]);

    await choose('Thursday slow');
    await tick('The whole sheet');
    await dialog().getByText('2 sections with 3 asanas chosen.').waitFor();
    await insert();
    await said("'Hips' and 'Rest' are now in this sheet, from 'Thursday slow'.");
    await stepsAre(6);
    expect(await names()).toEqual(['Standing', 'Floor', 'Hips', 'Rest']);
    expect(await stepNames()).toEqual(['1 + 2 Low tree', '3 Corpse Pose', '4 Corpse Pose', '5 High tree', '6 Mountain Pose', '7 Corpse Pose']);
    expect(await drawnFigures()).toEqual([...mine, ...theirs]);

    const { text, bases } = await storedWith('tuesday', /low-2/);
    expect(text).toContain('name: Tuesday beginners');
    expect(text).toContain('note: Slowly');
    expect(bases).toEqual([TREE]);
    // Also when the sheet is read from the store again.
    await page.reload();
    await stepsAre(6);
    expect(await drawnFigures()).toEqual([...mine, ...theirs]);
  });

  it('is taken back by one Undo, letter by letter', async () => {
    const before = await addTuesday();
    await addThursday();
    await openBuilder('tuesday', 3);
    await choose('Thursday slow');
    await tick('The whole sheet');
    await insert();
    await storedWith('tuesday', /low-2/);
    await page.locator('.message').getByRole('button', { name: 'Undo' }).click();
    await stepsAre(3);
    await textIs(before);
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
  });
});

describe('the line under a section', () => {
  it('leads to the sheet it was taken from, as long as this device has that', async () => {
    await addTuesday();
    await addThursday();
    await openBuilder('tuesday', 3);
    await choose('Thursday slow');
    await tick('Rest');
    await insert();
    const link = sections().nth(2).getByRole('link', { name: 'From Thursday slow' });
    await link.click();
    await page.getByRole('heading', { level: 1, name: 'Thursday slow' }).waitFor();
    await page.goBack();
    await stepsAre(4);
    await link.waitFor();
    await store.change([{ do: 'remove', was: await storedWith('thursday', 'Hips') }]);
    await link.waitFor({ state: 'detached' });
    expect(await sections().nth(2).locator('.section-from').textContent()).toBe('From Thursday slow');
  });
});

describe('taking some of a sheet', () => {
  it('takes the ticked steps to the chosen place, and what is not ticked stays out', async () => {
    await addTuesday();
    await addThursday();
    await openBuilder('tuesday', 3);
    await choose('Thursday slow');
    expect(await insertButton().isDisabled()).toBe(true);
    await tick('3 Corpse Pose');
    expect(await box('Rest').isChecked()).toBe(true);
    await tick('Rest');
    await tick('2 Mountain Pose');
    expect([await isMixed('Hips'), await isMixed('The whole sheet'), await box('Rest').isChecked()]).toEqual([true, true, false]);
    await field('Where it goes').selectOption('After Standing');
    await insert();
    await said("'Hips' is now in this sheet, from 'Thursday slow'.");
    expect(await names()).toEqual(['Standing', 'Hips', 'Floor']);
    expect(await stepNames()).toEqual(['1 + 2 Low tree', '3 Corpse Pose', '4 Mountain Pose', '5 Corpse Pose']);
    const { text } = await storedWith('tuesday', /tadasana/);
    expect(text).not.toContain('low-2');
    expect(text).toContain('repeat: 2');
  });

  it('shows the first section that came, also in a long sheet', async () => {
    await addThursday();
    await add(bareSheet('long', 'Long', Array.from({ length: 40 }, (_, n) => `Part ${n}`)));
    await open('#/sheet/long/edit');
    await button('Part 39').waitFor();
    await choose('Thursday slow');
    await tick('The whole sheet');
    await insert();
    await expect.poll(() => sections().nth(40).evaluate((one) => {
      const { top } = one.getBoundingClientRect();
      return top >= 0 && top < window.innerHeight;
    })).toBe(true);
  });

  it('is there for a sheet of the Library, and for one that was received', async () => {
    await addTuesday();
    await add(bareSheet('from-ada', 'From Ada', ['Balance']), 'received');
    await openBuilder('tuesday', 3);
    await button('Insert from a sheet').click();
    await dialog().getByText('Shared with you').waitFor();
    const offered = await dialog().locator('.object-name').allTextContents();
    expect(offered[0]).toBe('From Ada');
    expect(offered).toContain('Hatha Beginner Flow');
    // Nothing is taken from the sheet itself.
    expect(offered).not.toContain('Tuesday beginners');
    await dialog().getByRole('button', { name: 'From Ada', exact: true }).click();
    await box('Balance').waitFor();
    await button('Choose another sheet').click();
    await dialog().getByRole('heading', { name: 'Insert from a sheet' }).waitFor();
    await dialog().getByRole('searchbox').fill('hatha');
    await dialog().getByRole('button', { name: 'Hatha Beginner Flow', exact: true }).click();
    const part = dialog().locator('.parts > section').first();
    const name = await part.getAttribute('aria-label');
    await part.locator('.part-head .check-row').click();
    await insert();
    await page.getByRole('link', { name: 'From Hatha Beginner Flow' }).waitFor();
    expect((await names())[2]).toBe(name);
  });
});

describe('a drawing from before a change', () => {
  it('that cannot be fetched is said, no other one takes its place, and Retry brings it', async () => {
    await add(sheet('older', 'Older', '  - { name: Before, steps: [{ pose: halasana }] }\n', await pin('halasana', olderAsana.hash)));
    await add(sheet('newer', 'Newer', '  - { name: Now, steps: [{ pose: halasana }] }\n', await pin('halasana')));
    const isDrawing = (url: URL): boolean => url.pathname.includes(olderAsana.hash.replace('sha256:', ''));
    await page.route(isDrawing, (route) => route.abort());
    await openBuilder('newer', 1);
    await choose('Older');
    await dialog().locator('.step-missing').waitFor();
    await tick('The whole sheet');
    await insertButton().click();
    await dialog().getByRole('alert').getByText(/Nothing was inserted/).waitFor();
    expect(await names()).toEqual(['Now']);
    await page.unroute(isDrawing);
    await dialog().getByRole('button', { name: 'Retry' }).click();
    await pickerIsGone();
    await stepsAre(2);
    expect(await page.locator('.step-missing').count()).toBe(0);
    const [now, before] = await drawnFigures();
    expect(now).not.toBe(before);
    expect((await storedWith('newer', /halasana-2/)).text).toContain(olderAsana.hash);
  });
});

describe('a sheet without a step', () => {
  it('starts from a ready sheet with all of it, and its empty section goes', async () => {
    await add(bareSheet('new', 'New sheet'));
    await open('#/sheet/new/edit');
    await button('Start from a ready sheet').click();
    await dialog().getByRole('button', { name: 'Hatha Beginner Flow', exact: true }).click();
    await box('The whole sheet').waitFor();
    expect(await box('The whole sheet').isChecked()).toBe(true);
    // There is only one place in an empty sheet.
    expect(await field('Where it goes').count()).toBe(0);
    await insert();
    await stepsAre(18);
    expect(await names()).not.toContain('Practice');
    expect(await button('Start from a ready sheet').count()).toBe(0);
    await page.locator('.message').getByRole('button', { name: 'Undo' }).click();
    await stepsAre(0);
    expect(await names()).toEqual(['Practice']);
  });
});

describe('the dialog', () => {
  it('is closed by Back and by Escape, gives the focus back, and has an address', async () => {
    const before = await addTuesday();
    await openBuilder('tuesday', 3);
    await button('Insert from a sheet').click();
    await dialog().waitFor();
    expect(new URL(page.url()).hash).toBe('#/sheet/tuesday/edit/insert');
    await page.goBack();
    await pickerIsGone();
    await choose('Hatha Beginner Flow');
    await page.keyboard.press('Escape');
    await pickerIsGone();
    await focusIsOn('Insert from a sheet');
    await page.waitForFunction(() => location.hash === '#/sheet/tuesday/edit');
    await open('#/sheet/tuesday/edit/insert');
    await page.reload();
    await dialog().waitFor();
    await page.keyboard.press('Escape');
    await pickerIsGone();
    await page.waitForFunction(() => location.hash === '#/sheet/tuesday/edit');
    await textIs(before);
  });

  it('works with the keys alone', async () => {
    await addTuesday();
    await addThursday();
    await openBuilder('tuesday', 3);
    await button('Insert from a sheet').focus();
    await page.keyboard.press('Enter');
    await dialog().getByRole('button', { name: 'Thursday slow', exact: true }).focus();
    await page.keyboard.press('Enter');
    await box('Rest').focus();
    await page.keyboard.press('Space');
    await insertButton().focus();
    await page.keyboard.press('Enter');
    await pickerIsGone();
    await focusIsOn('Insert from a sheet');
    expect(await names()).toEqual(['Standing', 'Floor', 'Rest']);
  });

  it('keeps what was ticked when another tab changes that sheet meanwhile', async () => {
    await addTuesday();
    await addThursday();
    await openBuilder('tuesday', 3);
    await choose('Thursday slow');
    await tick('Rest');
    const was = await storedWith('thursday', 'Hips');
    await store.change([{ do: 'replace', was, text: was.text.replace('name: Rest', 'name: Other'), origin: 'made-here', bases: [TREE] }]);
    await insert();
    expect(await names()).toEqual(['Standing', 'Floor', 'Rest']);
  });
});

it('a sheet of the Library gets the parts in a copy, which goes on under its own address', async () => {
  await addThursday();
  await openBuilder('hatha-beginner', 18);
  await choose('Thursday slow');
  await tick('Rest');
  await insert();
  await stepsAre(19);
  await page.waitForFunction(() => /^#\/sheet\/(?!hatha-beginner\/)[^/]+\/edit$/.test(location.hash));
  await page.reload();
  await stepsAre(19);
});

it('fits on every screen', async () => {
  await addTuesday();
  await addThursday();
  for (const size of [PHONE, { width: 320, height: 640 }, LAPTOP]) {
    await page.setViewportSize(size);
    await open('#/sheet/tuesday/edit');
    await page.reload();
    await stepsAre(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    await choose('Thursday slow');
    await tick('Hips');
    const small = await dialog().locator(':is(button, .check-row, select)').evaluateAll((all) =>
      all.map((one) => ({ name: one.textContent, box: one.getBoundingClientRect() })).filter(({ box: { width, height } }) => height < 44 || width < 44).map(({ name }) => name));
    expect(small).toEqual([]);
    expect(await dialog().locator('.dialog-body').evaluate((body) => body.scrollWidth - body.clientWidth)).toBe(0);
    await page.keyboard.press('Escape');
    await pickerIsGone();
  }
});
