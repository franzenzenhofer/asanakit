import { describe, expect, it } from 'vitest';
import { nextInStrip, scrollToShow } from './strip.js';

describe('a key in a row of choices', () => {
  it.each([
    ['ArrowRight', 0, 1],
    ['ArrowLeft', 2, 1],
    ['ArrowRight', 3, 0],
    ['ArrowLeft', 0, 3],
    ['Home', 2, 0],
    ['End', 1, 3],
  ])('%s leads from %i to %i of four', (key, from, to) => {
    expect(nextInStrip(key, from, 4)).toBe(to);
  });

  it.each(['Tab', 'Enter', ' ', 'a', 'ArrowDown'])('"%s" is left to the browser', (key) => {
    expect(nextInStrip(key, 1, 4)).toBeUndefined();
  });
});

describe('the scroll position that shows the chosen item', () => {
  const view = { start: 100, width: 300 };

  it.each([
    ['stays while the item is in view', { start: 150, width: 80 }, 100],
    ['goes back to an item that begins before the view', { start: 60, width: 80 }, 60],
    ['goes on until the end of an item behind the view is in it', { start: 380, width: 80 }, 160],
    ['shows the beginning of an item wider than the view', { start: 380, width: 400 }, 380],
  ])('%s', (_what, item, scroll) => {
    expect(scrollToShow(view, item)).toBe(scroll);
  });
});
