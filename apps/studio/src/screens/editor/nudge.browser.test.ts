import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import { button, field, open, openForEachTest, openMove, page, store, add } from '../../../tests/browser/builder-tab.js';
import { apart, bendOf, bodyFaults } from '../../../tests/pose-places.js';
import { bundledText, poseOf } from '../../../tests/store-documents.js';

openForEachTest();

type Asana = ReturnType<typeof poseOf>;

/** An asana of the Library as one that belongs to the teacher, open in the editor. */
const edit = async (id: string): Promise<string> => {
  const { text } = await add(bundledText(id).replace(/^id: .+$/m, 'id: own'));
  await open('#/asana/own/edit');
  await openMove();
  await field('Part of the body').waitFor();
  return text;
};

const storedText = async (): Promise<string> => (await store.read('pose', 'own'))?.text ?? '';
const storedPose = async (): Promise<Asana> => poseOf(await storedText());

const joint = (name: string): Locator => page.getByRole('group', { name, exact: true });
const focusedText = (): Promise<string> => page.evaluate(() => document.activeElement?.textContent ?? '');

/** Tab until the control with this text, or the list of the parts, has the focus. */
const tabTo = async (isThere: () => Promise<boolean>): Promise<void> => {
  for (let press = 0; press < 40; press += 1) {
    if (await isThere()) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('no way there with the Tab key');
};

describe('the buttons, with the keyboard alone', () => {
  it('straighten the front knee of Warrior II by 15 degrees over both feet, and every tap is a step of its own', async () => {
    const text = await edit('virabhadrasana-b');
    await tabTo(() => page.evaluate(() => document.activeElement?.tagName === 'SELECT'));
    await page.keyboard.type('Right knee');
    await expect.poll(() => field('Part of the body').inputValue()).toBe('kneeR');
    await tabTo(async () => (await focusedText()) === 'Straighten');
    for (const angle of [85, 80, 75]) {
      await page.keyboard.press('Enter');
      await page.getByText(`Right knee, bent less, ${angle} degrees.`).waitFor();
    }
    await expect.poll(async () => bendOf(await storedPose(), 'kneeR')).toBe(75);
    const after = await storedPose();
    for (const foot of ['ankleL', 'toeL', 'ankleR', 'toeR'] as const) expect(apart(poseOf(text), after, foot)).toBeLessThan(0.02);
    expect(bodyFaults(after)).toEqual([]);
    for (let step = 0; step < 3; step += 1) await button('Undo').click();
    await expect.poll(storedText).toBe(text);
    expect(await page.getByText(/^Right knee, bent less/).count()).toBe(0);
  });

  it('come right after the list of the parts, where the part was chosen', async () => {
    await edit('virabhadrasana-b');
    await tabTo(() => page.evaluate(() => document.activeElement?.tagName === 'SELECT'));
    for (const [typed, part, first] of [['Right knee', 'kneeR', 'Straighten'], ['Left foot', 'footL', undefined]] as const) {
      await page.keyboard.type(typed);
      await expect.poll(() => field('Part of the body').inputValue()).toBe(part);
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.closest('.nudge') !== null)).toBe(true);
      if (first !== undefined) expect(await focusedText()).toBe(first);
      await page.keyboard.press('Shift+Tab');
    }
  });

  it('stop at the end of the joint, and the button there keeps the focus', async () => {
    await edit('virabhadrasana-b');
    await field('Part of the body').selectOption('kneeR');
    const straighten = joint('Right knee').getByRole('button', { name: 'Straighten' });
    await straighten.focus();
    for (let tap = 0; tap < 30 && (await straighten.getAttribute('aria-disabled')) !== 'true'; tap += 1) await page.keyboard.press('Enter');
    expect(await straighten.getAttribute('aria-disabled')).toBe('true');
    await expect.poll(focusedText).toBe('Straighten');
    await expect.poll(async () => bendOf(await storedPose(), 'kneeR')).toBe(0);
    await page.keyboard.press('Enter');
    await joint('Right knee').getByRole('button', { name: 'Bend' }).click();
    await page.getByText('Right knee, bent more, 5 degrees.').waitFor();
  });
});

describe('the buttons', () => {
  it('are those of the dot that was tapped, and until then one line says what to do', async () => {
    await edit('tadasana');
    await page.getByText('Pull a dot to move the figure, or tap one for small steps.', { exact: true }).waitFor();
    expect(await joint('Left elbow').count()).toBe(0);
    await page.locator('.pull-dot[data-part=elbowL] .pull-area').click();
    await joint('Left elbow').waitFor();
    await joint('Left shoulder').getByRole('button', { name: 'Away from body' }).waitFor();
    await page.locator('.pull-dot[data-part=head] .pull-area').click();
    await joint('Neck').waitFor();
    expect(await joint('Left elbow').count()).toBe(0);
  });

  it('move the other side along with "Move both sides together"', async () => {
    const text = await edit('tadasana');
    await field('Part of the body').selectOption('kneeL');
    await page.getByText('Move both sides together', { exact: true }).click();
    await joint('Left knee').getByRole('button', { name: 'Bend' }).click();
    await page.getByText('Left knee, bent more, 5 degrees. The right side too.').waitFor();
    await expect.poll(storedText).not.toBe(text);
    const after = await storedPose();
    expect([bendOf(after, 'kneeL'), bendOf(after, 'kneeR')]).toEqual([5, 5]);
    expect(after.shows).toBeUndefined();
  });
});
