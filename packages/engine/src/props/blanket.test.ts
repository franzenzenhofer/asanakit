import { describe, expect, test } from 'vitest';
import { completePose } from '../format/index.js';
import { solvePose } from '../solve.js';
import { blanketShapes } from './blanket.js';
import { pointOnBox, type Box } from './primitives.js';
import type { PropOf } from './shapes.js';

const boxOf = (given: Partial<PropOf<'blanket'>> = {}): Box => {
  const pose = completePose({ asanakit: 3, kind: 'pose', id: 't', name: 'T', props: [{ type: 'blanket', ...given }] });
  return blanketShapes(pose.props[0] as PropOf<'blanket'>, solvePose(pose)).solid[0] as Box;
};

describe('a folded blanket', () => {
  test('lies on the floor, its long edge across the practice, with the measures of a real one', () => {
    expect(boxOf().size).toEqual([0.45, 0.02, 0.3]);
    expect(boxOf().centre).toEqual([0, 0.01, 0]);
  });

  test('lies where it is put, turned, and on what is under it', () => {
    const box = boxOf({ at: [0.2, 0.3], y: 0.25, yaw: 90, width: 0.6, thickness: 0.04 });
    expect(box.centre).toEqual([0.2, 0.27, 0.3]);
    const [x, , z] = pointOnBox(box, [0.3, 0, 0]);
    expect([x, z]).toEqual([expect.closeTo(0.2, 9), expect.closeTo(0, 9)]);
  });
});
