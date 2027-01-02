import type { Locator } from 'playwright';
import { beforeEach, describe, expect, it } from 'vitest';
import { add, bareSheet, button, fillDevice, LAPTOP, open, openForEachTest, openOnSmallDevice, page, PHONE, said, SAVED, store } from '../../../tests/browser/builder-tab.js';
import { daySheet, stance, STANCE } from '../../../tests/save-documents.js';
import { insecureStudio } from '../../../tests/browser/studio.js';

openForEachTest();

const TREE = '#/asana/vrksasana';

const list = (): Locator => page.getByRole('dialog', { name: 'Save to' });

const box = (name: string): Locator => list().getByRole('checkbox', { name });

const textOf = async (id: string): Promise<string | undefined> => (await store.read('sheet', id))?.text;

const addressIs = (hash: string): Promise<void> => expect.poll(() => page.evaluate(() => location.hash)).toBe(hash);

describe('an asana in no sheet of the teacher', () => {
  it('goes to General with one tap, and the button says Saved, also after a reload', async () => {
    await open(TREE);
    await button('Save').click();
    await said('Saved to General.');
    await button(SAVED).waitFor();
    expect(await button('Save').count()).toBe(0);
    expect(await textOf('general')).toContain('pose: vrksasana');
    await addressIs(TREE);
    await page.reload();
    await button(SAVED).waitFor();
  });

  it('says Save too where only a sheet that was received shows it, and that stays as it came', async () => {
    const { text } = await add(await daySheet('friday', ['pose: vrksasana']), 'received');
    await open(TREE);
    await button('Save').click();
    await said('Saved to General.');
    expect(await textOf('friday')).toBe(text);
  });

  it('is taken back with Undo: General is gone when this Save made it, and as it was when it was there', async () => {
    await open(TREE);
    await button('Save').click();
    await button('Undo').click();
    await said('Undone. Everything is as it was before.');
    await button('Save').waitFor();
    expect(await store.refs()).toEqual([]);
    const { text } = await add(await daySheet('general', ['pose: savasana']));
    await button('Save').click();
    await button('Undo').click();
    await expect.poll(() => textOf('general')).toBe(text);
  });

  it('turned around is saved as it is, without the view', async () => {
    await open(TREE);
    await page.getByRole('radiogroup', { name: 'Seen from' }).getByText('Back', { exact: true }).click();
    await button('Save').click();
    await button(SAVED).waitFor();
    expect(await textOf('general')).not.toContain('camera');
    await page.getByRole('radiogroup', { name: 'Seen from' }).getByText('Top', { exact: true }).click();
    expect(await button(SAVED).count()).toBe(1);
  });

  it('that was received is saved into General and stays received', async () => {
    await add(stance(10), 'received');
    await open('#/asana/stance-k7q2m');
    await button('Save').click();
    await said('Saved to General.');
    expect(await textOf('general')).toContain('name: Short stance');
    expect((await store.read('pose', 'stance-k7q2m'))?.origin).toBe('received');
  });
});

describe('Other sheets', () => {
  it('opens the list with General ticked, and two more ticks put it there too, with one Undo', async () => {
    const [tuesday, sunday] = [await add(bareSheet('tuesday', 'Tuesday')), await add(bareSheet('sunday', 'Sunday'))];
    await open(TREE);
    await button('Save').click();
    await button('Other sheets').click();
    await addressIs(`${TREE}/save`);
    expect(await box('General').isChecked()).toBe(true);
    await box('Tuesday').check();
    await box('Sunday').check();
    await list().getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText(/^Saved to (Tuesday|Sunday) and 1 more\.$/).waitFor();
    await addressIs(TREE);
    expect([await textOf('tuesday'), await textOf('sunday')]).toEqual([expect.stringContaining('vrksasana'), expect.stringContaining('vrksasana')]);
    await button('Undo').click();
    await said('Undone.');
    expect([await textOf('tuesday'), await textOf('sunday')]).toEqual([tuesday.text, sunday.text]);
    expect(await button(SAVED).count()).toBe(1);
  });
});

describe('an asana that is saved', () => {
  beforeEach(async () => {
    await add(await daySheet('tuesday', ['pose: savasana', 'pose: vrksasana, side: both, note: Slowly']));
    await open(TREE);
  });

  it('says Saved, and one tap opens the list with its sheet ticked. Back closes it, and nothing has changed', async () => {
    const before = await textOf('tuesday');
    await button(SAVED).click();
    await list().getByText('Steps 2 and 3, with your note').waitFor();
    expect([await box('tuesday').isChecked(), await box('General').isChecked()]).toEqual([true, false]);
    await page.goBack();
    await list().waitFor({ state: 'detached' });
    await addressIs(TREE);
    await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toContain('Saved');
    expect([await textOf('tuesday'), await textOf('general')]).toEqual([before, undefined]);
  });

  it('says Save again when another tab takes it out', async () => {
    await button(SAVED).waitFor();
    const was = await store.read('sheet', 'tuesday');
    if (was === undefined) throw new Error('no sheet');
    await store.change([{ do: 'replace', was, text: await daySheet('tuesday', ['pose: savasana']), origin: 'made-here' }]);
    await button('Save').waitFor();
  });
});

describe('a variation', () => {
  const VARIATION = '#/asana/stance-k7q2m';
  const fromTree = (knee: number): string =>
    stance(knee).replace('figure:', `derivedFrom: [{ id: vrksasana, name: Tree Pose, hash: 'sha256:${'0'.repeat(64)}' }]\nfigure:`);

  it('comes into General beside its original, which stays', async () => {
    await add(await daySheet('general', ['pose: vrksasana']));
    await add(fromTree(10));
    await open(VARIATION);
    await button('Save').click();
    await said('Saved to general.');
    expect(await textOf('general')).toMatch(/pose: vrksasana[^]*pose: stance-k7q2m/);
  });

  it('that was changed takes the place of its older version in General', async () => {
    await add(fromTree(40));
    await add(await daySheet('general', ['pose: savasana', STANCE]));
    await open(VARIATION);
    await button('Save').click();
    await said('Saved to general.');
    expect(await textOf('general')).toContain('shinL: 40');
    expect((await textOf('general'))?.match(/pose: stance-k7q2m/g)).toHaveLength(1);
  });
});

describe('when it cannot be written', () => {
  it('the button says Try again, and does it as soon as there is room', async () => {
    await openOnSmallDevice(3_000_000);
    await fillDevice();
    await open(TREE);
    await button('Save').click();
    await said('This device has no room left for Studio, so nothing was changed.');
    expect(await store.read('sheet', 'general')).toBeUndefined();
    const big = await store.read('pose', 'full-0');
    if (big === undefined) throw new Error('nothing to take out');
    await store.change([{ do: 'erase', was: big }]);
    await button('Try again').click();
    await button(SAVED).waitFor();
  }, 120_000);

  it('a page without https says why, and the button is still there', async () => {
    await page.goto(`${insecureStudio()}/${TREE}`);
    await button('Save').click();
    await said('Studio can keep your work only on a page whose address begins with https.');
    await button('Try again').waitFor();
  });
});

describe('for every hand', () => {
  it.each([['a phone', PHONE], ['a small phone', { width: 320, height: 640 }], ['a laptop', LAPTOP]])('the message and its commands are in full view on %s, in one line', async (_, size) => {
    await page.setViewportSize(size);
    await open(TREE);
    await button('Save').click();
    await button(SAVED).waitFor();
    for (const name of ['Undo', 'Other sheets', 'Close message', SAVED, 'Edit']) {
      const place = await button(name).evaluate((one) => {
        const { left, right, top, bottom, height } = one.getBoundingClientRect();
        return { height, isInView: [top + 1, bottom - 1].every((y) => one.contains(document.elementFromPoint((left + right) / 2, y))) };
      });
      expect([name, place.isInView, place.height >= 44]).toEqual([name, true, true]);
    }
    const middles = await page.locator('.asana-commands .message button').evaluateAll((all) => all.map((one) => {
      const { top, height } = one.getBoundingClientRect();
      return Math.round(top + height / 2);
    }));
    expect(middles).toHaveLength(3);
    expect(Math.max(...middles) - Math.min(...middles)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });

  it('a keyboard is enough, and the focus stays on the button', async () => {
    await open(TREE);
    await button('Save').focus();
    await page.keyboard.press('Enter');
    await button(SAVED).waitFor();
    await page.keyboard.press('Enter');
    await list().waitFor();
    await page.keyboard.press('Escape');
    await addressIs(TREE);
  });
});
