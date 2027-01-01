import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import { add, button, field, LAPTOP, open, openDetails, openForEachTest, page, PHONE, store } from '../../../tests/browser/builder-tab.js';
import { bundledText, libraryHash, poseText, variationText } from '../../../tests/store-documents.js';

openForEachTest();

const line = (): Locator => page.locator('.message-warning');
const saysNow = (words: string): Promise<void> => line().filter({ hasText: words }).waitFor();
const isSilent = (): Promise<void> => line().waitFor({ state: 'detached' });
const storedText = async (id: string): Promise<string> => (await store.read('pose', id))?.text ?? '';

/** Downward-Facing Dog with the left hand off the floor. */
const addLifted = async (): Promise<string> => {
  await add(`asanakit: 4\nkind: pose\nid: lifted\nname: Lifted\nextends:\n  id: adho-mukha-svanasana\n  hash: ${await libraryHash('adho-mukha-svanasana')}\n`
    + 'shows: left\nfigure:\n  aim:\n    upperArmL: { elevation: -15 }\n    forearmL: { elevation: -15 }\n');
  return storedText('lifted');
};

describe('the body check', () => {
  it('says in one line that a hand is off the floor, and Reach down puts it there, as one step of Undo', async () => {
    const before = await addLifted();
    await open('#/asana/lifted/edit');
    await saysNow('The left hand does not reach the floor.');
    expect((await page.getByRole('alert').allTextContents()).join('')).toBe('');
    await button('Reach down').click();
    await line().filter({ hasText: 'The left hand' }).waitFor({ state: 'detached' });
    await expect.poll(() => storedText('lifted')).not.toBe(before);
    expect(await button('Reach down').count()).toBe(0);
    await button('Undo').click();
    await saysNow('The left hand does not reach the floor.');
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
    await expect.poll(() => storedText('lifted')).toBe(before);
  });

  it('lets it float, and then says no more about it, also after the asana was opened again', async () => {
    await addLifted();
    await open('#/asana/lifted/edit');
    await button('Let it float').click();
    await line().filter({ hasText: 'The left hand does not reach' }).waitFor({ state: 'detached' });
    await expect.poll(() => storedText('lifted')).toContain('contact:');
    await open('#/my-work');
    await open('#/asana/lifted/edit');
    await page.waitForTimeout(1000);
    expect(await page.getByText('The left hand does not reach the floor.').count()).toBe(0);
  });

  it('is silent about an asana of the Library as it is', async () => {
    for (const id of ['padmasana', 'virabhadrasana-b']) {
      await open(`#/asana/${id}/edit`);
      await page.locator('.editor-stage svg').first().waitFor();
      await page.waitForTimeout(1000);
      expect(await line().count()).toBe(0);
    }
  });

  it('brings a knee back, and never stands in the way of Done', async () => {
    await add(poseText('own', 'Own', 175).replace('figure:', 'shows: left\nfigure:'));
    await open('#/asana/own/edit');
    await saysNow('The left knee bends further than a knee can.');
    await button('Limit it').click();
    await isSilent();
    await expect.poll(() => storedText('own')).toContain('shinL: 160');
    await button('Undo').click();
    await saysNow('The left knee bends further than a knee can.');
    await button('Done').click();
    await page.waitForFunction(() => location.hash === '#/asana/own');
  });

  it('shows one finding at a time, and Next leads to the other and back to the first', async () => {
    await add(`${poseText('own', 'Own', 175)}expect: [{ onFloor: kneeR }]\n`);
    await open('#/asana/own/edit');
    await saysNow('The left knee bends further than a knee can.');
    await button('Next (1 of 2)').focus();
    await page.keyboard.press('Enter');
    await button('Next (2 of 2)').waitFor();
    // Whoever goes on with the keys presses the same button again.
    await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe('Next (2 of 2)');
    await saysNow('it does not say which side this is.');
    await button('Left side').click();
    await saysNow('The left knee bends further than a knee can.');
    await expect.poll(() => line().getByRole('button').allTextContents()).toEqual(['Limit it']);
    await expect.poll(() => storedText('own')).toContain('shows: left');
  });

  it.each([PHONE, { width: 390, height: 700 }, { width: 320, height: 640 }, LAPTOP])('moves neither the figure nor the tabs when it speaks, at %o', async (size) => {
    await page.setViewportSize(size);
    // With the line and the button that lead to the original, which take the most room.
    await add(variationText('own', 'Own', { base: 'virabhadrasana-b', hash: await libraryHash('virabhadrasana-b') }));
    await open('#/asana/own/edit');
    await button('Hold to see original').waitFor();
    await page.getByRole('tab', { name: 'Precise' }).click();
    await field('Joint').selectOption('Left knee');
    await page.getByText('Joint angles', { exact: true }).click();
    const places = (): Promise<unknown> => page.evaluate(() => ['.editor-stage .figure-drawing', '.editor [role=tablist]'].map((one) => {
      const { top, left } = document.querySelector(one)?.getBoundingClientRect() ?? {};
      return [top, left];
    }));
    await page.evaluate(() => scrollTo(0, 0));
    const before = await places();
    // Without a tap, which could scroll.
    const number = page.getByRole('spinbutton', { name: 'Flexion / Extension' });
    await number.evaluate((box: HTMLInputElement) => {
      box.focus({ preventScroll: true });
      box.value = '175';
      box.dispatchEvent(new Event('change', { bubbles: true }));
      box.blur();
    });
    await saysNow('The left knee bends further than a knee can.');
    expect(await places()).toEqual(before);
    const strip = await page.getByRole('tablist').first().boundingBox();
    const box = await line().boundingBox();
    expect(box?.y).toBeGreaterThanOrEqual((strip?.y ?? Infinity) + (strip?.height ?? 0));
    // Nobody has to scroll for it where the panel is in the window.
    if (size.height > 640) expect((box?.y ?? Infinity) + (box?.height ?? 0)).toBeLessThanOrEqual(size.height + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });

  it('stays as it is while somebody types a name, and can be used with the keys', async () => {
    await add(bundledText('tadasana').replace('id: tadasana', 'id: own').replace(/^contact:.*$/m, 'contact: [ toeL, toeR, hipCenter ]'));
    await open('#/asana/own/edit');
    await saysNow('The hips do not reach the floor.');
    await button('Let it float').waitFor();
    await openDetails();
    await field('Name of this asana').pressSequentially(' of mine');
    expect(await button('Let it float').getAttribute('aria-disabled')).toBe('false');
    await button('Let it float').focus();
    await page.keyboard.press('Enter');
    await isSilent();
    // The button is gone, and the focus is still at its place.
    await expect.poll(() => page.evaluate(() => document.activeElement?.className)).toBe('message-place');
  });
});

describe('while somebody works on', () => {
  it('is about the last state, however many came before it', async () => {
    await add(poseText('own', 'Own', 175).replace('figure:', 'shows: left\nfigure:'));
    await open('#/asana/own/edit');
    await button('Limit it').click();
    await isSilent();
    const switchTimes = (times: number): Promise<void> => page.evaluate(async (count) => {
      for (let n = 0; n < count; n += 1) {
        const undo = [...document.querySelectorAll('button')].find(({ textContent, ariaDisabled }) => ariaDisabled === 'false' && (textContent === 'Undo' || textContent === 'Redo'));
        if (undo === undefined) throw new Error('nothing to switch');
        undo.click();
        await new Promise(requestAnimationFrame);
      }
    }, times);
    await switchTimes(41);
    await saysNow('The left knee bends further than a knee can.');
    await switchTimes(41);
    await isSilent();
    await page.waitForTimeout(600);
    expect(await line().count()).toBe(0);
  });
});
