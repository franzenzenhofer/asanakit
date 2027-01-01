import { describe, expect, test } from 'vitest';
import type { MuscleId } from '../../format/vocabulary.js';
import type { Vec3 } from '../../core/vec3.js';
import { completePose } from '../../format/index.js';
import { solvePose } from '../../solve.js';
import { stripsFor } from './muscle-regions.js';
import { isOnlyAnEdge, type Sight } from './strip-net.js';

const skeleton = solvePose(completePose({ asanakit: 4, kind: 'pose', id: 'test', name: 'Test', figure: {} }));

const isEdgeFrom = (id: MuscleId, toCamera: Vec3): boolean => {
  const [strip] = stripsFor(id, skeleton);
  if (strip === undefined) throw new Error(`${id} has no strip.`);
  const sight: Sight = { toCamera, inPicture: (at) => at, margin: 0.01, unit: 1, scale: 1, band: 0.0135, across: [0, 1], apart: null, isSeen: () => true };
  return isOnlyAnEdge({ strip, sight });
};

const FRONT: Vec3 = [0, 0, 1];
const BACK: Vec3 = [0, 0, -1];

describe('a narrow band at the edge of a limb', () => {
  test('is what is seen of the quadriceps from behind', () => {
    expect(isEdgeFrom('quadriceps', BACK)).toBe(true);
    expect(isEdgeFrom('quadriceps', FRONT)).toBe(false);
  });

  test('is nothing the hamstrings are from behind', () => {
    expect(isEdgeFrom('hamstrings', BACK)).toBe(false);
  });

  test('belongs there when it is looked at from the side', () => {
    for (const side of [[1, 0, 0], [-1, 0, 0]] as const) expect(isEdgeFrom('quadriceps', side)).toBe(false);
  });

  test('is never said of a muscle of the trunk', () => {
    expect(isEdgeFrom('erectorSpinae', FRONT)).toBe(false);
  });
});
