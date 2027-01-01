import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../core/vec2.js';
import { outlineOf } from './body/convex.js';
import { seenRuns } from './seen-runs.js';

/** From one place to another across, over the whole height. */
const bar = (from: number, to: number): ReturnType<typeof outlineOf> => outlineOf([[from, -50], [to, -50], [to, 50], [from, 50]]);
const LINE: Vec2[] = [[0, 0], [60, 0], [100, 0]];
const open = { spare: 1, closed: false };

describe('a line behind a body', () => {
  test('is whole where nothing lies over it', () => {
    expect(seenRuns(LINE, [], open)).toBeNull();
    expect(seenRuns(LINE, [bar(200, 210)], open)).toBeNull();
    expect(seenRuns(LINE, [bar(20, 21.5)], open)).toBeNull();
  });

  test('stops under one shape or under two that touch, and goes on a little under each edge', () => {
    expect(seenRuns(LINE, [bar(20, 40)], open)).toEqual([[[0, 0], [21, 0]], [[39, 0], [60, 0], [100, 0]]]);
    expect(seenRuns(LINE, [bar(40, 70), bar(20, 41)], open)).toEqual([[[0, 0], [21, 0]], [[69, 0], [100, 0]]]);
  });

  test('has no dot between two shapes', () => {
    expect(seenRuns(LINE, [bar(20, 40), bar(42, 70)], open)).toEqual([[[0, 0], [21, 0]], [[69, 0], [100, 0]]]);
  });

  test('that begins or ends there is not seen there', () => {
    expect(seenRuns(LINE, [bar(-5, 30)], open)).toEqual([[[29, 0], [60, 0], [100, 0]]]);
    expect(seenRuns(LINE, [bar(-5, 130)], open)).toEqual([]);
  });

  test('that goes round does not stop where it began', () => {
    const round: Vec2[] = [[0, 0], [100, 0], [100, 40], [0, 40], [0, 0]];
    expect(seenRuns(round, [bar(30, 70)], { spare: 1, closed: true })).toEqual([
      [[31, 40], [0, 40], [0, 0], [31, 0]],
      [[69, 0], [100, 0], [100, 40], [69, 40]],
    ]);
  });
});
