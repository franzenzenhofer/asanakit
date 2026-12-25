import { describe, expect, test } from 'vitest';
import { bundledLibrary, parsePose, serializePose, validatePose, type PoseSpec } from '@franzenzenhofer/asanakit';

/*
 * `expect` on the bundled poses as they are drawn today. The first group passes lint without a claim, although none of
 * them is the asana of its name. Whoever mends such a figure (epic E6) turns its line here round.
 */

const bundled = (id: string): PoseSpec => {
  const pose = bundledLibrary().poses.get(id);
  if (pose === undefined) throw new Error(`no pose "${id}"`);
  return pose;
};

const errorsWith = (id: string, claim: string): string[] => {
  const text = serializePose({ ...bundled(id), expect: [] });
  const pose = parsePose(`${text}expect: [{ ${claim} }]\n`);
  return validatePose(pose).filter(({ severity }) => severity === 'error').map(({ message }) => message);
};

/** Claims that stay false when every bundled pose is right, because they are not true of the asana. */
describe('a claim finds the figure that is possible and not the asana', () => {
  test('savasana: the legs are apart', () => {
    expect(errorsWith('savasana', 'touch: [ankleL, ankleR]')).toEqual([
      '"expect.0" is false, touch: [ankleL, ankleR]. In the figure they are 0.27 apart, and at most 0.05 is allowed.',
    ]);
  });

  test.each([{ id: 'savasana', right: 'up', wrong: 'down' }, { id: 'makarasana', right: 'down', wrong: 'up' }])('$id faces $right', ({ id, right, wrong }) => {
    expect(errorsWith(id, `faces: ${right}`)).toEqual([]);
    expect(errorsWith(id, `faces: ${wrong}`)).toHaveLength(1);
  });
});

describe('a claim lets the poses pass that keep it', () => {
  test.each([
    // The foot of a Lotus lies on the thigh and not in the joint, so the usual limit of 0.05 is too small.
    ['padmasana', 'touch: [ankleL, hipJointR], within: 0.15'],
    ['malasana', 'offFloor: hipCenter, atLeast: 0.15'],
    ['bakasana', 'offFloor: toeL'],
    ['savasana', 'faces: up'],
    ['bhujangasana', 'faces: down'],
    ['virabhadrasana-b', 'bent: kneeL, atLeast: 70'],
    ['virabhadrasana-b', 'straight: kneeR'],
  ])('%s: %s', (id, claim) => expect(errorsWith(id, claim)).toEqual([]));
});
