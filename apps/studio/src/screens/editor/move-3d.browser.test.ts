import { LANDMARK_IDS, type PoseSpec } from '@franzenzenhofer/asanakit-engine';
import type { CDPSession, Locator } from 'playwright';
import { beforeEach, describe, expect, it } from 'vitest';
import { add, button, field, open, openForEachTest, openMove, page, store, storedAtRest } from '../../../tests/browser/builder-tab.js';
import { apart, placeOf } from '../../../tests/pose-places.js';
import { bundledText, poseOf } from '../../../tests/store-documents.js';
import type { PartId } from '../../engine/drag.js';

openForEachTest();

interface Place {
  readonly x: number;
  readonly y: number;
}

let touch: CDPSession;
beforeEach(async () => { touch = await page.context().newCDPSession(page); });

const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: Place): Promise<unknown> =>
  touch.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [at] });

const dot = (part: PartId): Locator => page.locator(`.pull-dot[data-part=${part}]`);

const middleOf = async (part: PartId): Promise<Place> => {
  const box = await dot(part).locator('.pull-mark').boundingBox();
  if (box === null) throw new Error(`no dot for ${part}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const away = (one: Place, other: Place): number => Math.hypot(one.x - other.x, one.y - other.y);

const pictures = (count: number): Promise<unknown> =>
  page.evaluate(async (left) => { for (let i = 0; i < left; i += 1) await new Promise((done) => { requestAnimationFrame(done); }); }, count);

/** Until the figure has followed the finger as far as it goes: every dot is, to the last digit, where it was some pictures ago. */
const settled = async (part: PartId): Promise<Place> => {
  const dots = (): Promise<string> => page.locator('.pull-dot').evaluateAll((all) => all.map((one) => one.getAttribute('transform')).sort().join());
  let before = await dots();
  // Twice the same, because a busy machine can need longer than six pictures for one step.
  for (let same = 0; same < 2;) {
    await pictures(6);
    const now = await dots();
    same = now === before ? same + 1 : 0;
    before = now;
  }
  return middleOf(part);
};

const storedText = async (): Promise<string> => (await store.read('pose', 'own'))?.text ?? '';
const canvas = (): Locator => page.locator('.editor-stage canvas');
const angle = (label: string): Locator => page.getByRole('radiogroup', { name: 'Seen from' }).getByText(label, { exact: true });
const way = (label: '2D' | '3D'): Locator => page.getByRole('radiogroup', { name: 'Show the figure in' }).getByText(label, { exact: true });
const seenFrom = (): Promise<string | null> => page.getByRole('slider', { name: 'Turn the figure with the arrow keys' }).getAttribute('aria-valuetext');

const edit = async (): Promise<string> => {
  const { text } = await add(bundledText('virabhadrasana-b').replace(/^id: .+$/m, 'id: own'));
  await open('#/asana/own/edit');
  await openMove();
  await dot('hips').waitFor();
  await angle('Front').click();
  await settled('hips');
  return text;
};

const show3d = async (): Promise<void> => {
  await way('3D').click();
  await canvas().waitFor();
  await dot('hips').waitFor();
  await settled('hips');
};

/** Pixels for one body height as far from the camera as the hands, which are level in this asana and as near as each other. */
const pixelsPerBody = async (text: string): Promise<number> => {
  const pose = poseOf(text);
  return away(await middleOf('handL'), await middleOf('handR')) / Math.abs(placeOf(pose, 'handTipL')[0] - placeOf(pose, 'handTipR')[0]);
};

/**
 * A finger pulls a part by a way of the room, in body heights, and lifts when the figure is there. The first step is half of it: a finger
 * pulls from a few pixels on, and with smaller steps the figure in 3D, which is smaller, would begin one step later than the drawing.
 */
const pull = async (part: PartId, [right, up]: readonly [number, number], body: number): Promise<void> => {
  const from = await middleOf(part);
  await send('touchStart', from);
  for (let step = 4; step <= 8; step += 1) {
    await send('touchMove', { x: from.x + (right * body * step) / 8, y: from.y - (up * body * step) / 8 });
    await settled(part);
  }
  await send('touchEnd');
};

/**
 * Two pulls never end on the same part of a pixel, and that is enough for another whole degree here or there. So every joint may be
 * a hundredth of the body height away, which is a pixel and a half in 3D, and all that is not a number of the figure is the same.
 */
const expectSameAsana = (text: string, other: string): void => {
  const [one, two] = [text, other].map(poseOf) as [PoseSpec, PoseSpec];
  expect({ ...one, figure: undefined }).toEqual({ ...two, figure: undefined });
  expect(LANDMARK_IDS.filter((id) => apart(one, two, id) > 0.01)).toEqual([]);
};

describe('a finger on a dot in 3D', () => {
  it.each([['handR', [-0.05, 0.12]], ['hips', [0, -0.09]]] as const)('gives the same asana as the same pull in 2D from the same angle: %s', async (part, by) => {
    const text = await edit();
    await pull(part, by, await pixelsPerBody(text));
    const drawn = await storedAtRest('own', text);
    await button('Undo').click();
    await expect.poll(storedText).toBe(text);
    await show3d();
    await pull(part, by, await pixelsPerBody(text));
    expectSameAsana(await storedAtRest('own', text), drawn);
    await button('Undo').click();
    await expect.poll(storedText).toBe(text);
  });

  it('keeps the dot under it, and does not turn the camera', async () => {
    await edit();
    await show3d();
    const [before, hand] = [await seenFrom(), await middleOf('handL')];
    await send('touchStart', { x: hand.x - 8, y: hand.y + 6 });
    // As far as the arm reaches: on a phone the figure in 3D is 155 pixels tall.
    for (let step = 1; step <= 10; step += 1) {
      await send('touchMove', { x: hand.x - 8 - 2.5 * step, y: hand.y + 6 - 3.5 * step });
      await pictures(1);
    }
    await expect.poll(async () => away(await middleOf('handL'), { x: hand.x - 25, y: hand.y - 35 }), { timeout: 5000 }).toBeLessThan(2);
    await send('touchEnd');
    expect(await seenFrom()).toBe(before);
    expect(await field('Part of the body').inputValue()).toBe('handL');
  });
});

describe('a finger beside the dots', () => {
  it('turns the camera, the dots go along, and the asana stays as it is', async () => {
    const text = await edit();
    await show3d();
    const [before, hand, box] = [await seenFrom(), await middleOf('handL'), await canvas().boundingBox()];
    const from = { x: (box?.x ?? 0) + 30, y: (box?.y ?? 0) + 30 };
    await send('touchStart', from);
    for (let step = 1; step <= 10; step += 1) await send('touchMove', { x: from.x + 8 * step, y: from.y });
    await send('touchEnd');
    await expect.poll(seenFrom).not.toBe(before);
    expect(away(await settled('handL'), hand)).toBeGreaterThan(10);
    await angle('As turned').waitFor();
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
    expect(await storedText()).toBe(text);
  });
});

describe('the dots in 3D', () => {
  it('are gone while the original is shown, and stay with another tab', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await openMove();
    await dot('hips').waitFor();
    await show3d();
    await button('Hold to see original').focus();
    await page.keyboard.press('Enter');
    await dot('hips').waitFor({ state: 'detached' });
    await page.keyboard.press('Enter');
    await dot('hips').waitFor();
    await page.getByRole('tab', { name: 'Details' }).click();
    await field('Name of this asana').waitFor();
    await dot('hips').waitFor();
    expect(await canvas().count()).toBe(1);
  });

  it('follow a tap on the buttons, and are there in 2D again from the angle that was found', async () => {
    await edit();
    await show3d();
    await field('Part of the body').selectOption('kneeR');
    const before = await settled('hips');
    // Over a planted foot the hips rise.
    for (let tap = 0; tap < 4; tap += 1) await button('Straighten').click();
    await expect.poll(async () => before.y - (await middleOf('hips')).y).toBeGreaterThan(5);
    await page.getByRole('slider', { name: 'Turn the figure with the arrow keys' }).press('ArrowRight');
    await way('2D').click();
    await page.locator('.editor-stage .figure-drawing > svg').waitFor();
    await dot('hips').waitFor();
    await angle('As turned').waitFor();
  });
});
