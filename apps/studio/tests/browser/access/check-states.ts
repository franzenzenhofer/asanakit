/** What every screen of the table has to stand: axe, a narrow window, and text of twice the size. */
import { describe, expect, it } from 'vitest';
import { LAPTOP, page, PHONE } from '../builder-tab.js';
import { findWithAxe } from './axe.js';
import { findNoRoom } from './room.js';
import type { Exception, Finding, ScreenState, States } from './state.js';

interface View {
  readonly name: string;
  readonly size: { readonly width: number; readonly height: number };
  /** What somebody has chosen in the browser as the size of the text. 16 is what a browser has by itself. */
  readonly text: number;
}

/** After the size at which axe looks. A laptop at 200 percent is a window of half the size; 320 px is the narrowest that counts. */
const VIEWS: Readonly<Record<'phone' | 'laptop', readonly View[]>> = {
  phone: [
    { name: 'at 390 px', size: PHONE, text: 16 },
    { name: 'at 320 px', size: { width: 320, height: 568 }, text: 16 },
    { name: 'at 390 px with text of twice the size', size: PHONE, text: 32 },
  ],
  laptop: [
    { name: 'at 1280 px', size: LAPTOP, text: 16 },
    { name: 'at 1280 px with text of twice the size', size: LAPTOP, text: 32 },
    { name: 'at 1280 px and 200 percent', size: { width: 640, height: 400 }, text: 16 },
  ],
};

/** Two pictures, and whatever follows a new size of the window. */
const rest = (): Promise<unknown> => page.evaluate(() => new Promise((done) => {
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 100)));
}));

const show = async ({ size, text }: View): Promise<void> => {
  await page.setViewportSize(size);
  await page.evaluate((px) => { document.documentElement.style.setProperty('font-size', `${px}px`, 'important'); }, text);
  await rest();
};

const check = async ({ reach, exceptions: listed = [] }: ScreenState, device: 'phone' | 'laptop'): Promise<void> => {
  const views = VIEWS[device];
  const exceptions = listed.filter(({ on = device }) => on === device);
  const [first] = views;
  if (first !== undefined) await page.setViewportSize(first.size);
  await reach();
  await rest();
  const found: Record<string, readonly Finding[]> = { axe: await findWithAxe(page, exceptions) };
  for (const view of views) {
    await show(view);
    found[view.name] = await findNoRoom(page, exceptions);
  }
  const all = Object.entries(found).flatMap(([view, findings]) => findings.map((finding) => ({ view, ...finding })));
  const open = all.filter(({ exception }) => exception === undefined).map(({ view, rule, at, why }) => `${view}: ${rule}: ${at}: ${why}`);
  // As the message, because a longer value is cut short there.
  expect(open.length, open.join('\n')).toBe(0);
  // What was repaired meanwhile must not stay excused.
  const isUsed = (one: Exception): boolean => all.some(({ exception }) => exception?.rule === one.rule && exception.element === one.element);
  expect(exceptions.filter((one) => !isUsed(one)), 'exceptions without a finding').toEqual([]);
};

/** One test for each state and each of the two sizes that it has. `openForEachTest` has to be called in the same file. */
export const checkStates = (pages: Readonly<Record<string, States>>): void => {
  for (const [name, states] of Object.entries(pages)) {
    describe(name, () => {
      for (const state of states) {
        for (const size of state.only === undefined ? (['phone', 'laptop'] as const) : [state.only]) {
          it(`${state.name}, on a ${size}`, () => check(state, size), 60_000);
        }
      }
    });
  }
};
