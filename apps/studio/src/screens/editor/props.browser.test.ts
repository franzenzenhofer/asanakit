import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import { add, button, open, openChoose, openForEachTest, page, store } from '../../../tests/browser/builder-tab.js';
import { bundledText, poseOf, poseText } from '../../../tests/store-documents.js';

openForEachTest();

const TRIANGLE = 'utthita-trikonasana';

const prop = (name: string): Locator => page.locator('.choose-props').getByRole('button', { name });
const picture = (): Promise<string> => page.locator('.editor-stage .figure-drawing svg').innerHTML();
const isThere = (name: string): Promise<string | null> => prop(name).getAttribute('aria-pressed');
const copyText = async (): Promise<string> => (await store.list()).objects.find(({ origin }) => origin === 'made-here')?.text ?? '';

/** Which hand is on the floor, as the file of the asana says it. */
const handOnFloor = (): string => {
  const hand = poseOf(bundledText(TRIANGLE)).contact?.find((id) => id.startsWith('handTip'));
  if (hand === undefined) throw new Error('Triangle has no hand on the floor');
  return hand;
};

describe('props', () => {
  it('a block added to Triangle is under the lower hand, and removing it restores the picture', async () => {
    await open(`#/asana/${TRIANGLE}/edit`);
    await openChoose();
    await prop('Block').waitFor();
    await page.locator('.editor-stage .figure-drawing svg').waitFor();
    const before = await picture();
    expect(await isThere('Block')).toBe('false');
    await prop('Block').click();
    await expect.poll(() => isThere('Block')).toBe('true');
    await expect.poll(copyText).toMatch(new RegExp(`type: block\\s+at: ${handOnFloor()}`));
    expect(await picture()).not.toBe(before);
    // The check of the body has had time to find something.
    await page.waitForTimeout(1000);
    expect(await page.locator('.editor-messages .message').allTextContents()).toEqual([]);
    await prop('Block').click();
    await expect.poll(picture).toBe(before);
    await expect.poll(copyText).not.toContain('block');
    expect(await isThere('Block')).toBe('false');
  });

  it('are one step each for Undo, and stand beside each other', async () => {
    await open('#/asana/utkatasana/edit');
    await openChoose();
    await prop('Chair').click();
    await prop('Wall').click();
    await expect.poll(copyText).toMatch(/type: chair[^]*type: wall/);
    await button('Undo').click();
    expect([await isThere('Chair'), await isThere('Wall')]).toEqual(['true', 'false']);
    await button('Undo').click();
    expect(await isThere('Chair')).toBe('false');
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
  });

  it('that somebody wrote into the file go with a tap too', async () => {
    await add(`${poseText('own', 'Own')}props:\n  - type: chair\n    at: [0.5, 0.5]\n`);
    await open('#/asana/own/edit');
    await openChoose();
    expect(await isThere('Chair')).toBe('true');
    await prop('Chair').click();
    await expect.poll(async () => (await store.read('pose', 'own'))?.text).not.toContain('chair');
  });

  it('without a use in this asana keep their place, say what they need and do nothing', async () => {
    await open('#/asana/tadasana/edit');
    await openChoose();
    await prop('Chair').getByText('Needs hips as high as a seat').waitFor();
    expect(await prop('Chair').getAttribute('aria-disabled')).toBe('true');
    await prop('Chair').click({ force: true });
    expect(await isThere('Chair')).toBe('false');
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
    expect(await page.locator('.choose-props button').count()).toBe(6);
  });
});
