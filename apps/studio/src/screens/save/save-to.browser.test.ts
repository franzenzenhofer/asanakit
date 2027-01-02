import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import { add, bareSheet, button, open, openForEachTest, other, page, said, SAVED, store } from '../../../tests/browser/builder-tab.js';
import { askDatabase } from '../../../tests/browser/store-tab.js';
import { daySheet, stance, STANCE } from '../../../tests/save-documents.js';
import type { StoredObject } from '../../store/record.js';

openForEachTest();

const TREE = '#/asana/vrksasana';
const MINE = '#/asana/stance-k7q2m';

const list = (): Locator => page.getByRole('dialog', { name: 'Save to' });

const box = (name: string | RegExp): Locator => list().getByRole('checkbox', { name });

const newName = (): Locator => list().getByRole('textbox', { name: 'Name of the new sheet' });

const save = (): Promise<void> => list().getByRole('button', { name: 'Save', exact: true }).click();

const textOf = async (id: string): Promise<string | undefined> => (await store.read('sheet', id))?.text;

const named = async (name: string): Promise<StoredObject | undefined> => (await store.list()).objects.find((object) => object.name === name);

/** The rows from top to bottom, without what stands below their names. */
const boxes = (): Promise<string[]> => list().locator(':is(.check-row, .save-new)').evaluateAll((all) => all.map((one) => {
  if (one.matches('.save-new')) return 'New sheet';
  const note = one.querySelector('.radio-note')?.textContent ?? '';
  return (one.textContent ?? '').slice(0, (one.textContent ?? '').length - note.length);
}));

describe('ticks', () => {
  it('in three sheets go in with one Save, and one Undo takes all of them back', async () => {
    const before = await Promise.all(['tuesday', 'thursday', 'sunday'].map((id) => add(bareSheet(id, `On ${id}`))));
    await open(`${TREE}/save`);
    await box('General').uncheck();
    for (const { name } of before) await box(name).check();
    await save();
    await page.getByText(/^Saved to On \w+ and 2 more$/).waitFor();
    for (const { id } of before) expect(await textOf(id)).toContain('pose: vrksasana');
    await button('Undo').click();
    await said('Undone');
    expect(await Promise.all(before.map(({ id }) => textOf(id)))).toEqual(before.map(({ text }) => text));
  });

  it('taken from the last sheet leave the variation among the asanas of the teacher', async () => {
    const { text } = await add(stance(10));
    await add(await daySheet('tuesday', [STANCE, 'pose: savasana']));
    await open(MINE);
    await button(SAVED).click();
    await box('tuesday').uncheck();
    await save();
    await said('Taken out of tuesday');
    await button('Save').waitFor();
    expect(await textOf('tuesday')).not.toContain('stance-k7q2m');
    expect((await store.read('pose', 'stance-k7q2m'))?.text).toBe(text);
    await open('#/home/asanas');
    await page.getByText('Short stance').first().waitFor();
  });

  it('stand at each step where a sheet has the asana several times, and only the one that is taken goes', async () => {
    await add(await daySheet('tuesday', ['pose: vrksasana, side: left', 'pose: savasana', 'pose: vrksasana, side: right, note: Look up']));
    await open(`${TREE}/save`);
    const group = list().getByRole('group', { name: 'tuesday' });
    await group.waitFor();
    expect(await group.getByRole('checkbox').count()).toBe(2);
    await group.getByRole('checkbox', { name: 'Step 3, with your note' }).uncheck();
    await save();
    await expect.poll(() => textOf('tuesday')).not.toContain('Look up');
    expect(await textOf('tuesday')).toContain('side: left');
  });

  it('say what they replace, and do it only when somebody ticks them', async () => {
    await add(stance(40));
    await add(await daySheet('tuesday', ['pose: savasana', `${STANCE}, count: 5`]));
    await open(`${MINE}/save`);
    await list().getByText('Replaces Short stance, step 2').waitFor();
    expect(await box('tuesday').isChecked()).toBe(false);
    await box('tuesday').check();
    await box('General').uncheck();
    await save();
    await said('Saved to tuesday');
    expect(await textOf('tuesday')).toMatch(/shinL: 40/);
    expect(await textOf('tuesday')).toContain('count: 5');
  });

  it('that are as they were store nothing and say nothing', async () => {
    await add(await daySheet('tuesday', ['pose: vrksasana']));
    await open(TREE);
    const before = await store.read('sheet', 'tuesday');
    await button(SAVED).click();
    await save();
    await list().waitFor({ state: 'detached' });
    expect(await page.locator('.message').count()).toBe(0);
    expect(await store.read('sheet', 'tuesday')).toEqual(before);
  });
});

describe('a new sheet', () => {
  it('is ticked by its name, in place of General, and has the asana in it', async () => {
    await open(`${TREE}/save`);
    expect(await box('General').isChecked()).toBe(true);
    await newName().fill('Evening');
    expect([await box('New sheet').isChecked(), await box('General').isChecked()]).toEqual([true, false]);
    await save();
    await said('Saved to Evening');
    expect((await named('Evening'))?.text).toContain('pose: vrksasana');
    expect(await textOf('general')).toBeUndefined();
    await button('Undo').click();
    await said('Undone');
    expect(await store.refs()).toEqual([]);
  });

  it('gives General its tick back when the name is gone, and leaves the one that was set by hand', async () => {
    await open(`${TREE}/save`);
    await newName().fill('E');
    await newName().fill('');
    expect([await box('New sheet').count(), await box('General').isChecked()]).toEqual([0, true]);
    await box('General').uncheck();
    await box('General').check();
    await newName().fill('Evening');
    expect(await box('General').isChecked()).toBe(true);
    await save();
    await said('Saved to Evening and 1 more');
  });

  it('does not take an asana out of General where it is already', async () => {
    await add(await daySheet('general', ['pose: vrksasana']));
    await open(`${TREE}/save`);
    await box('general').waitFor();
    await newName().fill('Evening');
    expect(await box('general').isChecked()).toBe(true);
  });

  it('has a plus that leads into its name, and a tick only once it has one', async () => {
    await open(`${TREE}/save`);
    await list().locator('.save-plus').click();
    await expect.poll(() => newName().evaluate((one) => one === document.activeElement)).toBe(true);
    expect(await box('New sheet').count()).toBe(0);
    await newName().fill('   ');
    expect([await box('New sheet').count(), await box('General').isChecked()]).toEqual([0, true]);
  });

  it('is saved by the key "done" of the keyboard too', async () => {
    await open(`${TREE}/save`);
    await newName().fill('Evening');
    await newName().press('Enter');
    await said('Saved to Evening');
  });
});

describe('from a bundled series', () => {
  it('its copy can be ticked, is made with the Save, and is not offered any more when it is there', async () => {
    await open('#/sheet/hatha-beginner');
    await page.getByRole('link', { name: /Mountain Pose/ }).first().click();
    await button('Save').waitFor();
    await button('Save').click();
    await button(SAVED).click();
    await list().getByText('Makes your copy of the series').waitFor();
    expect((await boxes()).slice(0, 3)).toEqual(['General', 'Your copy of Hatha Beginner Flow', 'New sheet']);
    await box(/^Your copy of/).check();
    await save();
    await said('Saved to your copy of Hatha Beginner Flow');
    const copy = await named('Your copy of Hatha Beginner Flow');
    expect(copy?.text).toContain('id: hatha-beginner');
    await button(SAVED).click();
    expect(await list().getByText('Makes your copy of the series').count()).toBe(0);
  });

  it('there is no copy for an asana that was opened from somewhere else', async () => {
    await open(`${TREE}/save`);
    await box('General').waitFor();
    expect(await boxes()).toEqual(['General', 'New sheet']);
  });
});

describe('a way through Settings', () => {
  const thereAndBack = async (): Promise<void> => {
    await page.evaluate(() => { location.hash = '#/settings'; });
    await page.getByRole('heading', { level: 1, name: 'Settings' }).waitFor();
    await page.goBack();
    await list().waitFor();
  };

  it('leaves the ticks and the name of the new sheet as they were, and a Save ends them', async () => {
    await add(bareSheet('tuesday', 'Tuesday'));
    await open(TREE);
    await button('Save').click();
    await button(SAVED).click();
    await box('Tuesday').check();
    await newName().fill('Evening');
    await thereAndBack();
    await box('Tuesday').waitFor();
    expect([await box('Tuesday').isChecked(), await box('New sheet').isChecked(), await newName().inputValue()]).toEqual([true, true, 'Evening']);
    await save();
    await said('Saved to Evening and 1 more');
    await button(SAVED).click();
    await box('Evening').waitFor();
    expect([await box('New sheet').count(), await newName().inputValue()]).toEqual([0, '']);
  });

  it('leaves the copy of the series in the list, with its tick', async () => {
    await open('#/sheet/hatha-beginner');
    await page.getByRole('link', { name: /Mountain Pose/ }).first().click();
    await button('Save').click();
    await button(SAVED).click();
    await box(/^Your copy of/).check();
    await thereAndBack();
    await box(/^Your copy of/).waitFor();
    expect(await box(/^Your copy of/).isChecked()).toBe(true);
    await save();
    await said('Saved to your copy of Hatha Beginner Flow');
  });
});

describe('leaving it', () => {
  const unsaved = async (leave: () => Promise<unknown>): Promise<void> => {
    await open(TREE);
    await open(`${TREE}/save`);
    await newName().fill('Evening');
    await leave();
    await list().waitFor({ state: 'detached' });
    expect(await store.refs()).toEqual([]);
  };

  it.each<[string, () => Promise<unknown>]>([
    ['Close', () => list().getByRole('button', { name: 'Close' }).click()],
    ['Escape', () => page.keyboard.press('Escape')],
    ['a tap beside it', () => page.mouse.click(20, 20)],
    ['Back', () => page.goBack()],
  ])('by %s drops what was not saved', async (_, leave) => {
    await unsaved(leave);
  });

  it('does not happen when a finger only lets go beside it', async () => {
    await open(`${TREE}/save`);
    const field = await newName().boundingBox();
    if (field === null) throw new Error('The field is not on the page.');
    await page.mouse.move(field.x + 40, field.y + 10);
    await page.mouse.down();
    await page.mouse.move(20, 20);
    await page.mouse.up();
    expect(await list().isVisible()).toBe(true);
  });
});

describe('many sheets', () => {
  it('have a search from 8 on, and what it hides keeps its tick', async () => {
    for (let n = 1; n <= 7; n += 1) await add(bareSheet(`s-${n}`, `Class ${n}`));
    await open(`${TREE}/save`);
    await box('Class 7').waitFor();
    expect(await list().getByRole('searchbox').count()).toBe(0);
    await add(bareSheet('s-8', 'Évening'));
    await list().getByRole('searchbox').waitFor();
    await box('Class 3').check();
    await list().getByRole('searchbox').fill('evening');
    await box('Class 3').waitFor({ state: 'detached' });
    expect(await boxes()).toEqual(['General', 'New sheet', 'Évening']);
    await list().getByRole('searchbox').fill('zzz');
    await list().getByText('No sheet of this name', { exact: true }).waitFor();
    await save();
    await said('Saved to General and 1 more');
    expect(await textOf('s-3')).toContain('vrksasana');
  });

  it('begin with the one that was opened last', async () => {
    for (const id of ['one', 'two', 'three']) await add(bareSheet(id, id));
    for (const id of ['three', 'one']) {
      await open(`#/sheet/${id}`);
      await page.getByRole('heading', { level: 1, name: id }).waitFor();
      await expect.poll(() => askDatabase(other, 'get', id, 'recent')).toBeDefined();
    }
    await open(`${TREE}/save`);
    await box('two').waitFor();
    expect(await boxes()).toEqual(['General', 'New sheet', 'one', 'three', 'two']);
  });
});

it('two sheets of one name say when they were changed, and another one does not', async () => {
  await add(bareSheet('one', 'Tuesday'));
  await add(bareSheet('two', 'Tuesday'));
  await add(bareSheet('friday', 'Friday'));
  await open(`${TREE}/save`);
  await box('Friday').waitFor();
  const words = await list().locator('.check-row').allTextContents();
  expect(words.filter((one) => one.startsWith('Tuesday')).map((one) => one.replace(/\d\d:\d\d$/, 'hh:mm'))).toEqual(['TuesdayChanged today at hh:mm', 'TuesdayChanged today at hh:mm']);
  expect(words).toContain('Friday');
});

describe('a sheet that is changed in another tab', () => {
  it('while the list is open is read again, and the ticks stay', async () => {
    const was = await add(bareSheet('tuesday', 'Tuesday'));
    await open(`${TREE}/save`);
    await box('Tuesday').check();
    await store.change([{ do: 'replace', was, text: was.text.replace('Tuesday', 'Wednesday'), origin: 'made-here' }]);
    await box('Wednesday').waitFor();
    expect(await box('Wednesday').isChecked()).toBe(true);
  });

  it('a moment before Save stops all of it: nothing is written, one line says so, and the next Save does it', async () => {
    const was = await add(bareSheet('tuesday', 'Tuesday'));
    await add(bareSheet('sunday', 'Sunday'));
    await open(`${TREE}/save`);
    await box('Tuesday').check();
    await box('Sunday').check();
    // Written past the store, so this tab has not heard of it.
    await askDatabase(other, 'put', { ...was, text: `${was.text}description: Changed there\n` });
    await save();
    await list().getByText("'Tuesday' was changed in another tab meanwhile, so nothing was changed here.").waitFor();
    expect([await textOf('sunday'), await textOf('general')]).toEqual([expect.not.stringContaining('vrksasana'), undefined]);
    expect([await box('Tuesday').isChecked(), await box('Sunday').isChecked()]).toEqual([true, true]);
    await list().getByRole('button', { name: 'Try again' }).click();
    await page.getByText(/^Saved to General and 2 more$/).waitFor();
    expect(await textOf('tuesday')).toContain('Changed there');
  });
});
