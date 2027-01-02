import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { outlineOf } from './convex.js';
import { hullOutlines } from './hull.js';
import { joined, spanInside, spanInWatched, spansInAny, watched, withoutSpan } from './spans.js';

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

describe('an outline that is watched along the edges of another one', () => {
  const disc = (x: number, y: number, radius: number): Vec2[] =>
    hullOutlines([{ centre: [x, y], halfAxes: [[radius, 0], [0, radius], [0, 0]] }], [0])[0] as Vec2[];
  const others = [disc(60, 50, 30), disc(40, 70, 35), disc(50, 50, 12), disc(200, 50, 20)].map(outlineOf);
  const walk = disc(50, 55, 28);
  const edges = walk.map((to, i) => ({ from: walk.at(i - 1) as Vec2, to }));

  test('gives the same answers as one that is looked at afresh for every edge', () => {
    for (const other of others) {
      const state = watched(other);
      expect(edges.map((edge) => spanInWatched(edge, state))).toEqual(edges.map((edge) => spanInside(edge, other, 0)));
    }
  });

  test('so do several together', () => {
    const states = others.map(watched);
    const afresh = edges.map((edge) => joined(others.map((other) => spanInside(edge, other, 0)).filter((span) => span !== null)));
    expect(edges.map((edge) => spansInAny(edge, states))).toEqual(afresh);
  });
});
