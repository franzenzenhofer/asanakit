import { describe, expect, it } from 'vitest';
import { shownSize } from './shown-size.js';

const near = { isNear: true, width: 171, height: 168 };

describe('the size a figure is drawn in', () => {
  it('is that of its place, in whole pixels that fit into it', () => {
    expect(shownSize(undefined, near)).toEqual({ width: 171, height: 168 });
    expect(shownSize(undefined, { ...near, width: 217.59 })).toEqual({ width: 217, height: 168 });
  });

  it('is none while the place is far from the screen, and none again when it has left', () => {
    expect(shownSize(undefined, { ...near, isNear: false })).toBeUndefined();
    expect(shownSize({ width: 171, height: 168 }, { ...near, isNear: false })).toBeUndefined();
  });

  it('is none for a place without room, such as one in a closed panel', () => {
    expect(shownSize(undefined, { isNear: true, width: 0, height: 0 })).toBeUndefined();
  });

  it('is the same object as long as nothing changed, so nothing is drawn again', () => {
    const before = { width: 217, height: 168 };
    expect(shownSize(before, { ...near, width: 217.4 })).toBe(before);
    expect(shownSize(before, { ...near, width: 216.9 })).toEqual({ width: 216, height: 168 });
  });
});
