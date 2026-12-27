import { describe, expect, it } from 'vitest';
import { fittingZoom, largerZoom, roomAround, smallerZoom, startLeft } from './zoom.js';

describe('the zoom of a page', () => {
  it('goes in steps, and never below the size that can be read', () => {
    expect([1, 1.1, 1.25, 3].map(largerZoom)).toEqual([1.25, 1.25, 1.5, 3]);
    expect([3, 1.6, 1.25, 1].map(smallerZoom)).toEqual([2, 1.5, 1, 1]);
  });

  it('that shows the whole page fills the window, and stops where the letters get too small', () => {
    expect(fittingZoom({ width: 2000, height: 3600 }, { width: 1000, height: 1500 })).toBe(2);
    expect(fittingZoom({ width: 2000, height: 1800 }, { width: 1000, height: 1500 })).toBe(1.2);
    expect(fittingZoom({ width: 700, height: 800 }, { width: 1000, height: 1500 })).toBe(1);
  });
});

describe('where a page begins that is wider than its window', () => {
  const page = { paper: 1200, edge: 0.05, margin: 16 };

  it('is the middle as long as whole lines have room, also without a margin beside them', () => {
    expect(startLeft({ ...page, window: 1120 })).toBe((1232 - 1120) / 2);
    expect(startLeft({ ...page, window: 1112 })).toBe(60);
    // The lines are 1080 wide.
    expect(startLeft({ ...page, window: 1086 })).toBe(60 + 13);
    expect(startLeft({ ...page, window: 1080 })).toBe(60 + 16);
  });

  it('or else the beginning of the lines, with a margin', () => {
    expect(startLeft({ ...page, window: 1079 })).toBe(60);
    expect(startLeft({ ...page, window: 358 })).toBe(60);
  });
});

it('a page can be moved to where there is more of it', () => {
  const window = { scrollLeft: 0, scrollTop: 50, scrollWidth: 300, scrollHeight: 150, clientWidth: 100, clientHeight: 100 };
  expect(roomAround(window)).toEqual({ left: false, right: true, up: true, down: false });
  // Browsers scroll by parts of a pixel, and the sizes they tell are whole.
  expect(roomAround({ ...window, scrollLeft: 199.4 })).toMatchObject({ left: true, right: false });
});
