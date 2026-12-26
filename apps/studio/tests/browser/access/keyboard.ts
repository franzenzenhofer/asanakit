/** Somebody without a mouse. Every stop of the Tab key is looked at: it has to be seen, and nothing may lie over it. */
import type { Page } from 'playwright';
import { expect } from 'vitest';
import { findFocus } from './room.js';

/** More stops than any screen of the Studio has. Who needs more than that is in a trap or on the wrong page. */
const MOST_STOPS = 150;

type Role = 'button' | 'checkbox' | 'combobox' | 'group' | 'heading' | 'link' | 'radio' | 'searchbox' | 'tab';

export interface Keyboard {
  /** Goes on with Tab, or back with Shift and Tab, until this has the focus. */
  readonly tabTo: (role: Role, name: string | RegExp, way?: 'on' | 'back') => Promise<void>;
  readonly press: (key: string) => Promise<void>;
  /** Waits until this has the focus: it went there by itself. */
  readonly isOn: (role: Role, name: string | RegExp) => Promise<void>;
}

export const keyboard = (page: Page): Keyboard => {
  const hasFocus = (role: Role, name: string | RegExp): Promise<boolean> =>
    page.getByRole(role, { name, ...(typeof name === 'string' && { exact: true }) })
      .evaluateAll((all) => document.activeElement !== null && all.includes(document.activeElement as HTMLElement));
  const isOn: Keyboard['isOn'] = async (role, name) => {
    await expect.poll(() => hasFocus(role, name), { timeout: 8000, message: `the focus on the ${role} ${String(name)}` }).toBe(true);
  };
  return {
    press: (key) => page.keyboard.press(key),
    isOn,
    tabTo: async (role, name, way = 'on') => {
      const stops: string[] = [];
      while (stops.length < MOST_STOPS) {
        await page.keyboard.press(way === 'on' ? 'Tab' : 'Shift+Tab');
        const stop = await findFocus(page);
        expect(stop?.trouble, stop?.name).toBeUndefined();
        if (await hasFocus(role, name)) return;
        stops.push(stop?.name ?? 'nothing');
      }
      throw new Error(`No way with Tab to the ${role} ${String(name)}. The last stops: ${stops.slice(-8).join(', ')}`);
    },
  };
};
