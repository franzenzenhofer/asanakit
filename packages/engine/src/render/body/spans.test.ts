import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { outlineOf } from './convex.js';
import { spanInside, withoutSpan } from './spans.js';

const SQUARE = outlineOf([[0, 0], [100, 0], [100, 100], [0, 100]]);
const spanOf = (from: Vec2, to: Vec2, margin = 0): readonly number[] | null => spanInside({ from, to }, SQUARE, margin);

describe('the share of an edge inside an outline', () => {
  test.each([
    ['across all of it', [-50, 50], [150, 50], [0.25, 0.75]],
    ['into it', [50, 50], [150, 50], [0, 0.5]],
    ['all in it', [20, 20], [80, 30], [0, 1]],
  ] as const)('%s', (_, from, to, span) => {
    expect(spanOf(from, to)).toEqual(span);
  });

  test('beside it, and past its corner, is nothing', () => {
    expect(spanOf([-50, 150], [150, 150])).toBeNull();
    expect(spanOf([-60, 50], [50, -60])).toBeNull();
  });

  test('is more with a margin, and less with a negative one', () => {
    expect(spanOf([-50, 50], [150, 50], 10)).toEqual([0.2, 0.8]);
    expect(spanOf([-50, 50], [150, 50], -10)).toEqual([0.3, 0.7]);
  });
});

test('a span is taken out of others', () => {
  expect(withoutSpan([[0, 1]], [0.25, 0.5])).toEqual([[0, 0.25], [0.5, 1]]);
  expect(withoutSpan([[0, 0.4], [0.6, 1]], [0.3, 0.7])).toEqual([[0, 0.3], [0.7, 1]]);
  expect(withoutSpan([[0, 1]], [0, 1])).toEqual([]);
});
