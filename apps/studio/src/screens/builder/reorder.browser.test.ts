import type { CDPSession, Locator } from 'playwright';
import { describe, expect, it } from 'vitest';
import {
  add, button, focusIsOn, LAPTOP, newSection, open, openForEachTest, page, PHONE, said, sections, stepNames, stepsAre, store,
} from '../../../tests/browser/builder-tab.js';
import { libraryHash } from '../../../tests/store-documents.js';

openForEachTest();

/** Mountain Pose, Tree Pose and Warrior II. */
const STANDING = ['tadasana', 'vrksasana', 'virabhadrasana-b'];
/** Bound Angle Pose and Corpse Pose. */
const FLOOR = ['baddha-konasana', 'savasana'];

const flow = async (...parts: readonly (readonly string[])[]): Promise<string> => {
  const written = parts.map((ids, at) => `  - name: ${['Standing', 'Floor'][at] ?? 'End'}\n    steps:\n${ids.map((id) => `      - { pose: ${id}, note: Slowly }\n`).join('')}`);
  const pins = await Promise.all([...new Set(parts.flat())].map(async (id) => `  - { id: ${id}, hash: ${await libraryHash(id)} }\n`));
  return `asanakit: 4\nkind: sheet\nid: flow\nname: Flow\nsections:\n${written.join('')}poses:\n${pins.join('')}`;
};

const openFlow = async (...parts: readonly (readonly string[])[]): Promise<void> => {
  const all = parts.length === 0 ? [STANDING, FLOOR] : parts;
  await add(await flow(...all));
  await open('#/sheet/flow/edit');
  await stepsAre(all.flat().length);
};

/** What the store has once it says something else than `before`. */
const storedAfter = async (before: string): Promise<string> => {
  let text = before;
  await expect.poll(async () => {
    text = (await store.read('sheet', 'flow'))?.text ?? '';
    return text;
  }).not.toBe(before);
  return text;
};

const row = (name: string): Locator => page.locator('.builder-section .object-row').filter({ hasText: name });

const grip = (name: string): Locator => row(name).locator('.grip');

const opener = (name: string): Locator => page.locator('.builder-section .object-name', { hasText: name });

const more = (): Locator => page.locator('.step-details summary');

const spoken = (words: string): Promise<void> => page.getByRole('status').filter({ hasText: words }).waitFor({ state: 'attached' });

/** The steps of each section, by name. */
const listed = (): Promise<string[][]> => sections().evaluateAll((all) =>
  all.map((one) => [...one.querySelectorAll('.object-row')].map((step) => step.querySelector('.object-name, .check-row')?.textContent.replace(/^[\d +]+/, '') ?? '')));

const middleOf = async (on: Locator): Promise<{ x: number; y: number; height: number }> => {
  const box = await on.boundingBox();
  if (box === null) throw new Error('nothing to see');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, height: box.height };
};

/** One finger. The browser decides what it means, as on a phone: without the handle it would scroll the page. */
const finger = async (): Promise<{ down: (x: number, y: number) => Promise<void>; to: (y: number) => Promise<void>; up: () => Promise<void> }> => {
  const tools: CDPSession = await page.context().newCDPSession(page);
  let at = { x: 0, y: 0 };
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd'): Promise<unknown> =>
    tools.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [at] });
  return {
    down: async (x, y): Promise<void> => {
      at = { x, y };
      await send('touchStart');
    },
    to: async (y): Promise<void> => {
      const from = at.y;
      for (let part = 1; part <= 6; part += 1) {
        at = { ...at, y: from + ((y - from) * part) / 6 };
        await send('touchMove');
      }
    },
    up: async (): Promise<void> => {
      await send('touchEnd');
    },
  };
};

const scrolled = (): Promise<number> => page.evaluate(() => scrollY);

describe('a step goes to another section', () => {
  it('under a finger and with the keyboard, and the file says the same', async () => {
    await openFlow();
    const before = await flow(STANDING, FLOOR);
    const hand = await finger();
    const [from, to] = [await middleOf(grip('Tree Pose')), await middleOf(row('Corpse Pose'))];
    await hand.down(from.x, from.y);
    await hand.to(to.y + to.height / 4);
    // A line shows where it would go, and the list is as it was.
    await expect.poll(() => page.locator('[data-drop="after"]').textContent()).toContain('Corpse Pose');
    expect(await page.locator('[data-lifted]').textContent()).toContain('Tree Pose');
    expect(await stepNames()).toHaveLength(5);
    await hand.up();
    expect(await page.locator('[data-drop], [data-lifted]').count()).toBe(0);
    await spoken("Tree Pose is now in 'Floor', at place 3 of 3.");
    expect(await listed()).toEqual([['Mountain Pose', 'Warrior II'], ['Bound Angle Pose', 'Corpse Pose', 'Tree Pose']]);
    const byFinger = await storedAfter(before);
    await button('Undo').click();
    expect(await listed()).toEqual([['Mountain Pose', 'Tree Pose', 'Warrior II'], ['Bound Angle Pose', 'Corpse Pose']]);
    expect(await storedAfter(byFinger)).not.toBe(byFinger);
    await expect.poll(() => button('Undo').getAttribute('aria-disabled')).toBe('true');
    const undone = (await store.read('sheet', 'flow'))?.text ?? '';

    await opener('Tree Pose').focus();
    await page.keyboard.press('Enter');
    await more().focus();
    await page.keyboard.press('Enter');
    await button('Move to section').focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Move to section' });
    await dialog.waitFor();
    expect(await dialog.locator('.dialog-body').getByRole('button').count()).toBe(1);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await spoken("Tree Pose is now in 'Floor', at place 3 of 3.");
    await focusIsOn('Move to section');
    expect(await page.locator('.step-details').getAttribute('aria-label')).toBe('Tree Pose');
    expect(await storedAfter(undone)).toBe(byFinger);
  });

  it('one place at a time with the keyboard, which stays on the command until there is nowhere left to go', async () => {
    await openFlow();
    await opener('Warrior II').click();
    await more().click();
    await button('Move down').focus();
    await page.keyboard.press('Enter');
    await spoken("Warrior II is now in 'Floor', at place 1 of 3.");
    await focusIsOn('Move down');
    await page.keyboard.press('Enter');
    await spoken("Warrior II is now in 'Floor', at place 2 of 3.");
    await focusIsOn('Move down');
    await page.keyboard.press('Enter');
    await expect.poll(() => button('Move down').getAttribute('aria-disabled')).toBe('true');
    expect(await listed()).toEqual([['Mountain Pose', 'Tree Pose'], ['Bound Angle Pose', 'Corpse Pose', 'Warrior II']]);
    await button('Undo').click();
    expect((await listed())[1]).toEqual(['Bound Angle Pose', 'Warrior II', 'Corpse Pose']);
  });

  it('and has no other section to go to in a sheet with one', async () => {
    await openFlow(STANDING);
    await opener('Tree Pose').click();
    await more().click();
    await button('Move up').waitFor();
    expect(await button('Move to section').count()).toBe(0);
    await button('Move up').click();
    expect(await listed()).toEqual([['Tree Pose', 'Mountain Pose', 'Warrior II']]);
    await button('Undo').click();
    await newSection('Later');
    await opener('Mountain Pose').click();
    await more().click();
    await button('Move to section').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Later' }).click();
    await expect.poll(listed).toEqual([['Tree Pose', 'Warrior II'], ['Mountain Pose']]);
  });
});

describe('the page under the finger', () => {
  const LONG = [[...STANDING, ...STANDING, ...STANDING, ...STANDING], [...FLOOR, ...FLOOR, ...FLOOR]] as const;

  it('stays while the finger is in its middle, and goes on when it comes near the edge', async () => {
    await openFlow(...LONG);
    const first = grip('Mountain Pose').first();
    const [from, bar] = [await middleOf(first), await page.locator('.builder-bar').boundingBox()];
    if (bar === null) throw new Error('no bar');
    const hand = await finger();
    await hand.down(from.x, from.y);
    await hand.to(bar.y - 200);
    await page.waitForTimeout(200);
    expect(await scrolled()).toBe(0);
    await hand.to(bar.y - 4);
    await page.waitForFunction(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 1);
    // It cannot make the page longer by staying there.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
    await hand.up();
    await spoken("Mountain Pose is now in 'Floor', at place 7 of 7.");
    const [standing, floor] = await listed();
    expect([standing?.length, floor?.at(-1)]).toEqual([11, 'Mountain Pose']);
  });

  it('can move for another reason: the step goes to where the finger is then', async () => {
    await openFlow();
    const [from, to] = [await middleOf(grip('Mountain Pose')), await middleOf(row('Warrior II'))];
    const hand = await finger();
    await hand.down(from.x, from.y);
    await hand.to(to.y + to.height / 4);
    await page.evaluate((height) => {
      const message = document.createElement('div');
      message.style.height = `${height}px`;
      document.querySelector('.builder-scroll')?.prepend(message);
    }, to.height);
    await hand.up();
    await expect.poll(async () => (await listed())[0]).toEqual(['Tree Pose', 'Mountain Pose', 'Warrior II']);
  });

  it('lets go of a step when the sheet changes meanwhile, and when a finger only taps the handle', async () => {
    await openFlow();
    await opener('Tree Pose').click();
    await button('More, Hold').click();
    const [from, to] = [await middleOf(grip('Mountain Pose')), await middleOf(row('Corpse Pose'))];
    const hand = await finger();
    await hand.down(from.x, from.y);
    await hand.up();
    expect(await page.locator('.step-details').count()).toBe(1);
    await hand.down(from.x, from.y);
    await hand.to(to.y);
    await expect.poll(() => page.locator('[data-lifted]').count()).toBe(1);
    await page.evaluate(() => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === 'Undo')?.click());
    await expect.poll(() => page.locator('[data-lifted]').count()).toBe(0);
    await hand.up();
    expect(await listed()).toEqual([['Mountain Pose', 'Tree Pose', 'Warrior II'], ['Bound Angle Pose', 'Corpse Pose']]);
  });
});

describe('a mouse', () => {
  it('drags in the list beside the page, which scrolls by itself, and Escape puts the step back', async () => {
    await page.setViewportSize({ width: LAPTOP.width, height: 600 });
    await openFlow([...STANDING, ...STANDING], [...FLOOR, ...FLOOR]);
    const from = await middleOf(grip('Tree Pose').first());
    const list = await page.locator('.builder-scroll').boundingBox();
    if (list === null) throw new Error('no list');
    const before = await listed();
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, list.y + list.height - 4, { steps: 4 });
    await page.waitForFunction(() => {
      const box = document.querySelector('.builder-scroll');
      return box !== null && box.scrollTop + box.clientHeight >= box.scrollHeight - 1;
    });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(await listed()).toEqual(before);
    expect(await page.locator('[data-lifted]').count()).toBe(0);
    const [corpse, angle] = [await middleOf(grip('Corpse Pose').last()), await middleOf(row('Bound Angle Pose').last())];
    await page.mouse.move(corpse.x, corpse.y);
    await page.mouse.down();
    await page.mouse.move(corpse.x, angle.y - angle.height / 4, { steps: 4 });
    await page.mouse.up();
    await expect.poll(async () => (await listed())[1]).toEqual(['Bound Angle Pose', 'Corpse Pose', 'Corpse Pose', 'Bound Angle Pose']);
  });
});

describe('several steps', () => {
  const choose = async (...names: readonly string[]): Promise<void> => {
    await button('Select').click();
    for (const name of names) await page.locator('.check-row', { hasText: name }).click();
    await spoken(`${names.length} selected`);
  };

  const chosen = (): Promise<string[]> => page.locator('.builder-section .check-row:has(:checked)').allTextContents();

  it('move together, by one place and into another section, and stay selected', async () => {
    await openFlow();
    await choose('Tree Pose', 'Warrior II');
    await button('Move down').click();
    await spoken("2 asanas are now in 'Floor', at places 1 to 2 of 4.");
    expect(await listed()).toEqual([['Mountain Pose'], ['Tree Pose', 'Warrior II', 'Bound Angle Pose', 'Corpse Pose']]);
    expect(await chosen()).toEqual(['2 Tree Pose', '3 Warrior II']);
    await button('Move to section').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Standing' }).click();
    await expect.poll(listed).toEqual([['Mountain Pose', 'Tree Pose', 'Warrior II'], ['Bound Angle Pose', 'Corpse Pose']]);
    await focusIsOn('Move to section');
    await button('Undo').click();
    await button('Undo').click();
    expect(await button('Undo').getAttribute('aria-disabled')).toBe('true');
  });

  it('are duplicated and removed together, each in one step for undo', async () => {
    await openFlow();
    await choose('Mountain Pose', 'Tree Pose');
    await button('Duplicate').click();
    await said('The copies of the 2 asanas stand right after them.');
    expect((await listed())[0]).toEqual(['Mountain Pose', 'Tree Pose', 'Mountain Pose', 'Tree Pose', 'Warrior II']);
    expect(await chosen()).toEqual(['3 Mountain Pose', '4 Tree Pose']);
    await button('Remove').click();
    await said('2 asanas are removed.');
    await spoken('0 selected');
    expect((await listed())[0]).toEqual(['Mountain Pose', 'Tree Pose', 'Warrior II']);
    await page.locator('.message').getByRole('button', { name: 'Undo' }).click();
    await stepsAre(7);
    await button('Done').click();
    await button('Add asanas').waitFor();
    expect(await opener('Warrior II').count()).toBe(1);
  });

  it('go along with the one that a finger drags, and one that is not selected goes alone', async () => {
    await openFlow();
    await choose('Mountain Pose', 'Warrior II');
    const hand = await finger();
    const drag = async (name: string, onto: string): Promise<void> => {
      // Near an edge of the window the list would scroll on.
      await row(onto).evaluate((one) => one.scrollIntoView({ block: 'center' }));
      const [from, to] = [await middleOf(grip(name)), await middleOf(row(onto))];
      await hand.down(from.x, from.y);
      await hand.to(to.y + to.height / 4);
      await hand.up();
    };
    await drag('Warrior II', 'Bound Angle Pose');
    await expect.poll(listed).toEqual([['Tree Pose'], ['Bound Angle Pose', 'Mountain Pose', 'Warrior II', 'Corpse Pose']]);
    await drag('Tree Pose', 'Bound Angle Pose');
    await expect.poll(listed).toEqual([[], ['Bound Angle Pose', 'Tree Pose', 'Mountain Pose', 'Warrior II', 'Corpse Pose']]);
    expect(await chosen()).toEqual(['3 Mountain Pose', '4 Warrior II']);
  });
});

describe('for every hand', () => {
  it('everything is large enough, and nothing is wider than the screen', async () => {
    await add(await flow(STANDING, FLOOR));
    for (const size of [PHONE, LAPTOP, { width: 320, height: 640 }]) {
      await page.setViewportSize(size);
      await open('#/sheet/flow/edit');
      await page.reload();
      await stepsAre(5);
      const check = async (): Promise<void> => {
        const small = await page.locator('.builder-scroll, .builder-bar').locator(':is(button, summary, .grip, .check-row):not(.object-name)').evaluateAll((all) =>
          all.map((one) => ({ name: one.textContent, box: one.getBoundingClientRect() })).filter(({ box }) => box.height < 44 || box.width < 44).map(({ name }) => name));
        expect(small).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      };
      // Back and the four commands stand in one line.
      const heads = await page.locator('.toolbar > .icon-button, .toolbar-commands > .button').evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ top, height }) => top + height / 2));
      expect(Math.max(...heads) - Math.min(...heads), `one line at ${size.width}`).toBeLessThan(4);
      await opener('Tree Pose').click();
      await more().click();
      await check();
      await button('Select').click();
      await page.locator('.check-row', { hasText: 'Tree Pose' }).click();
      await check();
    }
  });
});
