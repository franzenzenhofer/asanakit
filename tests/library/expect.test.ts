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

describe('a claim finds the pose that is possible and still wrong', () => {
  test('supta-baddha-konasana: the soles are apart', () => {
    expect(errorsWith('supta-baddha-konasana', 'touch: [toeL, toeR]')).toEqual([
      '"expect.0" is false, touch: [toeL, toeR]. In the figure they are 0.26 apart, and at most 0.05 is allowed.',
    ]);
  });

  test.each(['supta-matsyendrasana', 'supta-padangusthasana'])('%s: the figure lies on its front', (id) => {
    expect(errorsWith(id, 'faces: up')).toHaveLength(1);
    expect(errorsWith(id, 'faces: down')).toEqual([]);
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
