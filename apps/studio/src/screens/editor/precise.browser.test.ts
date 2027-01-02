import type { Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import { add, button, field, LAPTOP, open, openForEachTest, page, PHONE, store, title } from '../../../tests/browser/builder-tab.js';
import { libraryHash, mine, poseText } from '../../../tests/store-documents.js';
import type { StoredObject } from '../../store/record.js';

openForEachTest();

const picture = (): Promise<string> => page.locator('.editor-stage .figure-drawing svg').innerHTML();
/** Every number in the drawing, in its order. */
const places = async (): Promise<readonly number[]> => (await picture()).match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
const slider = (label: string): Locator => page.getByRole('slider', { name: label, exact: true });
const number = (label: string): Locator => field(`${label}, degrees`);
const text = (): Locator => field('YAML text');
const problems = (): Locator => page.getByRole('list', { name: 'What is wrong in the text' }).getByRole('listitem');
const storedText = async (id: string): Promise<string> => (await store.read('pose', id))?.text ?? '';
const canUndo = async (): Promise<boolean> => await button('Undo').getAttribute('aria-disabled') === 'false';
const tab = (name: string): Promise<void> => page.getByRole('tab', { name }).click();
const part = (name: string): Locator => page.locator('summary', { hasText: name });

/** The bend of the knee is what `poseText` says. */
const KNEE = 'Flexion / Extension';

const openPrecise = async (id: string): Promise<void> => {
  await open(`#/asana/${id}/edit`);
  await tab('Precise');
  await picture();
};

/** An asana of its own, open at its left knee, which is bent by 10 degrees. */
const openKnee = async (): Promise<void> => {
  await add(poseText('own', 'Own'));
  await openPrecise('own');
  await field('Joint').selectOption('Left knee');
};

const openText = async (): Promise<void> => {
  await add(poseText('own', 'Own'));
  await openPrecise('own');
  await part('Text').click();
};

const addVariationOf = async (base: string): Promise<void> => {
  await add(`asanakit: 4\nkind: pose\nid: mine\nname: Mine\nextends:\n  id: ${base}\n  hash: ${await libraryHash(base)}\ndifficulty: 1\n`);
};

describe('the text of the asana', () => {
  it('that is not valid shows path and reason and leaves the figure as it is', async () => {
    await openText();
    const [figure, before] = [await picture(), await storedText('own')];
    await text().fill((await text().inputValue()).replace('shinL: 10', 'shinL: 999\n    shinQ: 5'));
    await expect.poll(() => problems().allTextContents()).toEqual([
      expect.stringMatching(/^figure\.joints\.shinL \(line 7\): .*360/), expect.stringMatching(/^figure\.joints\.shinQ \(line 8\): .*no such key/),
    ]);
    await page.getByText('Not valid yet, 2 problems.').waitFor();
    expect(await text().getAttribute('aria-invalid')).toBe('true');
    expect(await picture()).toBe(figure);
    await page.waitForTimeout(600);
    expect(await storedText('own')).toBe(before);
    expect(await canUndo()).toBe(false);
    await button('Show line 8').click();
    expect(await text().evaluate((area: HTMLTextAreaElement) => [document.activeElement === area, area.value.slice(area.selectionStart, area.selectionEnd)])).toEqual([true, '    shinQ: 5']);
  });

  it('changes the figure as soon as it is valid, as one step of Undo', async () => {
    await openText();
    const [figure, before] = [await picture(), await text().inputValue()];
    await text().fill(before.replace('shinL: 10', 'shinL: x'));
    await problems().first().waitFor();
    await text().fill(before.replace('shinL: 10', 'shinL: 60'));
    await expect.poll(picture).not.toBe(figure);
    await text().fill(before.replace('shinL: 10', 'shinL: 90'));
    await text().blur();
    expect(await problems().count()).toBe(0);
    await expect.poll(() => storedText('own')).toContain('shinL: 90');
    await button('Undo').click();
    await expect.poll(picture).toBe(figure);
    expect(await text().inputValue()).toBe(before);
    expect(await canUndo()).toBe(false);
  });

  it('cannot turn the asana into another one or into a sheet', async () => {
    await openText();
    const [figure, before] = [await picture(), await text().inputValue()];
    await text().fill(before.replace('id: own', 'id: other'));
    await problems().filter({ hasText: 'id (line 3): an asana keeps its id for ever, so this must be "own"' }).waitFor();
    await text().fill(before.replace('kind: pose', 'kind: sheet'));
    await problems().filter({ hasText: 'kind (line 2)' }).waitFor();
    expect(await picture()).toBe(figure);
  });

  it('that is not valid yet is not lost by another tab, a slider or a closed window', async () => {
    await openText();
    const wrong = (await text().inputValue()).replace('shinL: 10', 'shinL: x');
    await text().fill(wrong);
    await tab('Details');
    await tab('Precise');
    expect(await text().inputValue()).toBe(wrong);
    const question = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const dialog = await question;
    expect(dialog.type()).toBe('beforeunload');
    await dialog.dismiss();
    await field('Joint').selectOption('Left knee');
    await slider(KNEE).fill('40');
    await page.getByText('The asana was changed after you typed this.').waitFor();
    expect(await text().inputValue()).toBe(wrong);
    await button('Done').click();
    await page.waitForFunction(() => location.hash === '#/asana/own');
    await openPrecise('own');
    expect(await text().inputValue()).toBe(wrong);
    await button('Back to the asana as it is').click();
    expect(await text().inputValue()).toContain('shinL: 40');
    expect(await problems().count()).toBe(0);
  });

  it('that is not valid yet goes with the work when that becomes an asana of its own', async () => {
    await openText();
    const was = await store.read('pose', 'own') as StoredObject;
    const wrong = (await text().inputValue()).replace('shinL: 10', 'shinL: x');
    await text().fill(wrong);
    await store.change([{ do: 'replace', was, ...mine(poseText('own', 'Changed there')) }]);
    await field('Joint').selectOption('Left knee');
    await slider(KNEE).fill('40');
    await page.waitForFunction(() => /^#\/asana\/own-.+\/edit$/.test(location.hash));
    const copy = /asana\/(.+)\/edit$/.exec(page.url())?.[1] ?? '';
    await button('Done').click();
    await page.waitForFunction((id) => location.hash === `#/asana/${id}`, copy);
    await openPrecise('own');
    expect(await text().inputValue()).toContain('name: Changed there');
    await openPrecise(copy);
    expect(await text().inputValue()).toBe(wrong.replace('id: own', `id: ${copy}`));
  });

  it('that is typed before the page has come to rest goes with the work too', async () => {
    await add(poseText('own', 'Own'));
    const was = await store.read('pose', 'own') as StoredObject;
    await openPrecise('own');
    // As soon as the field is there, so before the first frame with it: a slow phone draws that late.
    await page.evaluate(() => {
      new MutationObserver((_changes, observer) => {
        const area = document.querySelector<HTMLTextAreaElement>('textarea.source');
        if (area === null) return;
        observer.disconnect();
        area.value = 'asanakit: 4\n';
        area.dispatchEvent(new InputEvent('input', { bubbles: true }));
      }).observe(document.body, { childList: true, subtree: true });
    });
    await part('Text').click();
    await problems().first().waitFor();
    await store.change([{ do: 'replace', was, ...mine(poseText('own', 'Changed there')) }]);
    await field('Joint').selectOption('Left knee');
    await slider(KNEE).fill('40');
    await page.waitForFunction(() => /^#\/asana\/own-.+\/edit$/.test(location.hash));
    const copy = /asana\/(.+)\/edit$/.exec(page.url())?.[1] ?? '';
    await open('#/library');
    await title('Library').waitFor();
    await openPrecise(copy);
    expect(await text().inputValue()).toBe('asanakit: 4\n');
  });

  it('that is not valid yet counts for as long as the page is there: the browser asks before it closes the window, and stops when it is given up', async () => {
    await openText();
    await text().fill('asanakit: 4\n');
    await problems().first().waitFor();
    await open('#/library');
    await title('Library').waitFor();
    const question = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    await (await question).dismiss();
    await openPrecise('own');
    await button('Back to the asana as it is').click();
    await open('#/library');
    await title('Library').waitFor();
    const gone = page.waitForEvent('close');
    await page.close({ runBeforeUnload: true });
    await gone;
  });

  it('that is not valid yet is there again in the next copy of an asana of the Library, though nothing of the first was stored', async () => {
    await openPrecise('tadasana');
    await part('Text').click();
    const before = await text().inputValue();
    const id = /^id: (.+)$/m.exec(before)?.[1] ?? '';
    await text().fill(before.replace('name: ', 'nam: '));
    const wrong = await problems().allTextContents();
    await open('#/library');
    await title('Library').waitFor();
    await openPrecise('tadasana');
    const now = /^id: (.+)$/m.exec(await text().inputValue())?.[1] ?? '';
    expect(now).not.toBe(id);
    expect(await text().inputValue()).toBe(before.replace('name: ', 'nam: ').replace(`id: ${id}`, `id: ${now}`));
    expect(await problems().allTextContents()).toEqual(wrong);
    expect(await page.getByText('The asana was changed after you typed this.').count()).toBe(0);
  });

  it('of a variation is whole, and only what differs is stored', async () => {
    await addVariationOf('virabhadrasana-b');
    await openPrecise('mine');
    await part('Text').click();
    const whole = await text().inputValue();
    expect(whole).toContain('thighL:');
    expect(whole).not.toContain('extends:');
    await text().fill(whole.replace(/^difficulty: 1$/m, 'difficulty: 5'));
    await expect.poll(() => storedText('mine')).toContain('difficulty: 5');
    expect(await storedText('mine')).toContain('extends:');
    expect(await storedText('mine')).not.toContain('thighL:');
  });
});

describe('the slider of a joint', () => {
  it('is one step of Undo from the touch to the end, and says the term and the degrees', async () => {
    await openKnee();
    const figure = await picture();
    // The hand scrolls the panel first, where the slider lies below the joint.
    await slider(KNEE).scrollIntoViewIfNeeded();
    const box = await slider(KNEE).boundingBox();
    if (box === null) throw new Error('no slider');
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2);
    await page.mouse.down();
    for (const share of [0.3, 0.4, 0.5, 0.6]) await page.mouse.move(box.x + box.width * share, box.y + box.height / 2);
    await expect.poll(picture).not.toBe(figure);
    await page.mouse.up();
    const degrees = await slider(KNEE).inputValue();
    expect(Number(degrees)).toBeGreaterThan(70);
    expect(await slider(KNEE).getAttribute('aria-valuetext')).toBe(`Flexion ${degrees}°`);
    expect(await number(KNEE).inputValue()).toBe(degrees);
    await expect.poll(() => storedText('own')).toContain(`shinL: ${degrees}`);
    await button('Undo').click();
    await expect.poll(picture).toBe(figure);
    expect(await canUndo()).toBe(false);
  });

  it('goes with the keys, by one degree, and a key that is held is one step', async () => {
    await openKnee();
    await slider(KNEE).focus();
    await page.keyboard.press('ArrowRight');
    expect(await number(KNEE).inputValue()).toBe('11');
    for (let times = 0; times < 5; times += 1) await page.keyboard.down('ArrowRight');
    await page.keyboard.up('ArrowRight');
    expect(await number(KNEE).inputValue()).toBe('16');
    await button('Undo').click();
    expect(await number(KNEE).inputValue()).toBe('11');
    await button('Undo').click();
    expect(await number(KNEE).inputValue()).toBe('10');
  });

  it('can be moved with the keys at every joint, at the whole figure and at the camera', async () => {
    await add(poseText('own', 'Own'));
    await openPrecise('own');
    await part('Camera').click();
    const joints = await field('Joint').locator('option').allTextContents();
    expect(joints).toHaveLength(22);
    let moved = 0;
    for (const joint of joints) {
      await field('Joint').selectOption(joint);
      for (const one of await page.getByRole('slider').all()) {
        const [before, max] = [await one.inputValue(), await one.getAttribute('max')];
        await one.focus();
        await page.keyboard.press(before === max ? 'ArrowLeft' : 'ArrowRight');
        expect(await one.inputValue(), `${joint}, ${await one.getAttribute('aria-label')}`).not.toBe(before);
        moved += 1;
      }
    }
    // Three each, but only two at two knees and two elbows, and three of the camera each time.
    expect(moved).toBe(22 * 6 - 4);
  });

  it('ends where the joint ends, and a typed number may go on; then the body check says so, and nobody twice', async () => {
    await openKnee();
    await slider(KNEE).focus();
    await page.keyboard.press('End');
    expect(await number(KNEE).inputValue()).toBe('160');
    await page.getByText('Flexion 160°. Range: extension 8° to flexion 160°.').waitFor();
    await number(KNEE).fill('175');
    await page.keyboard.press('Enter');
    await page.locator('.message-warning', { hasText: 'The left knee bends further than a knee can.' }).waitFor();
    expect(await page.getByText('further than').count()).toBe(1);
    await number(KNEE).fill('');
    await number(KNEE).blur();
    expect(await number(KNEE).inputValue()).toBe('175');
    await number(KNEE).fill('9999');
    await number(KNEE).blur();
    expect(await number(KNEE).inputValue()).toBe('360');
  });

  it('lets a knee turn as far as its bend allows, and keeps the turn of one that is straightened', async () => {
    const TURN = 'External rotation / Internal rotation';
    const ends = async (): Promise<readonly (string | null)[]> => [await slider(TURN).getAttribute('min'), await slider(TURN).getAttribute('max')];
    await add(poseText('own', 'Own').replace('figure:', 'shows: left\nfigure:'));
    await openPrecise('own');
    await field('Joint').selectOption('Left knee');
    expect(await ends()).toEqual(['-14', '27']);
    await slider(KNEE).fill('90');
    await expect.poll(ends).toEqual(['-30', '45']);
    await slider(TURN).fill('40');
    await slider(KNEE).fill('0');
    await expect.poll(ends).toEqual(['-10', '23']);
    await page.getByText('External rotation 40°. Range: internal rotation 10° to external rotation 23°.').waitFor();
    expect(await number(TURN).inputValue()).toBe('40');
    const finding = page.locator('.message-warning', { hasText: 'The left knee turns further than' });
    await finding.waitFor();
    await expect.poll(() => storedText('own')).toMatch(/twist: 40|externalRotation: 40/);
    await slider(KNEE).fill('90');
    await expect.poll(() => slider(TURN).inputValue()).toBe('40');
    await finding.waitFor({ state: 'detached' });
  });

  it('turns both sides when that is asked for', async () => {
    await openKnee();
    await page.locator('.check-row', { hasText: 'Both sides' }).click();
    await slider(KNEE).fill('50');
    await expect.poll(() => storedText('own')).toMatch(/shinL: 50\n\s+shinR: 50/);
  });
});

describe('from a direction to joint angles', () => {
  it('the figure stays, the body check says what it finds, the panel says why it does now, and Undo takes it back', async () => {
    // Its right knee is given by a direction and bends sideways by 5 degrees, which only joint angles show.
    await addVariationOf('parighasana');
    await openPrecise('mine');
    await field('Joint').selectOption('Right knee');
    await slider('Azimuth').waitFor();
    const before = await places();
    await page.waitForTimeout(600);
    expect(await page.locator('.message-warning').count()).toBe(0);
    await page.getByText('Joint angles', { exact: true }).click();
    await page.locator('.message-warning', { hasText: 'The right knee bends sideways, and a knee cannot do that.' }).waitFor();
    await page.getByText('The figure has not moved.').waitFor();
    const after = await places();
    expect(after).toHaveLength(before.length);
    // A joint angle is written with a few decimals, so the last one of the drawing may differ.
    expect(Math.max(...after.map((place, index) => Math.abs(place - (before[index] ?? 0))))).toBeLessThan(0.01);
    await page.getByText('This joint has no such movement. 0 takes it out.').waitFor();
    await button('Undo').click();
    await slider('Azimuth').waitFor();
    expect(await page.getByText('The figure has not moved.').count()).toBe(0);
    await page.locator('.message-warning').waitFor({ state: 'detached' });
  });

  it('nothing is said when nothing is found', async () => {
    await addVariationOf('virabhadrasana-b');
    await openPrecise('mine');
    await field('Joint').selectOption('Left elbow');
    await page.getByText('Direction', { exact: true }).click();
    await slider('Elevation').waitFor();
    await page.getByText('Joint angles', { exact: true }).click();
    await slider(KNEE).waitFor();
    await page.waitForTimeout(600);
    expect(await page.locator('.message').filter({ hasText: /not moved|elbow/ }).count()).toBe(0);
  });

  it('a bone that points straight up has no azimuth to turn', async () => {
    await openKnee();
    await page.getByText('Direction', { exact: true }).click();
    await number('Elevation').fill('90');
    await number('Elevation').blur();
    await page.getByText('A bone that points straight up has no azimuth.').waitFor();
    expect(await slider('Azimuth').isDisabled()).toBe(true);
  });
});

describe('the camera and the muscles', () => {
  it('turn the figure that is seen, also when another view was chosen before', async () => {
    await add(poseText('own', 'Own'));
    await openPrecise('own');
    await part('Camera').click();
    const front = await picture();
    await page.getByRole('radiogroup', { name: 'Seen from' }).getByText('Top').click();
    await expect.poll(picture).not.toBe(front);
    const top = await picture();
    await slider('Azimuth').fill('40');
    await expect.poll(picture).not.toBe(top);
    expect(await picture()).not.toBe(front);
    expect(await field('Drawn from').locator('option:checked').textContent()).toBe('Its own angles');
    await expect.poll(() => storedText('own')).toMatch(/camera:.*azimuth: 40/s);
    await field('Drawn from').selectOption('Back');
    await expect.poll(() => storedText('own')).toContain('camera: back');
    await button('Undo').click();
    await button('Undo').click();
    await expect.poll(picture).toBe(front);
  });

  it('are stored, each kind of work by itself', async () => {
    await add(poseText('own', 'Own'));
    await openPrecise('own');
    await part('Muscles').click();
    const hint = page.getByText('The figure shows them in the style Anatomy.');
    await hint.waitFor();
    await page.getByRole('button', { name: 'Draw as Anatomy' }).click();
    await page.locator('.editor-figure svg[data-style="anatomy"]').waitFor();
    await expect.poll(() => hint.count()).toBe(0);
    await page.locator('.check-row', { hasText: 'Quadriceps' }).click();
    await page.getByText('Stretched', { exact: true }).click();
    expect(await page.getByRole('checkbox', { name: 'Quadriceps' }).isChecked()).toBe(false);
    await page.locator('.check-row', { hasText: 'Hamstrings' }).click();
    await expect.poll(() => storedText('own')).toMatch(/engaged:\s*(- |\[ ?)quadriceps[\s\S]*stretched:\s*(- |\[ ?)hamstrings/);
  });

  it('can be named on one side, which both sides together show as a part', async () => {
    await add(poseText('own', 'Own'));
    await openPrecise('own');
    await part('Muscles').click();
    const side = (name: string): Locator => page.getByRole('radiogroup', { name: 'On which side' }).getByText(name, { exact: true });
    const quadriceps = page.getByRole('checkbox', { name: 'Quadriceps' });
    await side('Left').click();
    await page.locator('.check-row', { hasText: 'Quadriceps' }).click();
    await expect.poll(() => storedText('own')).toMatch(/engaged:\s*(- |\[ ?)quadricepsL/);
    await side('Right').click();
    expect(await quadriceps.isChecked()).toBe(false);
    await side('Both sides').click();
    expect(await quadriceps.evaluate((box) => (box as HTMLInputElement).indeterminate)).toBe(true);
    await page.locator('.check-row', { hasText: 'Quadriceps' }).click();
    await expect.poll(() => storedText('own')).toMatch(/engaged:\s*(- |\[ ?)quadriceps\b/);
  });
});

describe('the parts of the tab', () => {
  it('stay open or shut for as long as the page is there, and open with the keys', async () => {
    await openKnee();
    await part('Muscles').focus();
    await page.keyboard.press('Enter');
    await page.getByRole('group', { name: 'Trunk' }).waitFor();
    await tab('Details');
    await tab('Precise');
    expect(await page.getByRole('group', { name: 'Trunk' }).count()).toBe(1);
    expect(await field('Joint').locator('option:checked').textContent()).toBe('Left knee');
    expect(await field('YAML text').count()).toBe(0);
  });

  it.each([PHONE, LAPTOP])('fit into %o, with room for a finger at everything', async (size) => {
    await page.setViewportSize(size);
    await openKnee();
    for (const name of ['Camera', 'Muscles', 'Text']) await part(name).click();
    await text().fill('asanakit: 4\nkind: pose\nid: own\nname: Own\nfigure: { joints: { shinQ: 1 } }\n');
    await problems().first().waitFor();
    const panel = page.locator('.editor-panel [role=tabpanel]');
    expect(await panel.evaluate((one) => one.scrollWidth - one.clientWidth)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    const low = await panel.locator('button, summary, select, textarea, input[type=range], label:has(input)').evaluateAll((all) =>
      all.filter((one) => one.getBoundingClientRect().height < 44).map((one) => one.outerHTML));
    expect(low).toEqual([]);
  });
});
