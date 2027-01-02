import { beforeEach, describe, expect, it } from 'vitest';
import { keyboard, type Keyboard } from '../../../tests/browser/access/keyboard.js';
import { add, LAPTOP, open, openForEachTest, page, PHONE, said, store, storedWith, title } from '../../../tests/browser/builder-tab.js';
import { libraryHash, variationText } from '../../../tests/store-documents.js';
import type { ObjectRef } from '../../store/record.js';

openForEachTest();

/** Scenario A of docs/concept/studio.md: the ready variation for the stiff hip is one that the teacher made before. */
const HIGH = `figure:
  aim:
    thighL: { azimuth: 90, elevation: -60 }
    shinL: { azimuth: 90, elevation: -60 }
`;

beforeEach(async () => {
  await add(`${variationText('high', 'Triangle, hand on block', { base: 'utthita-trikonasana', hash: await libraryHash('utthita-trikonasana') })}${HIGH}`);
  // No headless browser has a print dialog, so what is asked of it is counted.
  await page.addInitScript(() => {
    Object.assign(window, { printed: 0, print: () => { (window as unknown as { printed: number }).printed += 1; } });
  });
});

const openForEdit = async (keys: Keyboard): Promise<void> => {
  await open('#/home');
  await title('Home').waitFor();
  await page.locator('.series-list .card').first().waitFor();
  await keys.tabTo('link', /^Hatha Beginner Flow/);
  await keys.press('Enter');
  await keys.isOn('heading', 'Hatha Beginner Flow');
  await keys.tabTo('button', 'Edit');
  await keys.press('Enter');
  await keys.isOn('heading', 'Hatha Beginner Flow');
  await page.locator('.builder-section').first().waitFor();
};

/** On a laptop the asanas to add stand between the head of the builder and its list, and one link leads past them. */
const isWide = (): boolean => page.viewportSize()?.width === LAPTOP.width;

const goToSteps = async (keys: Keyboard): Promise<void> => {
  if (!isWide()) return;
  await keys.tabTo('button', 'Go to the steps');
  await keys.press('Enter');
  await keys.isOn('group', 'Sections');
};

const goToHead = async (keys: Keyboard): Promise<void> => {
  if (!isWide()) return;
  await keys.tabTo('button', 'Go to the Library', 'back');
  await keys.press('Enter');
  await keys.isOn('heading', 'Library');
};

const swapTheDog = async (keys: Keyboard): Promise<void> => {
  await goToSteps(keys);
  await keys.tabTo('button', /^\d+ Downward-Facing Dog/);
  await keys.press('Enter');
  await keys.tabTo('button', 'Swap');
  await keys.press('Enter');
  await keys.isOn('heading', 'Swap Downward-Facing Dog');
  await keys.tabTo('searchbox', 'Search asanas');
  await page.keyboard.type('child');
  await keys.tabTo('button', "Swap for Child's Pose");
  await keys.press('Enter');
  await keys.isOn('button', 'Swap');
};

const changeTriangle = async (keys: Keyboard): Promise<void> => {
  await keys.tabTo('button', /^\d.* Extended Triangle/);
  await keys.press('Enter');
  await keys.tabTo('button', 'Edit this asana');
  await keys.press('Enter');
  await keys.isOn('heading', /Triangle/);
  await keys.tabTo('tab', 'Move');
  await keys.press('ArrowRight');
  await keys.tabTo('button', /^Triangle, hand on block/);
  await keys.press('Enter');
  await keys.isOn('button', /^Triangle, hand on block/);
  await keys.tabTo('button', 'Save', 'back');
  await keys.press('Enter');
  await page.getByRole('dialog', { name: 'Save to' }).getByRole('checkbox', { checked: true }).waitFor();
  await keys.tabTo('button', 'Save');
  await keys.press('Enter');
  await page.getByText(/^Saved to /).first().waitFor();
  await keys.tabTo('button', 'Back', 'back');
  await keys.press('Enter');
  await keys.isOn('button', 'Edit this asana');
};

const printOnePage = async (keys: Keyboard): Promise<void> => {
  await goToHead(keys);
  await keys.tabTo('button', 'Preview', 'back');
  await keys.press('Enter');
  await keys.isOn('heading', 'Print preview');
  await page.locator('.paper').first().waitFor();
  await keys.tabTo('radio', 'Free');
  await keys.press('ArrowLeft');
  await keys.isOn('radio', 'Two pages');
  await keys.press('ArrowLeft');
  await keys.isOn('radio', 'One page');
  await said('This sheet should have 1 page at most, and it needs 2.');
  await keys.tabTo('checkbox', 'Sanskrit');
  await keys.press('Space');
  await expect.poll(() => page.locator('.paper').count()).toBe(1);
  await keys.isOn('checkbox', 'Sanskrit');
  await keys.tabTo('button', 'Print');
  await keys.press('Enter');
  await expect.poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
  await keys.isOn('button', 'Print');
};

const OTHER = 'asanakit: 4\nkind: sheet\nid: other\nname: Wednesday\nsections: []\n';

/** The sheet that the first change made. */
const copy = async (): Promise<ObjectRef> => {
  const made = (await store.refs()).find(({ kind, id }) => kind === 'sheet' && id !== 'other');
  if (made === undefined) throw new Error('No sheet was made.');
  return made;
};

describe('scenario A with the keyboard alone', () => {
  it.each([PHONE, LAPTOP])('at $width px: every step is reached in the order of the page, and the focus is always seen', async (size) => {
    await page.setViewportSize(size);
    const other = await add(OTHER);
    const keys = keyboard(page);
    await openForEdit(keys);
    await swapTheDog(keys);
    await changeTriangle(keys);
    await printOnePage(keys);
    const { text } = await storedWith((await copy()).id, /pages: 1/);
    expect(text).toMatch(/pose: balasana, count: 5, breath: exhale|pose: balasana, breath: exhale, count: 5/);
    expect(text).not.toContain('adho-mukha-svanasana');
    expect(await store.read('sheet', 'other')).toEqual(other);
  }, 120_000);
});
