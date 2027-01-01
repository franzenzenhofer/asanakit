import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import { add, button, open, openChoose, openForEachTest, page, store } from '../../../tests/browser/builder-tab.js';
import { libraryHash, poseText, storedPose, variationText } from '../../../tests/store-documents.js';

openForEachTest();

const WARRIOR = 'virabhadrasana-b';

const borrow = (): Locator => page.locator('.choose-borrow');
const part = (name: string): Locator => borrow().getByText(name, { exact: true });
const lender = (name: string): Locator => borrow().getByRole('button').filter({ has: page.getByText(name, { exact: true }) });
const picture = (): Promise<string> => page.locator('.editor-stage .figure-drawing svg').innerHTML();
const copyText = async (): Promise<string> => (await store.list()).objects.find(({ origin }) => origin === 'made-here')?.text ?? '';
const search = (words: string): Promise<void> => borrow().getByLabel('Search asanas').fill(words);

/** The bones that a stored variation says something about. */
const changedBones = (text: string): string[] => {
  const { figure } = storedPose(text);
  return [...new Set([...Object.keys(figure?.joints ?? {}), ...Object.keys(figure?.aim ?? {})])];
};

describe('borrowing', () => {
  it('"Arms from Tree" on Warrior II changes only arm bones in the stored overrides, in one step', async () => {
    await open(`#/asana/${WARRIOR}/edit`);
    await openChoose();
    const before = await picture();
    expect(await borrow().getByLabel('Search asanas').count()).toBe(0);
    await part('Arms').click();
    await page.getByText('Take the arms from').waitFor();
    await search('tree');
    await lender('Tree Pose').click();
    await expect.poll(copyText).toContain('extends');
    const text = await copyText();
    expect(text).toContain(`id: ${WARRIOR}`);
    const bones = changedBones(text);
    expect(bones.length).toBeGreaterThan(0);
    expect(bones.filter((bone) => !/^(clavicle|upperArm|forearm|hand)[LR]$/.test(bone))).toEqual([]);
    // What Warrior II says of its arms is not true of these and has left with the same step.
    expect(Object.keys(storedPose(text)).sort()).toEqual(['asanakit', 'expect', 'extends', 'figure', 'id', 'kind', 'name'].sort());
    expect(await lender('Tree Pose').getAttribute('aria-pressed')).toBe('true');
    await button('Undo').click();
    await expect.poll(picture).toBe(before);
    expect(await lender('Tree Pose').getAttribute('aria-pressed')).toBe('false');
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
  });

  it('from another asana takes the place of what was borrowed before', async () => {
    await add(variationText('mine', 'Mine', { base: WARRIOR, hash: await libraryHash(WARRIOR) }));
    await open('#/asana/mine/edit');
    await openChoose();
    await part('Legs').click();
    await search('warrior');
    await lender('Warrior I').click();
    const once = await picture();
    await search('tree');
    await lender('Tree Pose').click();
    await expect.poll(picture).not.toBe(once);
    await search('warrior');
    await lender('Warrior I').click();
    await expect.poll(picture).toBe(once);
  });

  it('offers the asanas of the teacher in a search, and never the open one', async () => {
    await add(poseText('own', 'Zebra'));
    await add(poseText('other', 'Zebra foal'));
    await open('#/asana/own/edit');
    await openChoose();
    await part('Head').click();
    await search('zebra');
    await lender('Zebra foal').waitFor();
    expect(await borrow().locator('.picture-name').allTextContents()).toEqual(['Zebra foal']);
    expect(await borrow().locator('.picture-note').allTextContents()).toEqual(['Mine']);
    await search('xylophone');
    await borrow().getByText('No other asana has this name.').waitFor();
  });
});
