import type { Locator } from 'playwright';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  add, button, field, focusIsOn, LAPTOP, open, openForEachTest, page, PHONE, said, stepNames, stepsAre, store, storedWith,
} from '../../../tests/browser/builder-tab.js';
import { libraryHash } from '../../../tests/store-documents.js';

openForEachTest();

const PLAIN = '- { pose: vrksasana }';

/** Mountain, Tree and Corpse. The tests change the tree. */
const flow = async (tree = PLAIN, mountain = '- { pose: tadasana }'): Promise<string> => {
  const poses = await Promise.all(['tadasana', 'vrksasana', 'savasana'].map(async (id) => `  - { id: ${id}, hash: ${await libraryHash(id)} }\n`));
  return `asanakit: 4\nkind: sheet\nid: flow\nname: Flow\nsections:\n  - name: Standing\n    steps:\n      ${mountain}\n      ${tree}\n      - { pose: savasana, seconds: 300 }\n`
    + `poses:\n${poses.join('')}`;
};

const openFlow = async (tree?: string, mountain?: string): Promise<void> => {
  await add(await flow(tree, mountain));
  await open('#/sheet/flow/edit');
  await stepsAre(3);
};

const row = (name: string): Locator => page.locator('.builder-section .object-name', { hasText: name });

const hold = (): Locator => page.getByRole('spinbutton', { name: 'Hold' });

const details = (): Locator => page.locator('.step-details');

const openMore = (): Promise<void> => details().locator('summary').click();

const treeIs = (line: string): Promise<void> => expect.poll(async () =>
  (await store.read('sheet', 'flow'))?.text.split('\n').find((one) => one.includes('pose: vrksasana'))?.trim()).toBe(line);

/** What the page beside the list says about a step, for somebody who hears it. */
const onPaper = (words: RegExp): Promise<void> => page.getByRole('region', { name: 'Pages' }).getByText(words).first().waitFor({ state: 'attached' });

const inHead = (name: string): Locator => page.locator('.sheet-head').getByRole('button', { name });

describe('every field of a step changes the file and the page', () => {
  beforeEach(async () => {
    await page.setViewportSize(LAPTOP);
    await openFlow();
    await row('Tree Pose').click();
    await openMore();
  });

  it.each<[string, () => Promise<unknown>, string, RegExp]>([
    ['side', () => field('Side').selectOption({ label: 'Both sides' }), 'side: both', /Step 3, Tree Pose/],
    ['breaths', () => button('More, Hold').click(), 'count: 2', /Tree Pose, .*2 breaths/],
    ['seconds', () => page.getByText('Seconds', { exact: true }).click(), 'seconds: 5', /Tree Pose, .*5 seconds/],
    ['breath', () => field('Breath').selectOption({ label: 'Inhale' }), 'breath: inhale', /Tree Pose, .*inhale/],
    ['note', () => field('Note').fill('Look at one point'), 'note: Look at one point', /Tree Pose, .*Look at one point/],
    ['camera', () => field('Seen from').selectOption({ label: 'Back' }), 'camera: back', /Tree Pose, back view/],
  ])('%s', async (_, change, written, spoken) => {
    await change();
    await onPaper(spoken);
    await treeIs(`- { pose: vrksasana, ${written} }`);
    await inHead('Undo').click();
    await treeIs(PLAIN);
  });
});

describe('the hold', () => {
  it('is counted in breaths or in seconds, and the one takes the place of the other', async () => {
    await openFlow('- { pose: vrksasana, side: both, count: 5 }');
    await row('Tree Pose').click();
    await openMore();
    await page.getByText('Seconds', { exact: true }).click();
    expect(await hold().inputValue()).toBe('25');
    await button('More, Hold').click();
    await expect.poll(async () => (await store.read('sheet', 'flow'))?.text).toMatch(/seconds: 30[ ,]/);
    expect((await store.read('sheet', 'flow'))?.text).not.toContain('count');
    await page.getByText('Breaths', { exact: true }).click();
    const { text } = await storedWith('flow', /count: 6/);
    expect(text.match(/seconds/g)).toHaveLength(1);
    expect(text).toContain('side: both');
  });
});

it('a hold of an hour becomes as many breaths as its control can count', async () => {
  await openFlow('- { pose: vrksasana, seconds: 3600 }');
  await row('Tree Pose').click();
  await openMore();
  await page.getByText('Breaths', { exact: true }).click();
  expect([await hold().inputValue(), await hold().getAttribute('max')]).toEqual(['108', '108']);
  await treeIs('- { pose: vrksasana, count: 108 }');
});

describe('the row', () => {
  it('opens below the asana, one at a time, and closes with the same tap', async () => {
    await openFlow();
    await row('Tree Pose').click();
    await focusIsOn('2 Tree Pose');
    expect(await row('Tree Pose').getAttribute('aria-expanded')).toBe('true');
    await row('Corpse Pose').click();
    expect(await details().count()).toBe(1);
    expect(await row('Tree Pose').getAttribute('aria-expanded')).toBe('false');
    await button('Standing').click();
    await field('Name of this section').waitFor();
    expect(await details().count()).toBe(0);
    await row('Tree Pose').click();
    await details().waitFor();
    expect(await field('Name of this section').count()).toBe(0);
    await row('Tree Pose').click();
    expect(await details().count()).toBe(0);
  });

  it('offers no side to an asana that has none, and a way out to a step that asks for one', async () => {
    await openFlow(PLAIN, '- { pose: tadasana, side: left }');
    await page.locator('.step-missing').waitFor();
    await row('Mountain Pose').click();
    await field('Side').selectOption({ label: 'One' });
    await page.locator('.step-missing').waitFor({ state: 'detached' });
    expect(await field('Side').count()).toBe(0);
    await hold().waitFor();
  });

  it('is duplicated with everything that was said, and shuts when its step is taken back', async () => {
    await openFlow();
    await row('Corpse Pose').click();
    await openMore();
    await button('Duplicate').click();
    await said("There is a second 'Corpse Pose' right after the first.");
    expect(await stepNames()).toEqual(['1 Mountain Pose', '2 Tree Pose', '3 Corpse Pose', '4 Corpse Pose']);
    await storedWith('flow', /(seconds: 300[^]*){2}/);
    expect(await details().count()).toBe(1);
    await row('Corpse Pose').last().click();
    await inHead('Undo').click();
    await stepsAre(3);
    expect(await details().count()).toBe(0);
  });

  it('is removed, and Undo brings it back with everything that was said', async () => {
    await openFlow('- { pose: vrksasana, count: 5, side: both, note: Calm }');
    const before = (await storedWith('flow', /Calm/)).text;
    await row('Tree Pose').click();
    await openMore();
    await button('Remove').click();
    await said("'Tree Pose' is removed.");
    expect(await stepNames()).toEqual(['1 Mountain Pose', '2 Corpse Pose']);
    expect(await details().count()).toBe(0);
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Sections');
    await page.locator('.message').getByRole('button', { name: 'Undo' }).click();
    await stepsAre(3);
    await page.waitForTimeout(500);
    expect((await store.read('sheet', 'flow'))?.text).toBe(before);
  });
});

describe('the note', () => {
  it('is one step for undo, keeps a space at its end while somebody types, and is gone when it is empty', async () => {
    await openFlow();
    await row('Tree Pose').click();
    await openMore();
    await field('Note').click();
    await page.keyboard.type('Look ');
    expect(await field('Note').inputValue()).toBe('Look ');
    await page.keyboard.type('ahead');
    await treeIs('- { pose: vrksasana, note: Look ahead }');
    await inHead('Undo').click();
    expect(await field('Note').inputValue()).toBe('');
    await treeIs(PLAIN);
    await inHead('Redo').click();
    await treeIs('- { pose: vrksasana, note: Look ahead }');
    await field('Note').fill('');
    await treeIs(PLAIN);
  });
});

describe('for every hand', () => {
  it('everything is large enough, and nothing is wider than the screen', async () => {
    await add(await flow());
    for (const size of [PHONE, LAPTOP, { width: 320, height: 640 }]) {
      await page.setViewportSize(size);
      await open('#/sheet/flow/edit');
      await row('Tree Pose').click();
      await openMore();
      const small = await details().locator(':is(button, select, textarea, summary, .strip-item)').evaluateAll((all) =>
        all.map((one) => ({ name: one.textContent, height: one.getBoundingClientRect().height })).filter(({ height }) => height < 44));
      expect(small).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      await page.reload();
    }
  });

  it('the whole row opens it, and a keyboard is enough', async () => {
    await openFlow();
    const box = await page.locator('.builder-section .object-row').nth(1).boundingBox();
    if (box === null) throw new Error('no row');
    await page.mouse.click(box.x + box.width - 4, box.y + box.height / 2);
    await field('Side').selectOption({ label: 'Both sides' });
    await row('Tree Pose').focus();
    await page.keyboard.press('Space');
    await focusIsOn('2 + 3 Tree Pose');
    expect(await details().count()).toBe(0);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('SELECT');
  });
});
