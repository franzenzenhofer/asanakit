/** The page of the building blocks works in every engine: nothing fails, every figure is drawn, and everything has room. */
import { expect, it } from 'vitest';
import { LAPTOP, openForEachTest, page, PHONE } from '../../tests/browser/builder-tab.js';
import { findNoRoom } from '../../tests/browser/access/room.js';
import { openKit } from '../../tests/browser/pictures/kit.js';

openForEachTest();

/** WebKit says that it does not know this part of the viewport, which only Chromium needs. */
const isKnown = (words: string): boolean => words.includes('"interactive-widget" not recognized');

it.each([['phone', PHONE], ['laptop', LAPTOP]])('every building block is there on a %s', async (_, size) => {
  const faults: string[] = [];
  page.on('pageerror', (error) => faults.push(String(error)));
  page.on('console', (message) => { if (message.type() === 'error' && !isKnown(message.text())) faults.push(message.text()); });
  await page.setViewportSize(size);
  await openKit(page);
  const figures = await page.locator('.figure').all();
  expect(figures.length).toBeGreaterThan(0);
  for (const figure of figures) {
    await figure.scrollIntoViewIfNeeded();
    await figure.locator('svg path').first().waitFor({ state: 'attached' });
  }
  expect((await findNoRoom(page)).map(({ rule, at, why }) => `${rule}: ${at}: ${why}`)).toEqual([]);
  expect(faults).toEqual([]);
}, 60_000);
