import { describe, expect, test } from 'vitest';
import { HEAD_RADII } from './body.js';
import { bodyCapsules, type Capsule } from './capsules.js';
import { DEFAULT_RIG } from './rig.js';
import { solveSkeleton } from './skeleton.js';
import { BONE_IDS } from './types.js';

const skeleton = solveSkeleton(
  { root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 }, joints: {}, aim: {}, grounded: true },
  DEFAULT_RIG,
);
const capsules = bodyCapsules(skeleton);
const capsuleOf = (id: (typeof BONE_IDS)[number]): Capsule => capsules[Object.keys(skeleton.bones).indexOf(id)] as Capsule;

/** The lowest and the highest point of a capsule. */
const heights = ({ centre, direction, halfLength, radius }: Capsule): [number, number] => {
  const reach = Math.abs(direction[1]) * halfLength + radius;
  return [centre[1] - reach, centre[1] + reach];
};

describe('the body as capsules', () => {
  test('there is one for each bone', () => {
    expect(capsules).toHaveLength(BONE_IDS.length);
  });

  test('the head is as high as the ellipsoid it stands for, and as deep', () => {
    const [chin, crown] = heights(capsuleOf('head'));
    expect(crown - chin).toBeCloseTo(2 * HEAD_RADII.up, 9);
    expect(capsuleOf('head').radius).toBe(HEAD_RADII.front);
  });

  test('a foot lies flat on its sole, from the heel to the toe', () => {
    const { centre, direction, halfLength } = capsuleOf('footL');
    expect(direction[1]).toBeCloseTo(0, 2);
    expect(centre[2] - halfLength).toBeLessThan(skeleton.landmarks.ankleL[2]);
    expect(centre[2] + halfLength).toBeCloseTo(skeleton.landmarks.toeL[2], 4);
  });

  test('a bone so far away that rounding leaves it no length is a ball, and every capsule keeps a direction', () => {
    const root = { position: [0, 1e17, 0], yaw: 0, pitch: 0, roll: 0, scale: 1 } as const;
    const lost = solveSkeleton({ root, joints: {}, aim: {}, grounded: false }, DEFAULT_RIG);
    const balls = bodyCapsules(lost).filter(({ halfLength }) => halfLength === 0);
    expect(balls.length).toBeGreaterThan(0);
    for (const { direction } of bodyCapsules(lost)) expect(Math.hypot(...direction)).toBeCloseTo(1, 12);
  });
});
