import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  add, button, field, focusIsOn, LAPTOP, open, openDetails, openForEachTest, page, PHONE, stepNames, stepsAre, store, storedWith, title,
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

const TREE = '{ pose: vrksasana, side: left, count: 5, note: Look at one point }';

/** Mountain, the tree that the tests change, and Corpse. */
const flow = async ({ id = 'flow', steps = [TREE], carried = [], more = '' }: Flow = {}): Promise<string> => {
  const all = ['{ pose: tadasana }', ...steps, '{ pose: savasana, seconds: 300 }'];
  const pins = await Promise.all(['tadasana', 'vrksasana', 'savasana'].filter((pose) => all.some((step) => step.includes(pose)))
    .map(async (pose) => `{ id: ${pose}, hash: ${await libraryHash(pose)} }`));
  return `asanakit: 3\nkind: sheet\nid: ${id}\nname: Flow\nsections:\n  - name: Standing\n    steps:\n${all.map((step) => `      - ${step}\n`).join('')}`
    + `${more}poses:\n${[...pins, ...carried].map((entry) => `  - ${entry}\n`).join('')}`;
};

const MINE = '{ id: mine, name: My tree, figure: { joints: { shinL: 10 } } }';

const row = (at: number): Locator => page.locator('.builder-section .object-name').nth(at);

const openFlow = async (steps = 3): Promise<void> => {
  await open('#/sheet/flow/edit');
  await stepsAre(steps);
};

const changeAt = async (at: number): Promise<void> => {
  await row(at).click();
  await button('Change this asana').click();
  await openDetails();
};

const call = async (name: string): Promise<void> => {
  await field('Name of this asana').fill(name);
  await page.keyboard.press('Enter');
  await title(name).waitFor();
};

const scope = (text: string): Promise<void> => page.locator('.scope', { hasText: text }).waitFor();
const done = async (steps = 3): Promise<void> => {
  await button('Done').click();
  await stepsAre(steps);
};
const undoIsAtLimit = (): Promise<string | null> => button('Undo').getAttribute('aria-disabled');
const textOf = async (id: string): Promise<string | undefined> => (await store.read('sheet', id))?.text;

describe('an asana that is changed inside a sheet', () => {
  it('is changed in this sheet only: another sheet with the same asana keeps its hash, and so does My work', async () => {
    await add(poseText('mine', 'My tree'));
    const steps = ['{ pose: mine, count: 5, note: Look at one point }'];
    const other = await add(await flow({ id: 'other', steps, carried: [MINE] }));
    await add(await flow({ steps, carried: [MINE] }));
    const asana = await store.read('pose', 'mine');
    await openFlow();
    await changeAt(1);
    await scope('Only in this sheet, at step 2. The asana in My work stays as it is.');
    await call('My low tree');
    await done();
    expect(await stepNames()).toEqual(['1 Mountain Pose', '2 My low tree', '3 Corpse Pose']);
    const { text } = await storedWith('flow', /name: My low tree/);
    expect(text).toMatch(/\{ pose: my-tree-[a-z2-9]{5}, count: 5, note: Look at one point \}/);
    expect(text).toMatch(/extends:\n\s+id: mine/);
    expect(await store.read('sheet', 'other')).toEqual(other);
    expect(await store.read('pose', 'mine')).toEqual(asana);
    expect((await store.refs()).filter(({ kind }) => kind === 'pose').map(({ id }) => id)).toEqual(['mine']);
  });

  it('is changed at the other steps too when the teacher says so, and one Undo takes that back', async () => {
    await add(await flow({ steps: [TREE, '{ pose: vrksasana, side: right }', '{ pose: vrksasana, side: both }'] }));
    await openFlow(5);
    await changeAt(1);
    const also = page.getByRole('checkbox', { name: 'Also at steps 3, 4 and 5' });
    expect(await also.isChecked()).toBe(false);
    await call('Low tree');
    await scope('Only in this sheet, at step 2.');
    await also.check();
    await scope('Only in this sheet, at steps 2, 3, 4 and 5.');
    expect((await storedWith('flow', /name: Low tree/)).text.match(/pose: tree-pose-/g)).toHaveLength(3);
    await button('Undo').click();
    await expect.poll(() => also.isChecked()).toBe(false);
    await done(5);
    expect(await stepNames()).toEqual(['1 Mountain Pose', '2 Low tree', '3 Tree Pose', '4 + 5 Tree Pose', '6 Corpse Pose']);
  });

  it('can be said to count for the other steps before anything is changed', async () => {
    await add(await flow({ steps: [TREE, '{ pose: vrksasana, side: right }'] }));
    await openFlow(4);
    await changeAt(1);
    await page.getByRole('checkbox', { name: 'Also at step 3' }).check();
    expect(await undoIsAtLimit()).toBe('true');
    await call('Low tree');
    await done(4);
    expect(await stepNames()).toEqual(['1 Mountain Pose', '2 Low tree', '3 Low tree', '4 Corpse Pose']);
    expect((await storedWith('flow', /Low tree/)).text).not.toContain('id: vrksasana, hash');
  });

  it('belongs to the undo of the sheet, and the editor goes back no further than to where it was opened', async () => {
    const { text } = await add(await flow());
    await openFlow();
    await row(1).click();
    await button('More, Hold').click();
    await button('Change this asana').click();
    await openDetails();
    expect(await undoIsAtLimit()).toBe('true');
    await call('Low tree');
    await call('Lower tree');
    await button('Undo').click();
    await title('Low tree').waitFor();
    await button('Undo').click();
    await title('Tree Pose').waitFor();
    expect(await undoIsAtLimit()).toBe('true');
    await button('Redo').click();
    await title('Low tree').waitFor();
    await done();
    await button('Undo').click();
    await button('Undo').click();
    await expect.poll(() => textOf('flow')).toBe(text);
  });

  it('is not changed by a look: nothing is stored, and a name typed back leaves no trace', async () => {
    const { text, hash } = await add(await flow());
    await openFlow();
    await changeAt(1);
    await field('Name of this asana').fill('Low');
    await field('Name of this asana').fill('Tree Pose');
    await page.keyboard.press('Enter');
    expect(await undoIsAtLimit()).toBe('true');
    await done();
    await focusIsOn('Change this asana');
    expect(await store.read('sheet', 'flow')).toMatchObject({ text, hash });
    expect(await page.locator('.step-scope').count()).toBe(0);
  });

  it('is found by its address after the page was loaded again, and changed further under the same id', async () => {
    await add(await flow());
    await openFlow();
    await changeAt(1);
    await call('Low tree');
    const [id] = /tree-pose-[a-z2-9]{5}/.exec((await storedWith('flow', /Low tree/)).text) ?? [];
    await page.reload();
    await title('Low tree').waitFor();
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/sheet/flow/edit/asana/1-2');
    await openDetails();
    await call('Lower tree');
    const { text } = await storedWith('flow', /Lower tree/);
    expect(text.match(/tree-pose-[a-z2-9]{5}/g)).toEqual([id, id]);
    await done();
  });

  it('of a sheet of the Library is changed in a copy of the sheet, and the address goes along', async () => {
    await open('#/sheet/hatha-beginner/edit');
    await page.locator('.builder-section .object-row').first().waitFor();
    await changeAt(0);
    await call('My first asana');
    await page.waitForFunction(() => /^#\/sheet\/(?!hatha-beginner\/).+\/edit\/asana\/1-1$/.test(location.hash));
    await button('Done').click();
    await page.locator('.builder-section .object-name', { hasText: 'My first asana' }).waitFor();
    await expect.poll(() => page.evaluate(() => location.hash)).toMatch(/^#\/sheet\/hatha-.+\/edit$/);
  });
});

describe('"Only in this sheet"', () => {
  const only = (): Locator => button('Only in this sheet');

  it('stands at the step that has such an asana, and leads to "Save to my asanas"', async () => {
    await add(await flow());
    await openFlow();
    await changeAt(1);
    await call('Low tree');
    await done();
    await focusIsOn('Change this asana');
    const { text } = await storedWith('flow', /Low tree/);
    await only().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByText("'Low tree' is only in this sheet, at step 2.").waitFor();
    await dialog.getByRole('button', { name: 'Save to my asanas' }).click();
    await dialog.getByText("'Low tree' is in My work now.").waitFor();
    await page.keyboard.press('Escape');
    await only().waitFor({ state: 'detached' });
    const [asana] = (await store.refs()).filter(({ kind }) => kind === 'pose');
    expect(text).toContain(`pose: ${asana?.id}`);
    expect(await store.read('pose', asana?.id ?? '')).toMatchObject({ name: 'Low tree', origin: 'made-here' });
    expect(await textOf('flow')).toBe(text);
    // It is an asana of My work now, so the next change here leaves that one alone.
    await button('Change this asana').click();
    await scope('The asana in My work stays as it is.');
  });

  it('is said in the row while the step is shut', async () => {
    await add(await flow());
    await openFlow();
    await changeAt(1);
    await call('Low tree');
    await done();
    await row(1).click();
    expect(await page.locator('.object-row', { has: page.locator('.step-scope') }).locator('.object-name').allTextContents()).toEqual(['2 Low tree']);
  });
});

it('an address of a step that is not there says so, and leads to the sheet', async () => {
  await add(await flow());
  await open('#/sheet/flow/edit/asana/4-1');
  await page.getByText('This sheet has no step at this place.').waitFor();
  await page.getByRole('link', { name: 'Open the sheet' }).click();
  await stepsAre(3);
});

it('a step without a figure offers no change', async () => {
  await add((await flow()).replace(await libraryHash('vrksasana'), `sha256:${'a'.repeat(64)}`));
  await openFlow();
  await page.locator('.step-missing').waitFor();
  await row(1).click();
  await button('Swap').waitFor();
  expect(await button('Change this asana').count()).toBe(0);
  await open('#/sheet/flow/edit/asana/1-2');
  await page.getByText('The Library has another drawing of this asana than the one this sheet means, so none is shown.').waitFor();
});

it('is drawn in the style of the sheet, and fits on every screen', async () => {
  await add(await flow({ steps: [TREE, '{ pose: vrksasana, side: right }'], more: 'print: { style: blueprint }\n' }));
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
  const drawn = (): Promise<string> => page.locator('.editor-stage .figure-drawing').innerHTML();
  const blueprint = await drawn();
  await open('#/asana/vrksasana/edit');
  await title('Tree Pose, variation').waitFor();
  await page.locator('.editor-stage .figure-drawing svg').waitFor();
  expect(await drawn()).not.toBe(blueprint);
});

it('keeps a text that is not valid yet for this sheet, and not for another one that has an asana with the same id', async () => {
  for (const id of ['flow', 'other']) await add(await flow({ id, steps: ['{ pose: mine }'], carried: [MINE] }));
  const openText = async (sheet: string): Promise<void> => {
    await open(`#/sheet/${sheet}/edit/asana/1-2`);
    await page.getByRole('tab', { name: 'Precise' }).click();
    if (!(await field('YAML text').isVisible())) await page.locator('summary', { hasText: 'Text' }).click();
    await field('YAML text').waitFor();
  };
  const notValid = page.getByText('Not valid yet, 1 problem.');
  await openText('flow');
  await field('YAML text').fill((await field('YAML text').inputValue()).replace('shinL: 10', 'shinL: 999'));
  await notValid.waitFor();
  await done();
  await openText('other');
  expect(await field('YAML text').inputValue()).toContain('shinL: 10');
  expect(await notValid.count()).toBe(0);
  await openText('flow');
  await notValid.waitFor();
  expect(await field('YAML text').inputValue()).toContain('shinL: 999');
});

it('keeps a text that is not valid yet for a step with an asana of the Library, of which each visit makes a new copy', async () => {
  await add(await flow());
  const openText = async (): Promise<void> => {
    await open('#/sheet/flow/edit/asana/1-2');
    await page.getByRole('tab', { name: 'Precise' }).click();
    if (!(await field('YAML text').isVisible())) await page.locator('summary', { hasText: 'Text' }).click();
  };
  await openText();
  await field('YAML text').fill('asanakit: 3\n');
  await page.getByText('Not valid yet').waitFor();
  await open('#/library');
  await page.getByRole('heading', { level: 1, name: 'Library', exact: true }).waitFor();
  await openText();
  expect(await field('YAML text').inputValue()).toBe('asanakit: 3\n');
});

it('a text that is not valid yet goes with the sheet when that becomes one of its own', async () => {
  const was = await add(await flow({ steps: ['{ pose: mine }'], carried: [MINE] }));
  await openFlow();
  await changeAt(1);
  const text = (): Locator => field('YAML text');
  const openText = async (): Promise<void> => {
    await page.getByRole('tab', { name: 'Precise' }).click();
    if (!await text().isVisible()) await page.locator('summary', { hasText: 'Text' }).click();
  };
  await openText();
  const wrong = (await text().inputValue()).replace('shinL: 10', 'shinL: x');
  await text().fill(wrong);
  await store.change([{ do: 'replace', was, origin: 'made-here', text: was.text.replace('name: Flow', 'name: Changed there') }]);
  await page.getByRole('tab', { name: 'Details' }).click();
  await call('My low tree');
  await page.waitForFunction(() => /^#\/sheet\/flow-.+\/edit\/asana\//.test(location.hash));
  await done();
  await button('Change this asana').click();
  await openText();
  expect(await text().inputValue()).toBe(wrong);
});
