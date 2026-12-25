import { describe, expect, test } from 'vitest';
import { bundledLibrary, parsePose, serializePose, validatePose, type PoseSpec } from '@franzenzenhofer/asanakit';

/*
 * `expect` on the bundled poses as they are drawn today. The first group passes lint without a claim, although none of
 * the three is the asana of its name. Whoever mends such a figure (epic E6) turns its line here round.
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

describe('a claim finds the pose that is possible and still wrong', () => {
  test('padmasana: the foot is not on the opposite thigh', () => {
    expect(errorsWith('padmasana', 'touch: [ankleL, hipJointR]')).toEqual([
      '"expect.0" is false, touch: [ankleL, hipJointR]. In the figure they are 0.19 apart, and at most 0.05 is allowed.',
    ]);
    // The limit a correct Lotus keeps, because the foot lies on the thigh and not in the joint.
    expect(errorsWith('padmasana', 'touch: [ankleL, hipJointR], within: 0.14')).toHaveLength(1);
  });

  test.each(['supta-matsyendrasana', 'supta-padangusthasana'])('%s: the figure lies on its front', (id) => {
    expect(errorsWith(id, 'faces: up')).toHaveLength(1);
    expect(errorsWith(id, 'faces: down')).toEqual([]);
  });
});

describe('a claim lets the poses pass that keep it', () => {
  test.each([
    ['malasana', 'offFloor: hipCenter, atLeast: 0.15'],
    ['bakasana', 'offFloor: toeL'],
    ['savasana', 'faces: up'],
    ['bhujangasana', 'faces: down'],
    ['virabhadrasana-b', 'bent: kneeL, atLeast: 70'],
    ['virabhadrasana-b', 'straight: kneeR'],
  ])('%s: %s', (id, claim) => expect(errorsWith(id, claim)).toEqual([]));
});
