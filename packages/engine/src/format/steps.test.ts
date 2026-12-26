import { describe, expect, test } from 'vitest';
import { mirrorPose } from './mirror.js';
import { parsePose } from './parse.js';
import type { PoseSpec } from './schema.js';
import type { StepSpec } from './sheet.js';
import { expandStep, type ExpandedStep } from './steps.js';
import type { BodySide, StepSide } from './vocabulary.js';

const kneeUp = (shows: BodySide): PoseSpec =>
  parsePose(`asanakit: 3\nkind: pose\nid: knee-up\nname: Knee Up\nshows: ${shows}\nfigure: { joints: { thighL: 90, shinL: 90 } }\n`);

const step = (side: StepSide): StepSpec => ({ pose: 'knee-up', count: 5, side });

const expand = (side: StepSide, pose: PoseSpec, startSide: BodySide = 'right'): ExpandedStep[] =>
  expandStep(step(side), pose, { section: 'Standing', startSide });

describe('a step with a side', () => {
  test.each(['left', 'right'] as const)('is drawn as authored when the pose shows the %s side', (side) => {
    const pose = kneeUp(side);
    expect(expand(side, pose)).toMatchObject([{ side, pose }]);
  });

  test.each([['left', 'right'], ['right', 'left']] as const)('that asks for %s of a pose that shows %s is mirrored', (side, shows) => {
    const pose = kneeUp(shows);
    const [drawn] = expand(side, pose);
    expect(drawn).toMatchObject({ side, pose: { shows: side } });
    expect(drawn?.pose).toEqual(mirrorPose(pose));
  });

  test('"none" is the pose as authored, without a side', () => {
    const pose = kneeUp('left');
    expect(expand('none', pose)).toMatchObject([{ side: 'none', pose }]);
  });
});

describe('a step with both sides', () => {
  test.each([['right', ['right', 'left']], ['left', ['left', 'right']]] as const)('starts with the %s side of the sheet', (startSide, order) => {
    expect(expand('both', kneeUp('left'), startSide).map(({ side }) => side)).toEqual(order);
  });

  test('labels the authored figure with the side the pose shows', () => {
    for (const shows of ['left', 'right'] as const) {
      const pose = kneeUp(shows);
      expect(expand('both', pose).find((drawn) => drawn.pose === pose)?.side).toBe(shows);
    }
  });
});

describe('a step that says more', () => {
  const pose = kneeUp('left');
  const drawn = (more: Partial<StepSpec>): ExpandedStep[] => expandStep({ pose: 'knee-up', side: 'both', ...more }, pose, { section: 'S', startSide: 'right' });

  test('is held for one breath when it says neither breaths nor seconds', () => {
    expect(drawn({})).toMatchObject([{ count: 1 }, { count: 1 }]);
    const [held] = drawn({ seconds: 90 });
    expect(held).toMatchObject({ seconds: 90 });
    expect(held).not.toHaveProperty('count');
  });

  test('has its own camera in place of the one of the pose, and it is mirrored with the figure', () => {
    const [camera, opposite] = [{ azimuth: 30, elevation: 10, roll: 5 }, { azimuth: -30, elevation: 10, roll: -5 }];
    expect(drawn({ camera }).map((step) => step.pose.camera)).toEqual([opposite, camera]);
    expect(drawn({ camera: 'left' }).map((step) => step.pose.camera)).toEqual(['right', 'left']);
    expect(drawn({}).map((step) => step.pose.camera)).toEqual([mirrorPose(pose).camera, pose.camera]);
  });

  test('shows the same on one side alone as on that side of both', () => {
    const [right, left] = drawn({ camera: 'three-quarter' });
    expect(drawn({ camera: 'three-quarter', side: 'right' })).toEqual([right]);
    expect(drawn({ camera: 'three-quarter', side: 'left' })).toEqual([left]);
  });
});
