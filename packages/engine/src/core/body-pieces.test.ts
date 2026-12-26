import { describe, expect, test } from 'vitest';
import { HAND_AND_FOOT_PIECES, HEAD_RADII, LIMB_RADII, TRUNK_SECTIONS } from './body.js';
import { bodyPieces } from './body-pieces.js';
import { lowestHeight, touchPoint } from './ellipsoid.js';
import { DEFAULT_RIG } from './rig.js';
import { solveSkeleton } from './skeleton.js';
import { BONE_IDS, type BoneId } from './types.js';

const standing = (scale: number) => solveSkeleton(
  { root: { position: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, scale }, joints: {}, aim: {}, grounded: true },
  DEFAULT_RIG,
);
const pieces = bodyPieces(standing(1));
const of = (bone: BoneId) => pieces.filter((piece) => piece.bone === bone);

describe('the body as convex pieces', () => {
  test('every bone moves a piece, but the hip bones: the pelvis reaches from one hip joint to the other', () => {
    const missing = BONE_IDS.filter((id) => of(id).length === 0);
    expect(missing).toEqual(['hipL', 'hipR']);
  });

  test('an arm and a leg have the radii of the table at their two ends', () => {
    for (const [id, radii] of Object.entries(LIMB_RADII)) {
      const [limb] = of(id as BoneId);
      expect(limb?.ellipsoids.map(({ radii: { side, up, front } }) => [side, up, front]), id)
        .toEqual([radii.start, radii.end].map((radius) => [radius, radius, radius]));
    }
  });

  test('a hand and a foot have the pieces of the table, and the head its radii', () => {
    for (const [id, table] of Object.entries(HAND_AND_FOOT_PIECES)) {
      expect(of(id as BoneId).map(({ ellipsoids }) => ellipsoids.map(({ radii }) => radii)), id)
        .toEqual(table.map((piece) => piece.map(({ radii }) => radii)));
    }
    expect(of('head').map(({ ellipsoids }) => ellipsoids.map(({ radii }) => radii))).toEqual([[HEAD_RADII]]);
  });

  test('the trunk has the sections of the table at the joints of the spine', () => {
    const starts = (['pelvis', 'spine', 'thorax', 'neck'] as const).map((id) => of(id)[0]?.ellipsoids[0]?.radii);
    expect(starts).toEqual(TRUNK_SECTIONS.slice(0, 4).map(({ side, front, up }) => (
      { side: expect.closeTo(side, 12) as number, front: expect.closeTo(front, 12) as number, up: expect.closeTo(up, 12) as number })));
  });

  test('a standing figure stands on its soles, less than a thousandth of a stature from the floor', () => {
    const soles = [...of('footL'), ...of('footR')].map(({ ellipsoids }) => lowestHeight(ellipsoids));
    expect(Math.abs(Math.min(...soles))).toBeLessThan(0.001);
  });

  test('a figure of twice the size is twice as thick', () => {
    const across = (scale: number): number =>
      Math.max(...bodyPieces(standing(scale)).map(({ ellipsoids }) => touchPoint(ellipsoids, [0, 0, 1])[2]));
    expect(across(2)).toBeCloseTo(2 * across(1), 9);
  });
});
