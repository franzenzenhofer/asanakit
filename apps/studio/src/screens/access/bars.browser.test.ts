/** Bars: what has the focus goes below them like the rest of the page, and a command in them that is not available stays quiet. */
import { describe, expect, it } from 'vitest';
import { button, LAPTOP, open, openForEachTest, page, stepsAre } from '../../../tests/browser/builder-tab.js';

openForEachTest();

/** Moves the page until the middle of the focused element is as high as the middle of the button, and says what is seen there. */
const seenBesideFocus = (name: string): Promise<string | undefined> => page.evaluate((label) => {
  const bar = [...document.querySelectorAll('button')].find(({ textContent }) => textContent.trim() === label);
  const chosen = document.activeElement?.closest('.strip-item');
  if (bar === undefined || !chosen) throw new Error('Nothing to compare');
  const middle = (element: Element): number => element.getBoundingClientRect().top + element.getBoundingClientRect().height / 2;
  scrollBy(0, middle(chosen) - middle(bar));
  if (Math.abs(middle(chosen) - middle(bar)) > 1) throw new Error('The page does not go that far');
  const { left, width } = chosen.getBoundingClientRect();
  return document.elementFromPoint(left + width / 2, middle(bar))?.closest('button')?.textContent.trim();
}, name);

it('the bar of the print preview covers a choice that has the focus', async () => {
  // So low that the choices begin below the bar.
  await page.setViewportSize({ width: 320, height: 568 });
  await open('#/sheet/hatha-beginner/print');
  await button('Print').waitFor();
  await page.getByRole('radio', { name: 'Free', exact: true }).focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  // One page stands at the left, as Print does.
  expect(await seenBesideFocus('Print')).toBe('Print');
});

const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const DESK = 'rgb(239, 237, 234)';
/** The tokens `--off` and `--well`. */
const SOFT = 'rgb(107, 103, 100)';

const lookOf = (name: string): Promise<{ readonly edge: string; readonly fill: string; readonly ink: string }> => button(name).evaluate((one) => {
  const { borderTopWidth, borderTopColor, backgroundColor: fill, color: ink } = getComputedStyle(one);
  return { edge: borderTopWidth === '0px' ? 'rgba(0, 0, 0, 0)' : borderTopColor, fill, ink };
});

describe('a command that is not available', () => {
  it.each([['sheet builder', '#/sheet/hatha-beginner/edit'], ['asana editor', '#/asana/vrksasana/edit']])('is a plain word in the bar of the %s', async (_, address) => {
    await open(address);
    for (const name of ['Undo', 'Redo']) {
      await button(name).waitFor();
      const look = await lookOf(name);
      expect(look).toMatchObject({ edge: TRANSPARENT, ink: SOFT });
      expect(look.fill, name).not.toBe(DESK);
    }
  });

  it('is a plain icon beside the pages, and a box where it was one', async () => {
    await page.setViewportSize(LAPTOP);
    await open('#/sheet/hatha-beginner/edit');
    await stepsAre(18);
    const look = await lookOf('Zoom out');
    expect(look).toMatchObject({ edge: TRANSPARENT, ink: SOFT });
    expect(look.fill).toBe((await lookOf('Zoom in')).fill);
    await button('Arriving').click();
    await expect.poll(() => lookOf('Less, Rounds')).toEqual({ edge: SOFT, fill: DESK, ink: SOFT });
  });

  it('does not answer to a finger that rests on it', async () => {
    await open('#/sheet/hatha-beginner/edit');
    const { fill } = await lookOf('Undo');
    await button('Undo').hover();
    await page.mouse.down();
    await page.waitForTimeout(300);
    expect((await lookOf('Undo')).fill).toBe(fill);
    await page.mouse.up();
  });

  it('is told from the others in forced colours too', async () => {
    await page.emulateMedia({ forcedColors: 'active' });
    await open('#/sheet/hatha-beginner/edit');
    await button('Undo').waitFor();
    expect((await lookOf('Undo')).ink).not.toBe((await lookOf('Preview')).ink);
  });
});
