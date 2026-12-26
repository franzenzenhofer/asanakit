import { describe, expect, it } from 'vitest';
import { add, button, field, open, openForEachTest, page, store } from '../../../tests/browser/builder-tab.js';
import { bundledText, libraryHash, poseOf, poseText } from '../../../tests/store-documents.js';

openForEachTest();

const original = poseOf(bundledText('virabhadrasana-b'));
const CUES = 'Cues, one on each line';
const storedText = async (id: string): Promise<string> => (await store.read('pose', id))?.text ?? '';

const practiceIn = (text: string): readonly string[] => (text.match(/^(breath|difficulty|drishti): .*$/gm) ?? []).toSorted();

/** Warrior II with a straight right leg, and open at its details. */
const openVariation = async (): Promise<void> => {
  await add(`asanakit: 3\nkind: pose\nid: short\nname: Short stance\nextends:\n  id: virabhadrasana-b\n  hash: ${await libraryHash('virabhadrasana-b')}\nfigure:\n  joints:\n    shinR: 0\n`);
  await openDetails('short');
};

const openDetails = async (id: string): Promise<void> => {
  await open(`#/asana/${id}/edit`);
  await page.getByRole('tab', { name: 'Details' }).click();
};

describe('the details of an asana', () => {
  it('shows edited cues in the asana view, one for each line', async () => {
    await openVariation();
    expect(await field(CUES).inputValue()).toBe(original.cues.join('\n'));
    await field(CUES).fill('Root the back heel\n\nReach through both arms');
    await button('Done').click();
    await page.waitForFunction(() => location.hash === '#/asana/short');
    await page.getByText('Root the back heel').waitFor();
    await page.getByText('Reach through both arms').waitFor();
    for (const cue of original.cues) expect(await page.getByText(cue, { exact: true }).count()).toBe(0);
  });

  it('gives a cleared field the value of the original again, and says so while it is empty', async () => {
    await openVariation();
    for (const [label, own, back] of [['Sanskrit name', 'Something else', original.sanskrit ?? ''], [CUES, 'One cue', original.cues.join('\n')]] as const) {
      await field(label).fill(own);
      await field(label).blur();
      await expect.poll(() => storedText('short')).toContain(own);
      await field(label).fill('');
      await page.getByText(`Left empty, it is as in ${original.name}.`).waitFor();
      expect(await field(label).inputValue()).toBe('');
      await field(label).blur();
      expect(await field(label).inputValue()).toBe(back);
      expect(await page.getByText('Left empty').count()).toBe(0);
    }
    await expect.poll(() => storedText('short')).not.toMatch(/sanskrit|cues/);
  });

  it('is one step of Undo for each field, however many letters it had', async () => {
    await openVariation();
    await field('Sanskrit name').fill('');
    await field('Sanskrit name').pressSequentially('Vira');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
    await field(CUES).press('ControlOrMeta+End');
    await field(CUES).pressSequentially(' now');
    // A finger on the list takes the focus with it.
    await field('Level').focus();
    await field('Level').selectOption('5');
    await button('Undo').click();
    expect(await field('Level').inputValue()).toBe(String(original.difficulty));
    expect(await field(CUES).inputValue()).toContain(' now');
    await button('Undo').click();
    expect(await field(CUES).inputValue()).toBe(original.cues.join('\n'));
    expect(await field('Sanskrit name').inputValue()).toBe('Vira');
    await button('Undo').click();
    expect(await field('Sanskrit name').inputValue()).toBe(original.sanskrit);
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
  });

  it('stores breath, gaze and level, and marks what the original has', async () => {
    await openVariation();
    const levels = await field('Level').locator('option').allTextContents();
    expect(levels).toContain(`Level ${original.difficulty}, as in ${original.name}`);
    expect(levels).not.toContain('Not said');
    await field('Breath').selectOption('hold');
    await field('Gaze').selectOption('nabhi');
    await field('Level').selectOption('4');
    await expect.poll(() => storedText('short')).toMatch(/difficulty: 4/);
    expect(practiceIn(await storedText('short'))).toEqual(['breath: hold', 'difficulty: 4', 'drishti: nabhi']);
  });

  it('starts empty for an asana that says nothing, and a cleared field says nothing again', async () => {
    await add(poseText('own', 'Own'));
    await openDetails('own');
    expect(await field('Sanskrit name').inputValue()).toBe('');
    expect(await field('Breath').inputValue()).toBe('unsaid');
    await field('Breath').selectOption('inhale');
    await field('Sanskrit name').fill('Svastha');
    await field('Sanskrit name').blur();
    await expect.poll(() => storedText('own')).toContain('sanskrit: Svastha');
    await field('Sanskrit name').fill('');
    expect(await page.getByText('Left empty').count()).toBe(0);
    await field('Sanskrit name').blur();
    await field('Breath').selectOption('unsaid');
    await expect.poll(() => storedText('own')).not.toMatch(/sanskrit|breath/);
  });
});
