import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  add, button, field, focusIsOn, LAPTOP, open, openForEachTest, page, PHONE, said, saveChanges, stepNames, stepsAre, store, title,
} from '../../../tests/browser/builder-tab.js';
import { libraryHash, poseText } from '../../../tests/store-documents.js';

openForEachTest();

interface Flow {
  readonly id?: string;
  readonly steps?: readonly string[];
  /** Entries of the list besides those of the Library. */
  readonly carried?: readonly string[];
  readonly more?: string;
}

const TREE = '{ pose: vrksasana, count: 5, side: left, note: Look at one point }';

/** Mountain, the tree that the tests change, and Corpse. */
const flow = async ({ id = 'flow', steps = [TREE], carried = [], more = '' }: Flow = {}): Promise<string> => {
  const all = ['{ pose: tadasana }', ...steps, '{ pose: savasana, seconds: 300 }'];
  const pins = await Promise.all(['tadasana', 'vrksasana', 'savasana'].filter((pose) => all.some((step) => step.includes(pose)))
    .map(async (pose) => `{ id: ${pose}, hash: ${await libraryHash(pose)} }`));
  return `asanakit: 4\nkind: sheet\nid: ${id}\nname: Flow\nsections:\n  - name: Standing\n    steps:\n${all.map((step) => `      - ${step}\n`).join('')}`
    + `${more}poses:\n${[...pins, ...carried].map((entry) => `  - ${entry}\n`).join('')}`;
};

const MINE = '{ id: mine, name: My tree, figure: { joints: { shinL: 10 } } }';
const EDIT = 'Edit this asana';

const row = (at: number): Locator => page.locator('.builder-section .object-name').nth(at);
const list = (): Locator => page.getByRole('dialog', { name: 'Save to' });
const tick = (name: string): Locator => list().getByRole('checkbox', { name });
const textOf = async (id: string): Promise<string | undefined> => (await store.read('sheet', id))?.text;

const openFlow = async (steps = 3): Promise<void> => {
  await open('#/sheet/flow/edit');
  await stepsAre(steps);
};

/** Opens the asana of this row, and gives it another name. */
const changeAt = async (at: number, name: string, command = EDIT): Promise<void> => {
  await row(at).click();
  await button(command).click();
  await field('Name').fill(name);
};

describe('an asana that is changed from a step of an own sheet', () => {
  it('is ticked for that step, and Save changes this step and nothing else', async () => {
    const steps = ['{ pose: vrksasana, count: 5, side: left, note: Look at one point }', '{ pose: vrksasana, side: right }'];
    const other = await add(await flow({ id: 'other', steps }));
    await add(await flow({ steps }));
    await openFlow(4);
    await changeAt(1, 'Low tree');
    await page.getByText('Not finished', { exact: true }).waitFor();
    expect(await textOf('flow')).not.toContain('Low tree');
    await button('Save').click();
    await tick('General').waitFor();
    const ticked = await list().getByRole('checkbox', { checked: true }).evaluateAll((all) => all.map((one) => one.closest('label')?.textContent));
    expect(ticked).toHaveLength(1);
    expect(ticked[0]).toMatch(/step 2/);
    expect(await tick('General').isChecked()).toBe(false);
    await list().getByRole('button', { name: 'Save' }).click();
    await said('Saved to Flow.');
    await title('Low tree').waitFor();
    await page.goBack();
    await stepsAre(4);
    expect(await stepNames()).toEqual(['1 Mountain Pose', '2 Low tree', '3 Tree Pose', '4 Corpse Pose']);
    expect(await textOf('flow')).toMatch(/\{ pose: tree-pose-[a-z2-9]{5}, count: 5, side: left, note: Look at one point \}/);
    expect(await store.read('sheet', 'other')).toEqual(other);
    await focusIsOn(EDIT);
  });

  it('leaves the sheet and the asana as they are until then, and the step says "Continue editing"', async () => {
    await add(poseText('mine', 'My tree'));
    const { text, hash } = await add(await flow({ steps: ['{ pose: mine }'], carried: [MINE] }));
    const asana = await store.read('pose', 'mine');
    await openFlow();
    await changeAt(1, 'My low tree');
    await button('Back').click();
    await button('Continue editing').waitFor();
    await focusIsOn('Continue editing');
    expect(await store.read('sheet', 'flow')).toMatchObject({ text, hash });
    expect(await store.read('pose', 'mine')).toEqual(asana);
    await button('Continue editing').click();
    await title('Edit My low tree').waitFor();
    await page.reload();
    await title('Edit My low tree').waitFor();
    await open('#/asana/mine');
    // The draft belongs to the step, and the page of the asana has its own.
    await button('Edit').waitFor();
  });

  it('is found again when its step was moved', async () => {
    await add(await flow());
    await openFlow();
    await changeAt(1, 'Low tree');
    await button('Back').click();
    await button('Continue editing').waitFor();
    await page.locator('.step-details summary').click();
    await button('Move up').click();
    await expect.poll(stepNames).toEqual(['1 Tree Pose', '2 Mountain Pose', '3 Corpse Pose']);
    await button('Continue editing').click();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/sheet/flow/edit/asana/1-1');
    await title('Edit Low tree').waitFor();
    await saveChanges();
    await page.goBack();
    await expect.poll(stepNames).toEqual(['1 Low tree', '2 Mountain Pose', '3 Corpse Pose']);
    expect((await store.drafts()).drafts).toEqual([]);
  });

  it('with Undo after the Save is a draft again, and the sheet is as it was letter by letter', async () => {
    const { text } = await add(await flow());
    await openFlow();
    await changeAt(1, 'Low tree');
    await saveChanges();
    await title('Low tree').waitFor();
    await button('Undo').click();
    await title('Edit Low tree').waitFor();
    expect(await textOf('flow')).toBe(text);
    expect((await store.list()).objects.map(({ id }) => id)).toEqual(['flow']);
  });

  it('is not changed by a look: nothing is stored, and a name typed back leaves no trace', async () => {
    const { text, hash } = await add(await flow());
    await openFlow();
    await changeAt(1, 'Low');
    await field('Name').fill('Tree Pose');
    await page.keyboard.press('Enter');
    await button('Back').click();
    await focusIsOn(EDIT);
    expect(await store.read('sheet', 'flow')).toMatchObject({ text, hash });
    expect((await store.drafts()).drafts).toEqual([]);
  });
});

it('of a series of the Library goes to General, or to a copy of the series that the Save makes', async () => {
  await open('#/sheet/hatha-beginner/edit');
  await page.locator('.builder-section .object-row').first().waitFor();
  await changeAt(0, 'My first asana');
  await button('Save').click();
  await tick('General').waitFor();
  expect(await tick('General').isChecked()).toBe(true);
  await list().getByRole('checkbox', { name: /Your copy of Hatha Beginner Flow/ }).first().check();
  await list().getByRole('button', { name: 'Save' }).click();
  await title('My first asana').waitFor();
  const sheets = (await store.list()).objects.filter(({ kind }) => kind === 'sheet');
  expect(sheets.map(({ name }) => name).toSorted()).toEqual(['General', 'Your copy of Hatha Beginner Flow']);
  for (const { text } of sheets) expect(text).toContain('My first asana');
});

describe('"Only in this sheet"', () => {
  it('stands at the step that has such an asana, and leads to "Save to my asanas"', async () => {
    const { text } = await add(await flow({ steps: ['{ pose: mine }'], carried: [MINE] }));
    await openFlow();
    await expect.poll(() => page.locator('.object-row', { has: page.locator('.step-scope') }).locator('.object-name').allTextContents()).toEqual(['2 My tree']);
    await row(1).click();
    await button('Only in this sheet').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByText("'My tree' is only in this sheet, at step 2.").waitFor();
    await dialog.getByRole('button', { name: 'Save to my asanas' }).click();
    await dialog.getByText("'My tree' is in My work now.").waitFor();
    await page.keyboard.press('Escape');
    await button('Only in this sheet').waitFor({ state: 'detached' });
    expect(await store.read('pose', 'mine')).toMatchObject({ name: 'My tree', origin: 'made-here' });
    expect(await textOf('flow')).toBe(text);
  });
});

it('an address of a step that is not there says so, and leads to the sheet', async () => {
  await add(await flow());
  await open('#/sheet/flow/edit/asana/4-1');
  await page.getByText('This sheet has no asana to change at this step.').waitFor();
  await page.getByRole('link', { name: 'Open the sheet' }).click();
  await title('Flow').waitFor();
});

it('a step without a figure offers no change', async () => {
  await add((await flow()).replace(await libraryHash('vrksasana'), `sha256:${'a'.repeat(64)}`));
  await openFlow();
  await page.locator('.step-missing').waitFor();
  await row(1).click();
  await button('Swap').waitFor();
  expect(await button(EDIT).count()).toBe(0);
});

it('fits on every screen', async () => {
  await add(await flow());
  for (const size of [PHONE, { width: 320, height: 640 }, LAPTOP]) {
    await page.setViewportSize(size);
    await open('#/sheet/flow/edit/asana/1-2');
    await page.reload();
    await page.locator('.editor-stage .figure-drawing svg').waitFor();
    const small = await page.locator('.editor :is(button, a, .control, label:has(input))').evaluateAll((all) =>
      all.map((one) => ({ name: one.textContent, box: one.getBoundingClientRect() })).filter(({ box }) => box.height < 44 || box.width < 44).map(({ name }) => name));
    expect(small).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
});

describe('a draft that was begun at a step, on Home', () => {
  const draft = (): Locator => page.locator('.object-card', { hasText: /Not finished|Changed today/ }).getByRole('link');

  it('goes on at that step, and Save changes the step', async () => {
    await add(await flow());
    await openFlow();
    await changeAt(1, 'Low tree');
    await button('Back').click();
    await button('Continue editing').waitFor();
    await open('#/home');
    expect(await draft().textContent()).toBe('Low tree');
    await draft().click();
    await title('Edit Low tree').waitFor();
    expect(await page.evaluate(() => location.hash)).toBe('#/sheet/flow/edit/asana/1-2');
    await saveChanges();
    await said('Saved to Flow.');
    expect(await textOf('flow')).toContain('Low tree');
    await open('#/home');
    await page.getByRole('link', { name: 'Flow', exact: true }).waitFor();
    expect(await draft().count()).toBe(0);
  });

  it('goes on at that step when it was moved meanwhile', async () => {
    await add(await flow());
    await openFlow();
    await changeAt(1, 'Low tree');
    await button('Back').click();
    await button('Continue editing').waitFor();
    await page.locator('.step-details summary').click();
    await button('Move up').click();
    await expect.poll(stepNames).toEqual(['1 Tree Pose', '2 Mountain Pose', '3 Corpse Pose']);
    await open('#/home');
    await draft().click();
    await title('Edit Low tree').waitFor();
    await saveChanges();
    await said('Saved to Flow.');
    await open('#/sheet/flow/edit');
    await expect.poll(stepNames).toEqual(['1 Low tree', '2 Mountain Pose', '3 Corpse Pose']);
  });

  const leaveDraft = async (): Promise<void> => {
    await openFlow();
    await changeAt(1, 'Low tree');
    await button('Back').click();
    await button('Continue editing').waitFor();
  };

  /** From Home into General, which has the asana then. */
  const saveFromHome = async (): Promise<string> => {
    await open('#/home');
    await draft().click();
    await title('Edit Low tree').waitFor();
    expect(await page.evaluate(() => location.hash)).toMatch(/^#\/asana\//);
    await page.reload();
    await title('Edit Low tree').waitFor();
    await button('Save').click();
    await tick('General').waitFor();
    expect(await list().getByRole('checkbox', { checked: true }).count()).toBe(1);
    expect(await tick('General').isChecked()).toBe(true);
    await list().getByRole('button', { name: 'Save' }).click();
    await said('Saved to General.');
    await title('Low tree').waitFor();
    expect((await store.drafts()).drafts).toEqual([]);
    return await textOf('general') ?? '';
  };

  it('is an asana of its own when its step was taken out of the sheet', async () => {
    const was = await add(await flow());
    await leaveDraft();
    await store.change([{ do: 'replace', was, origin: 'made-here', text: await flow({ steps: [] }) }]);
    expect(await saveFromHome()).toContain('Low tree');
    await page.getByRole('link', { name: 'View original' }).waitFor();
    expect(await textOf('flow')).not.toContain('Low tree');
  });

  it('is an asana of its own when its sheet was deleted', async () => {
    const was = await add(await flow());
    await leaveDraft();
    await store.change([{ do: 'remove', was }]);
    expect(await saveFromHome()).toContain('Low tree');
    await page.getByRole('link', { name: 'View original' }).waitFor();
  });

  it('has all of an asana that was in the deleted sheet alone', async () => {
    const was = await add(await flow({ steps: ['{ pose: mine }'], carried: [MINE] }));
    await leaveDraft();
    await store.change([{ do: 'remove', was }]);
    const text = await saveFromHome();
    expect(text).toContain('Low tree');
    expect(text).toContain('shinL: 10');
  });

  it('can be saved as it was before when its changes are discarded and its sheet is gone', async () => {
    const was = await add(await flow({ steps: ['{ pose: mine }'], carried: [MINE] }));
    await leaveDraft();
    await store.change([{ do: 'remove', was }]);
    await open('#/home');
    await draft().click();
    await button('Discard changes').click();
    await said('Changes discarded.');
    await button('Save').click();
    await said('Saved to General.');
    expect(await textOf('general')).toContain('name: My tree');
  });
});
