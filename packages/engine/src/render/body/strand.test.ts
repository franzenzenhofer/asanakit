import { describe, expect, test } from 'vitest';
import type { Vec2 } from '../../core/vec2.js';
import { cutAt, distanceTo, isClosed, joined, lengthOf, type Strand, withoutHooks } from './strand.js';

const strand = (points: readonly Vec2[], creases = points.slice(1).map(() => false)): Strand => ({ points, creases });

describe('stretches that go on into each other', () => {
  test('become one line, in whatever order they come', () => {
    const [a, b, c] = [strand([[0, 0], [10, 0]]), strand([[10, 0], [20, 0]]), strand([[20, 0], [20, 10]])] as const;
    for (const order of [[a, b, c], [b, a, c], [c, a, b], [c, b, a]]) {
      const lines = joined(order, 0.1);
      expect(lines).toHaveLength(1);
      expect([lines[0]?.points[0], lines[0]?.points.at(-1)]).toEqual([[0, 0], [20, 10]]);
      expect(lines[0]?.creases).toHaveLength((lines[0]?.points.length ?? 0) - 1);
    }
  });

  test('round a whole outline become a ring', () => {
    const lines = joined([strand([[0, 0], [10, 0], [10, 10]]), strand([[10, 10], [0, 10], [0, 0]])], 0.1);
    expect(lines.map(isClosed)).toEqual([true]);
  });

  test('stay apart where there is a gap', () => {
    expect(joined([strand([[0, 0], [10, 0]]), strand([[11, 0], [20, 0]])], 0.1)).toHaveLength(2);
  });
});

describe('a line that runs on over a part it is joined to', () => {
  const hook = strand([[0, 0], [3, 0], [20, 0], [24, 0]], [true, false, true]);

  test('loses that end where it is short', () => {
    expect(withoutHooks(hook, 5).points).toEqual([[3, 0], [20, 0]]);
  });

  test('keeps it where it is long enough to be a crease', () => {
    expect(withoutHooks(hook, 3.5).points).toEqual([[3, 0], [20, 0], [24, 0]]);
    expect(withoutHooks(hook, 2)).toEqual(hook);
  });
});

test('a line is measured and cut along its way', () => {
  const line = strand([[0, 0], [10, 0], [10, 10]]);
  expect(lengthOf(line)).toBe(20);
  expect(cutAt(line, 15)).toEqual([[[0, 0], [10, 0], [10, 5]], [[10, 5], [10, 10]]]);
  expect(cutAt(line, 50)).toEqual([line.points, [[10, 10]]]);
  expect(distanceTo([4, 3], line)).toBe(3);
});
