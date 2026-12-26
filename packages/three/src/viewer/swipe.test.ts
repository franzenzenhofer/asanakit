import { describe, expect, test } from 'vitest';
import { createSwipe } from './swipe.js';

const START = { x: 100, y: 100 };

describe('a finger on a figure that stands on a page', () => {
  test('is not known to turn it before it has gone sideways for a little', () => {
    const swipe = createSwipe();
    swipe.press(START);
    expect(swipe.turns({ x: 104, y: 100 })).toBe(false);
    expect(swipe.turns({ x: 94, y: 102 })).toBe(true);
  });

  test('never turns it on the way up or down', () => {
    const swipe = createSwipe();
    swipe.press(START);
    for (const y of [98, 90, 70, 20]) expect(swipe.turns({ x: 101, y }), String(y)).toBe(false);
  });

  test('that turns it may go anywhere, and the next one begins anew', () => {
    const swipe = createSwipe();
    swipe.press(START);
    expect(swipe.turns({ x: 110, y: 100 })).toBe(true);
    expect(swipe.turns({ x: 110, y: 300 })).toBe(true);
    swipe.press(START);
    expect(swipe.turns({ x: 100, y: 120 })).toBe(false);
  });
});
