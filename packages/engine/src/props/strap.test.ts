import { describe, expect, test } from 'vitest';
import { completePose, type PoseSpec } from '../format/index.js';
import { solvePose } from '../solve.js';
import type { Polyline } from './primitives.js';
import type { PropOf } from './shapes.js';
import { strapShapes } from './strap.js';

type Given = Partial<PropOf<'strap'>>;

/** A person who stands with the left arm held out to the side. */
const poseWith = (given: Given): PoseSpec => completePose({
  asanakit: 3, kind: 'pose', id: 't', name: 'T', props: [{ type: 'strap', from: 'handTipL', to: 'toeR', ...given }],
  figure: { joints: { upperArmL: { abduct: 80 } } },
});

const cordOf = (given: Given = {}): Polyline => {
  const pose = poseWith(given);
  return strapShapes(pose.props[0] as PropOf<'strap'>, solvePose(pose)).solid[0] as Polyline;
};

describe('a strap', () => {
  test('goes from one landmark to the other through the room', () => {
    const { landmarks } = solvePose(poseWith({}));
    const { points } = cordOf();
    expect(points[0]).toEqual(landmarks.handTipL);
    expect(points.at(-1)).toEqual(landmarks.toeR);
  });

  test('hangs down in the room by half its sag in the middle, whatever the sign', () => {
    const middle = (sag: number): readonly number[] => cordOf({ sag }).points[4] ?? [];
    const [straight, hanging] = [middle(0), middle(0.2)];
    expect(hanging).toEqual([straight[0], expect.closeTo((straight[1] ?? NaN) - 0.1, 9), straight[2]]);
    expect(middle(-0.2)).toEqual(hanging);
  });
});
