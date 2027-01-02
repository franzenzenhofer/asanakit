import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  add, button, focusIsOn, LAPTOP, open, openForEachTest, page, PHONE, said, stepNames, stepsAre, store, storedWith,
} from '../../../tests/browser/builder-tab.js';
import { libraryAsana } from '../../engine/library.js';
import { libraryHash, mine, variationText } from '../../../tests/store-documents.js';

openForEachTest();

const FULL = '- { pose: vrksasana, side: both, count: 5, breath: exhale, note: Look at one point, label: Anna and the tree, camera: back }';

/** Mountain, the tree that the tests swap, and Corpse. */
const flow = async (tree = FULL, more = ''): Promise<string> => {
  const poses = await Promise.all(['tadasana', 'vrksasana', 'savasana'].map(async (id) => `  - { id: ${id}, hash: ${await libraryHash(id)} }\n`));
  return 'asanakit: 4\nkind: sheet\nid: flow\nname: Flow\nsections:\n  - name: Standing\n    steps:\n      - { pose: tadasana }\n'
    + `      ${tree}\n      - { pose: savasana, seconds: 300 }\n${more}poses:\n${poses.join('')}`;
};

const openFlow = async (text: string, steps = 3): Promise<string> => {
  const { text: stored } = await add(text);
  await open('#/sheet/flow/edit');
  await stepsAre(steps);
  return stored;
};

const row = (at: number): Locator => page.locator('.builder-section .object-name').nth(at);
const dialog = (): Locator => page.getByRole('dialog');
const gone = (): Promise<void> => page.locator('dialog').waitFor({ state: 'detached' });

/** The names under a heading of the dialog. */
const offered = (heading: string): Promise<string[]> =>
  dialog().getByRole('region', { name: heading, exact: true }).locator('.pick-name').allTextContents();

const askFor = async (at: number): Promise<void> => {
  await row(at).click();
  await button('Swap').click();
  await dialog().getByRole('listitem').first().waitFor();
};

const swapFor = async (name: string): Promise<void> => {
  await dialog().getByRole('button', { name: `Swap for ${name}`, exact: true }).click();
  await gone();
};

const textIs = (text: string): Promise<void> => expect.poll(async () => (await store.read('sheet', 'flow'))?.text).toBe(text);
const stepLine = (text: string, pose: string): string | undefined => text.split('\n').find((line) => line.includes(`pose: ${pose}`))?.trim();

describe('another asana in the place of one', () => {
  it('keeps side, count and note, the old one leaves the sheet, and one Undo brings it back', async () => {
    const before = await openFlow(await flow());
    await askFor(1);
    await swapFor('Warrior II');
    await said('Warrior II is in the place of Anna and the tree.');
    const { text } = await storedWith('flow', /pose: virabhadrasana-b/);
    expect(stepLine(text, 'virabhadrasana-b')).toBe('- { pose: virabhadrasana-b, breath: exhale, count: 5, side: both, note: Look at one point, camera: back }');
    expect(text).not.toContain('vrksasana');
    // The step is still open, for whoever wants to say more about it.
    await focusIsOn('Swap');
    expect(await page.getByRole('group', { name: 'Warrior II', exact: true }).count()).toBe(1);
    await page.locator('.message').getByRole('button', { name: 'Undo' }).click();
    await textIs(before);
  });

  it('changes this step alone, and the old one stays while another step shows it', async () => {
    await openFlow(await flow('- { pose: vrksasana, side: left }\n      - { pose: vrksasana, side: right }'), 4);
    await askFor(1);
    await swapFor('Warrior II');
    const { text } = await storedWith('flow', /pose: virabhadrasana-b/);
    expect(stepLine(text, 'vrksasana')).toBe('- { pose: vrksasana, side: right }');
    expect(text).toMatch(/- id: vrksasana\n\s+hash/);
  });

  it('that has no left and right is done once, and that is said', async () => {
    await openFlow(await flow());
    await askFor(1);
    await dialog().getByRole('searchbox').fill('bridge');
    await swapFor('Bridge Pose');
    await said('Bridge Pose is in the place of Anna and the tree. It has no left and right, so it is done once.');
    expect(stepLine((await storedWith('flow', /pose: setu/)).text, 'setu')).not.toContain('side');
  });

  it('is found for a step that has no figure on this device', async () => {
    await openFlow((await flow()).replace(await libraryHash('vrksasana'), `sha256:${'a'.repeat(64)}`));
    await page.locator('.step-missing').waitFor();
    await askFor(1);
    await swapFor('Warrior II');
    await storedWith('flow', /pose: virabhadrasana-b/);
    await page.locator('.step-missing').waitFor({ state: 'detached' });
  });
});

describe('what is offered', () => {
  it('is first the variations, then the family, and with a search everything', async () => {
    await store.change([{ do: 'add', ...mine(variationText('low', 'Low tree', { base: 'vrksasana', hash: await libraryHash('vrksasana') })) }]);
    await openFlow(await flow());
    await askFor(1);
    expect(await offered('Variations')).toEqual(['Low tree']);
    const family = await offered('Same family');
    expect(family).toContain('Warrior II');
    expect(family).not.toContain('Tree Pose');
    expect(family).not.toContain('Corpse Pose');
    await dialog().getByRole('searchbox').fill('corpse');
    await dialog().getByRole('button', { name: 'Swap for Corpse Pose', exact: true }).waitFor();
    await dialog().getByRole('region').first().waitFor({ state: 'detached' });
    await dialog().getByRole('searchbox').fill('');
    await swapFor('Low tree, yours');
    const { text, bases } = await storedWith('flow', /pose: low/);
    expect(text).toMatch(/extends:\n\s+id: vrksasana/);
    expect(bases).toEqual([libraryAsana('vrksasana')?.text]);
    // And the way back to the asana it was made from.
    await button('Swap').click();
    await expect.poll(() => offered('Variations')).toEqual(['Tree Pose']);
  });

  it('can be left with Escape, and nothing has changed', async () => {
    const before = await openFlow(await flow());
    await row(1).focus();
    await page.keyboard.press('Enter');
    await button('Swap').focus();
    await page.keyboard.press('Enter');
    await dialog().waitFor();
    await page.keyboard.press('Escape');
    await gone();
    await focusIsOn('Swap');
    expect((await store.read('sheet', 'flow'))?.text).toBe(before);
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
  });

  it('is not there while several steps are selected', async () => {
    await openFlow(await flow());
    await button('Select').click();
    await page.locator('.check-row').first().click();
    expect(await button('Swap').count()).toBe(0);
  });
});

it('fits on every screen, and the page beside the list shows the new asana', async () => {
  await add(await flow());
  for (const size of [PHONE, { width: 320, height: 640 }, LAPTOP]) {
    await page.setViewportSize(size);
    await open('#/sheet/flow/edit');
    await page.reload();
    await stepsAre(3);
    await askFor(1);
    const small = await dialog().locator(':is(button, input)').evaluateAll((all) =>
      all.map((one) => ({ name: one.textContent, box: one.getBoundingClientRect() })).filter(({ box }) => box.height < 44 || box.width < 44).map(({ name }) => name));
    expect(small).toEqual([]);
    expect(await dialog().locator('.dialog-body').evaluate((body) => body.scrollWidth - body.clientWidth)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    if (size !== LAPTOP) {
      await page.keyboard.press('Escape');
      await gone();
    }
  }
  await swapFor('Warrior II');
  expect(await stepNames()).toEqual(['1 Mountain Pose', '2 + 3 Warrior II', '4 Corpse Pose']);
  await page.getByRole('region', { name: 'Pages' }).getByText(/Step 2, Warrior II/).first().waitFor({ state: 'attached' });
});
