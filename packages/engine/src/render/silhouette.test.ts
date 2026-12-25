import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../core/vec2.js';
import { silhouette } from './silhouette.js';

describe('the silhouette of points', () => {
  test('goes round the outermost ones, whatever their order', () => {
    const points: Vec2[] = [[0.5, 0.5], [1, 1], [0, 0], [0.2, 0.7], [1, 0], [0, 1]];
    expect(silhouette(points)).toEqual([[0, 0], [1, 0], [1, 1], [0, 1]]);
    expect(silhouette([...points].reverse())).toEqual(silhouette(points));
  });

  test('leaves out points on a straight edge and points that come twice', () => {
    expect(silhouette([[0, 0], [0.5, 0], [1, 0], [1, 0], [1, 1], [1, 0.3], [0, 1]])).toEqual([[0, 0], [1, 0], [1, 1], [0, 1]]);
  });
});
