import type { CDPSession, Locator } from 'playwright';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { add, button, field, LAPTOP, open, openForEachTest, page, store, storedAtRest } from '../../../tests/browser/builder-tab.js';
import { apart, bodyFaults, placeOf } from '../../../tests/pose-places.js';
import { bundledText, poseOf } from '../../../tests/store-documents.js';
import type { PartId } from '../../engine/drag.js';

openForEachTest();

type Asana = ReturnType<typeof poseOf>;

interface Place {
  readonly x: number;
  readonly y: number;
}

let touch: CDPSession;
beforeEach(async () => { touch = await page.context().newCDPSession(page); });

const send = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', at?: Place): Promise<unknown> =>
  touch.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [at] });

/** One picture on the screen, so that a finger is as slow as a real one. */
const nextPicture = (): Promise<unknown> => page.evaluate(() => new Promise((done) => { requestAnimationFrame(done); }));

/** The finger goes on in as many steps as pictures, and stays down. */
const glide = async (from: Place, to: Place, steps = 20): Promise<void> => {
  for (let step = 1; step <= steps; step += 1) {
    await send('touchMove', { x: from.x + ((to.x - from.x) * step) / steps, y: from.y + ((to.y - from.y) * step) / steps });
    await nextPicture();
  }
};

const dot = (part: PartId): Locator => page.locator(`.pull-dot[data-part=${part}]`);

const middleOf = async (part: PartId): Promise<Place> => {
  const box = await dot(part).locator('.pull-mark').boundingBox();
  if (box === null) throw new Error(`no dot for ${part}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const away = (one: Place, other: Place): number => Math.hypot(one.x - other.x, one.y - other.y);

/** An asana of the Library as one that belongs to the teacher, open in the editor. */
const edit = async (id: string): Promise<string> => {
  const { text } = await add(bundledText(id).replace(/^id: .+$/m, 'id: own'));
  await open('#/asana/own/edit');
  await dot('hips').waitFor();
  return text;
};

const storedText = async (): Promise<string> => (await store.read('pose', 'own'))?.text ?? '';
const storedPose = async (): Promise<Asana> => poseOf(await storedText());

/** How many pixels one body height has: from the hips to the higher foot, whose places in the room are known. */
const pixelsPerBody = async (pose: Asana): Promise<number> => {
  const [hips, foot] = [await middleOf('hips'), await middleOf('footL')];
  return (foot.y - hips.y) / (placeOf(pose, 'hipCenter')[1] - placeOf(pose, 'toeL')[1]);
};

const canUndo = async (): Promise<boolean> => (await button('Undo').getAttribute('aria-disabled')) !== 'true';

describe('a finger on a dot', () => {
  it('lowers the hips of Warrior II by 10 percent: both feet stay, the body has no fault, and one Undo gives the same YAML', async () => {
    const text = await edit('virabhadrasana-b');
    const before = poseOf(text);
    const hips = await middleOf('hips');
    const to = { x: hips.x, y: hips.y + 0.1 * (await pixelsPerBody(before)) };
    await send('touchStart', hips);
    await glide(hips, to);
    await send('touchEnd');
    const after = poseOf(await storedAtRest('own', text));
    expect(placeOf(before, 'hipCenter')[1] - placeOf(after, 'hipCenter')[1]).toBeCloseTo(0.1, 2);
    for (const foot of ['ankleL', 'toeL', 'ankleR', 'toeR'] as const) expect(apart(before, after, foot)).toBeLessThan(0.01);
    expect(bodyFaults(after)).toEqual([]);
    await button('Undo').click();
    await expect.poll(storedText).toBe(text);
    expect(await canUndo()).toBe(false);
  });

  it('keeps the dot under it all the way, also where it did not hit the middle', async () => {
    await edit('virabhadrasana-b');
    const hand = await middleOf('handL');
    const from = { x: hand.x + 9, y: hand.y - 7 };
    await send('touchStart', from);
    for (const to of [{ x: from.x - 12, y: from.y - 30 }, { x: from.x - 40, y: from.y - 60 }, { x: from.x - 10, y: from.y + 20 }]) {
      await glide(from, to, 10);
      await expect.poll(async () => away(await middleOf('handL'), { x: to.x - 9, y: to.y + 7 })).toBeLessThan(2);
    }
    await send('touchEnd');
  });

  it('moves no dot that is planted, and the picture keeps its place and its scale', async () => {
    await edit('virabhadrasana-b');
    const mat = page.locator('.editor-stage .figure-drawing [data-prop=mat]').first();
    const [ground, left, right, hand] = [await mat.boundingBox(), await middleOf('footL'), await middleOf('footR'), await middleOf('handL')];
    await send('touchStart', hand);
    await glide(hand, { x: hand.x - 40, y: hand.y - 70 });
    expect(await mat.boundingBox()).toEqual(ground);
    expect(away(await middleOf('footL'), left)).toBeLessThan(0.5);
    expect(away(await middleOf('footR'), right)).toBeLessThan(0.5);
    await send('touchEnd');
  });

  it('that only taps picks the part and changes nothing', async () => {
    const text = await edit('virabhadrasana-b');
    await send('touchStart', await middleOf('kneeL'));
    await send('touchEnd');
    await expect.poll(() => field('Part of the body').inputValue()).toBe('kneeL');
    expect(await dot('kneeL').getAttribute('data-picked')).toBe('true');
    expect(await canUndo()).toBe(false);
    expect(await storedText()).toBe(text);
  });

  it('that the system takes away leaves the asana as it was, without a step', async () => {
    const text = await edit('virabhadrasana-b');
    const hand = await middleOf('handL');
    await send('touchStart', hand);
    await glide(hand, { x: hand.x - 40, y: hand.y - 60 });
    expect(away(await middleOf('handL'), hand)).toBeGreaterThan(40);
    await send('touchCancel');
    await expect.poll(async () => away(await middleOf('handL'), hand)).toBeLessThan(0.5);
    expect(await canUndo()).toBe(false);
    await page.waitForTimeout(600);
    expect(await storedText()).toBe(text);
  });
});

describe('the mouse', () => {
  it('pulls on outside of the window, and one step is there when it comes back', async () => {
    const text = await edit('virabhadrasana-b');
    const hand = await middleOf('handR');
    await page.mouse.move(hand.x, hand.y);
    await page.mouse.down();
    await page.mouse.move(hand.x + 5, hand.y - 30, { steps: 5 });
    await page.mouse.move(-60, -40, { steps: 10 });
    await expect.poll(async () => (await middleOf('handR')).y).toBeLessThan(hand.y - 40);
    await page.mouse.up();
    await expect.poll(storedText).not.toBe(text);
    const there = await middleOf('handR');
    await page.mouse.move(200, 300, { steps: 5 });
    expect(await middleOf('handR')).toEqual(there);
    await button('Undo').click();
    await expect.poll(storedText).toBe(text);
    expect(await canUndo()).toBe(false);
  });

  it('gives the pull up with Escape', async () => {
    await edit('virabhadrasana-b');
    const hand = await middleOf('handL');
    await page.mouse.move(hand.x, hand.y);
    await page.mouse.down();
    await page.mouse.move(hand.x - 30, hand.y - 50, { steps: 5 });
    await expect.poll(async () => away(await middleOf('handL'), hand)).toBeGreaterThan(30);
    await page.keyboard.press('Escape');
    await expect.poll(async () => away(await middleOf('handL'), hand)).toBeLessThan(0.5);
    await page.mouse.move(hand.x - 60, hand.y - 50, { steps: 5 });
    await page.mouse.up();
    expect(await canUndo()).toBe(false);
  });
});

describe('the floor', () => {
  const pullFoot = async (up: number): Promise<void> => {
    const foot = await middleOf('footL');
    await send('touchStart', foot);
    await glide(foot, { x: foot.x, y: foot.y - up });
    await send('touchEnd');
  };

  /** Of the lower one, above the floor. */
  const heightOf = async (...points: readonly ('ankleL' | 'toeL')[]): Promise<number> => {
    const pose = await storedPose();
    return Math.min(...points.map((point) => placeOf(pose, point)[1]));
  };

  it('takes a foot that comes near it, and holds it from then on', async () => {
    const text = await edit('virabhadrasana-b');
    const body = await pixelsPerBody(poseOf(text));
    await pullFoot(0.2 * body);
    await expect.poll(async () => (await storedPose()).contact).not.toContain('toeL');
    expect(await dot('footL').getAttribute('data-planted')).toBe('false');
    const above = await heightOf('ankleL', 'toeL');
    await pullFoot((0.02 - above) * body);
    await page.getByText('The left foot is held on the floor.').waitFor();
    await expect.poll(async () => (await storedPose()).contact).toContain('toeL');
    expect(await heightOf('ankleL', 'toeL')).toBeCloseTo(0, 2);
    expect(await dot('footL').getAttribute('data-planted')).toBe('true');
  });

  it('lets a part go by its button, and that is a step of its own', async () => {
    const text = await edit('virabhadrasana-b');
    await field('Part of the body').selectOption('footL');
    await button('Release').click();
    await page.getByText('The left foot is on the floor, but not held there.').waitFor();
    await expect.poll(async () => (await storedPose()).contact).toEqual(['toeR']);
    await button('Undo').click();
    await expect.poll(storedText).toBe(text);
  });
});

describe('what the original says of itself', () => {
  it('leaves the asana with the pull that makes it false: nobody is asked, the file has no fault, and one Undo brings both back', async () => {
    const text = await edit('virabhadrasana-b');
    const hand = await middleOf('handL');
    const body = await pixelsPerBody(poseOf(text));
    await send('touchStart', hand);
    await glide(hand, { x: hand.x - 0.05 * body, y: hand.y - 0.2 * body });
    await send('touchEnd');
    const after = poseOf(await storedAtRest('own', text));
    const claims = poseOf(text).expect ?? [];
    expect(after.expect?.length).toBeLessThan(claims.length);
    expect(claims).toEqual(expect.arrayContaining([...after.expect ?? []]));
    expect(bodyFaults(after)).toEqual([]);
    await page.waitForTimeout(600);
    expect(await page.locator('.message-warning').count()).toBe(0);
    await button('Undo').click();
    await expect.poll(storedText).toBe(text);
  });

  it('is there as before when the finger comes back', async () => {
    const text = await edit('virabhadrasana-b');
    const hand = await middleOf('handL');
    await send('touchStart', hand);
    await glide(hand, { x: hand.x, y: hand.y - 40 });
    await glide({ x: hand.x, y: hand.y - 40 }, hand);
    await send('touchEnd');
    const after = poseOf(await storedAtRest('own', text));
    expect(after.expect).toEqual(poseOf(text).expect);
  });
});

describe('both sides', () => {
  const raise = async (): Promise<void> => {
    const hand = await middleOf('handL');
    await send('touchStart', hand);
    await glide(hand, { x: hand.x + 30, y: hand.y - 80 });
    await send('touchEnd');
  };

  it('move together, and the asana stays alike', async () => {
    const text = await edit('tadasana');
    await page.getByText('Move both sides together', { exact: true }).click();
    await raise();
    const after = poseOf(await storedAtRest('own', text));
    expect(placeOf(after, 'handTipL')[1]).toBeGreaterThan(placeOf(poseOf(text), 'handTipL')[1] + 0.1);
    expect(placeOf(after, 'handTipR')[1]).toBeCloseTo(placeOf(after, 'handTipL')[1], 5);
    expect(after.shows).toBeUndefined();
  });

  it('are not alike any more after a pull of one, and the asana says which side it shows', async () => {
    const text = await edit('tadasana');
    await raise();
    const after = poseOf(await storedAtRest('own', text));
    expect(after.shows).toBe('left');
    expect(apart(after, poseOf(text), 'handTipR')).toBeLessThan(0.001);
  });
});

describe('the dots', () => {
  it('leave the figure where it is when another tab is opened', async () => {
    await edit('virabhadrasana-b');
    const figure = page.locator('.editor-stage .figure-drawing > svg');
    const drawn = await figure.innerHTML();
    await page.getByRole('tab', { name: 'Details' }).click();
    await field('Name of this asana').waitFor();
    expect(await figure.innerHTML()).toBe(drawn);
  });

  it('are gone while the original is shown', async () => {
    await open('#/asana/virabhadrasana-b/edit');
    await dot('hips').waitFor();
    await button('Hold to see original').focus();
    await page.keyboard.press('Enter');
    await dot('hips').waitFor({ state: 'detached' });
    await page.keyboard.press('Enter');
    await dot('hips').waitFor();
  });

  it.each(['Choose', 'Details', 'Precise'])('stay with the tab %s, and a pull there opens Move', async (name) => {
    const text = await edit('virabhadrasana-b');
    await page.getByRole('tab', { name }).click();
    const hand = await middleOf('handL');
    await send('touchStart', hand);
    await glide(hand, { x: hand.x - 20, y: hand.y - 40 });
    await send('touchEnd');
    expect(await page.getByRole('tab', { name: 'Move' }).getAttribute('aria-selected')).toBe('true');
    expect(await field('Part of the body').inputValue()).toBe('handL');
    await storedAtRest('own', text);
    await button('Undo').click();
    await expect.poll(storedText).toBe(text);
    expect(await canUndo()).toBe(false);
  });

  it.each([LAPTOP, { width: 390, height: 700 }])('lie on the figure at %o, each with room for a finger', async (size) => {
    await page.setViewportSize(size);
    await edit('virabhadrasana-b');
    await vi.waitFor(async () => {
      const drawing = await page.locator('.editor-stage .figure-drawing > svg').boundingBox();
      expect(await page.locator('.pull-dots').boundingBox()).toEqual(drawing);
    }, { timeout: 10_000 });
    const areas = await page.locator('.pull-area').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).flatMap(({ width, height }) => [width, height]));
    expect(areas).toHaveLength(20);
    // The browser counts in 1/64 of a pixel.
    expect(Math.round(Math.min(...areas))).toBeGreaterThanOrEqual(44);
  });
});
